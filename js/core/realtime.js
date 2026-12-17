/* Realtime: one WebSocket to Infaris Hosting Realtime (the Phoenix protocol, as in Supabase Realtime), no dependencies.
   Used only as a signal: on a change in the database (postgres_changes) the app fetches the news through the usual
   sk_* functions right away, instead of waiting for the next poll. Polling stays as the safety net, just much slower
   while Realtime works. So a broken or blocked WebSocket never breaks anything: things are only slower.

     const sub = App.realtime.listen('pd:room:<id>', [{ event: 'INSERT', table: 'sk_messages', filter: 'room_id=eq.<id>' }], onChange)
     sub.live()   → true while the channel is joined and the database subscription is running
     sub.close()

   Channels are private (a SELECT policy on realtime.messages for topics 'pd:%', server/schema.sql); every change still
   passes the RLS of its table, with the player's own Infaris Auth token. Without a token (no online player yet) nothing
   connects: listening never creates an account. The connection opens with the first channel and closes 30 s after
   the last one, and reconnects (with back-off) after a drop or when the browser comes back online. */
(function (App) {
  'use strict';
  const HEARTBEAT = 25000, IDLE_CLOSE = 30000;
  const cfg = () => (App.config && App.config.online) || {};
  /** wss://<host>/<ref>/realtime/v1/websocket, from config.online.realtime or derived from the Data API address. */
  function socketUrl() {
    const c = cfg();
    if (c.realtime === false || !c.url || !c.key || !('WebSocket' in self)) return null;
    const base = c.realtime || c.url.replace(/^http/, 'ws').replace(/\/rest\/v1\/?$/, '/realtime/v1/websocket');
    return base + (base.includes('?') ? '&' : '?') + 'apikey=' + encodeURIComponent(c.key) + '&vsn=1.0.0';
  }

  let ws = null, ref = 0, beat = null, idle = null, retry = null, backoff = 1000, token = null;
  const channels = new Map(); // topic → channel
  const pending = new Map(); // ref → fn(reply)
  const send = (msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };
  const next = () => String(++ref);

  async function freshToken() {
    // only with an existing online player or a signed-in account: listening never creates an account
    if (!App.cloud || !App.cloud.available() || !(App.cloud.signedIn() || App.profile.get('online', null))) return null;
    try { return (await App.cloud.onlineAuth()).token; } catch (e) { return null; }
  }

  async function connect() {
    if (ws || !channels.size || !App.link.up()) return;
    const url = socketUrl();
    if (!url) return;
    token = await freshToken();
    if (!token || ws || !channels.size) return;
    const sock = ws = new WebSocket(url);
    sock.onopen = () => {
      backoff = 1000;
      clearInterval(beat);
      beat = setInterval(() => send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: next() }), HEARTBEAT);
      channels.forEach(join);
    };
    sock.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (_e) { return; } receive(m); };
    sock.onclose = () => {
      if (ws !== sock) return;
      ws = null;
      clearInterval(beat);
      channels.forEach((ch) => setState(ch, false));
      if (channels.size) { clearTimeout(retry); retry = setTimeout(connect, backoff); backoff = Math.min(backoff * 2, 60000); }
    };
    sock.onerror = () => { try { sock.close(); } catch (_e) {} };
  }
  function disconnect() {
    clearInterval(beat); clearTimeout(retry);
    const sock = ws; ws = null;
    if (sock) try { sock.close(); } catch (_e) {}
  }

  function join(ch) {
    ch.joinRef = next();
    ch.ok = false; ch.subscribed = false;
    // live once the server confirms the join with its database subscriptions; a later 'system' error turns it off again
    pending.set(ch.joinRef, (reply) => { ch.ok = reply.status === 'ok'; setState(ch, ch.ok && (!ch.changes.length || !!(reply.response && reply.response.postgres_changes))); });
    send({ topic: 'realtime:' + ch.topic, event: 'phx_join', ref: ch.joinRef, join_ref: ch.joinRef, payload: {
      config: { broadcast: { ack: false, self: false }, presence: { key: '' }, private: true,
        postgres_changes: ch.changes.map((c) => Object.assign({ event: '*', schema: 'public' }, c)) },
      access_token: token,
    } });
  }
  function setState(ch, live) { if (ch.subscribed === live) return; ch.subscribed = live; if (ch.onState) try { ch.onState(live); } catch (_e) {} }

  function receive(m) {
    if (m.event === 'phx_reply') { const fn = pending.get(m.ref); if (fn) { pending.delete(m.ref); fn(m.payload || {}); } return; }
    const ch = channels.get(String(m.topic || '').replace(/^realtime:/, ''));
    if (!ch) return;
    const p = m.payload || {};
    if (m.event === 'system') { if (p.extension === 'postgres_changes' || !p.extension) setState(ch, p.status === 'ok'); return; }
    if (m.event === 'phx_error' || m.event === 'phx_close') { setState(ch, false); return; }
    if (m.event === 'postgres_changes') { try { ch.fn((p.data && (p.data.record || p.data.old_record)) || {}, p.data || {}); } catch (e) { console.error('[Playdeck] realtime handler', e); } }
  }

  /** Every 10 minutes (the token lasts 15) and after signing in: give the open channels a fresh token. */
  async function refresh() {
    if (!ws || ws.readyState !== 1 || document.hidden) return;
    const t = await freshToken();
    if (!t || t === token) return;
    token = t;
    channels.forEach((ch) => send({ topic: 'realtime:' + ch.topic, event: 'access_token', ref: next(), join_ref: ch.joinRef, payload: { access_token: t } }));
  }
  setInterval(refresh, 10 * 60 * 1000);
  if (App.cloud && App.cloud.on) App.cloud.on(refresh);
  App.link.on((up) => { if (up) { backoff = 1000; connect(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !ws) connect(); });

  App.realtime = {
    available: () => !!socketUrl(),
    /** Is the connection open right now? */
    connected: () => !!(ws && ws.readyState === 1),
    /** Listen to changes: topic (starts with 'pd:'), changes [{ event, table, filter? }], fn(record, data).
        onState(live) is called when the subscription starts or stops working. */
    listen(topic, changes, fn, onState) {
      if (!socketUrl()) return { live: () => false, close() {} };
      clearTimeout(idle);
      const old = channels.get(topic);
      if (old) old.close();
      const ch = { topic, changes, fn, onState, ok: false, subscribed: false, joinRef: null };
      ch.close = () => {
        if (channels.get(topic) !== ch) return;
        channels.delete(topic);
        send({ topic: 'realtime:' + topic, event: 'phx_leave', ref: next(), join_ref: ch.joinRef, payload: {} });
        if (!channels.size) { clearTimeout(idle); idle = setTimeout(() => { if (!channels.size) disconnect(); }, IDLE_CLOSE); }
      };
      channels.set(topic, ch);
      if (ws && ws.readyState === 1) join(ch); else connect();
      return { live: () => ch.subscribed, close: ch.close };
    },
  };
})(window.App);
