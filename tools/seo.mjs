#!/usr/bin/env node
/* Fills the welcome page in index.html with the real games, so search engines see them as plain HTML:
   - the game cards and the tiles at the top (between <!-- games:start/end --> and <!-- tiles:start/end -->);
     each links to its static page (games/<id>/, see tools/pages.mjs) and js/shell/welcome.js opens the game in the app
   - structured data (<!-- jsonld:start/end -->): the page, an ItemList of every game page and the FAQ, read from the
     visible questions so the two never differ
   - every <span data-count>, and the number in the title and descriptions, with the number of games
   The HTML is English (the default language); js/shell/welcome.js re-renders cards and tile names for Dutch.
   Names, descriptions and category labels come from the real core (tools/catalog.mjs, App.CATS), so they can't drift.
   In the repository the markers stay empty; tools/build.mjs and tools/serve.mjs fill them, just like the
   cache version. That way pull requests with a new game don't conflict here. Run on its own: node tools/seo.mjs */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { root } from './version.mjs';
import { catalog } from './catalog.mjs';
import { SITE_URL, ROUTES, esc, ldJson, tile } from './pages.mjs';

export { SITE_URL };
export { sitemapXml, llmsTxt, staticFiles } from './pages.mjs';
const HERO = ['murderdoku', 'sudoku', 'word-hunt', 'snake', 'four-in-a-row', 'solitaire', 'quiz', 'memory', 'sea-battle', 'crazy-eights', 'nonogram', 'reversi'];

const read = (f) => readFileSync(join(root, f), 'utf8');
/** Relative link from the start page to a game's static page (the welcome page lives at the site root). */
const pageHref = (id) => ROUTES.en.game(id).slice(1);

/** Every game in English, as the app registers it (name, category and label, description, art, help, makers...). */
export const games = () => catalog().en.games;

/** The same card as in the app (css/toy.css .card.gk): icon, name, two lines of description and a footer with the category. */
export const cardHtml = (g) => `<a class="card gk" href="${pageHref(g.id)}" data-game="${esc(g.id)}" data-cat="${esc(g.cat)}">` +
  `<div class="gk-main"><div class="gk-top">${tile(g)}</div><h3>${esc(g.name)}</h3><p>${esc(g.desc)}</p></div>` +
  `<div class="gk-foot"><span class="lp-cat" style="--c:${g.catColor || 'var(--muted)'}">${esc(g.catLabel)}</span></div></a>`;

function heroHtml(list) {
  const pick = HERO.map((id) => list.find((g) => g.id === id)).filter(Boolean);
  for (const g of list) { if (pick.length >= 12) break; if (!pick.includes(g)) pick.push(g); }
  return pick.slice(0, 12).map((g, i) => `<a class="lp-tile-link" href="${pageHref(g.id)}" data-game="${esc(g.id)}" title="${esc(g.name)}" aria-label="Play ${esc(g.name)}">` +
    tile(g, 'lp-tile').replace('<div ', `<div style="--i:${i}" `) + '</a>').join('');
}

const text = (html) => html.replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]).replace(/\s+/g, ' ').trim();
/** The questions of the FAQ exactly as they are on the page (<details><summary><h3>…</h3></summary><p>…</p>). */
export function faq(html) {
  return [...html.matchAll(/<details>\s*<summary><h3[^>]*>([\s\S]*?)<\/h3><\/summary>\s*<p[^>]*>([\s\S]*?)<\/p>\s*<\/details>/g)].map((m) => ({ q: text(m[1]), a: text(m[2]) }));
}

function jsonLd(list, html) {
  const title = text((/<title>([\s\S]*?)<\/title>/.exec(html) || [])[1] || 'Playdeck');
  const desc = (/<meta name="description" content="([^"]*)">/.exec(html) || [])[1] || '';
  const questions = faq(html);
  return ldJson({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage', '@id': SITE_URL + '#webpage', url: SITE_URL, name: title, description: text(desc), inLanguage: 'en',
        isPartOf: { '@id': SITE_URL + '#website' }, about: { '@id': SITE_URL + '#app' }, mainEntity: { '@id': SITE_URL + '#games' },
        primaryImageOfPage: SITE_URL + 'icons/og.png',
      },
      {
        '@type': 'ItemList', '@id': SITE_URL + '#games', name: 'Games in Playdeck', numberOfItems: list.length,
        itemListElement: list.map((g, i) => ({
          '@type': 'ListItem', position: i + 1,
          item: { '@type': 'VideoGame', '@id': SITE_URL + pageHref(g.id) + '#game', url: SITE_URL + pageHref(g.id), name: g.name, description: g.desc, genre: g.catLabel, image: SITE_URL + 'icons/og.png' },
        })),
      },
      ...(questions.length ? [{
        '@type': 'FAQPage', '@id': SITE_URL + '#faq',
        mainEntity: questions.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      }] : []),
    ],
  });
}

const fill = (html, name, content) => html.replace(new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`), `$1${content}$2`);

/** index.html as it is published. */
export function renderIndex(html = read('index.html')) {
  const list = games(), n = String(list.length);
  // the number of games in <head>: written as "<n> free" in the title, descriptions and structured data
  const end = html.indexOf('</head>');
  let out = html.slice(0, end).replace(/\b\d+(?= free\b)/g, n) + html.slice(end);
  out = fill(out, 'games', list.map(cardHtml).join(''));
  out = fill(out, 'tiles', heroHtml(list));
  out = fill(out, 'jsonld', jsonLd(list, out));
  return out.replace(/(<span data-count>)\d*(<\/span>)/g, `$1${n}$2`);
}

/** robots.txt: everything may be crawled; the sitemap lists every page (tools/pages.mjs). */
export const robotsTxt = () => `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}sitemap.xml\n`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const list = games();
  console.log(`${list.length} games for the welcome page: ${list.map((g) => `${g.name} (${g.catLabel})`).join(', ')}`);
}
