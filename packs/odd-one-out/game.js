/* Odd One Out: a community game from Playdeck's starter collection (docs/game-packs.md).
   Ten rounds of four words; tap the one that doesn't belong with the other three. After each answer the reason is
   shown. Seven or more right is a win. Every set has its own English and Dutch words, not a word-for-word
   translation, so the reason holds in both languages. */
Playdeck.register({
  mount(root, ctx) {
    const T = ctx.T;
    const ROUNDS = 10, WIN = 7;
    // [ the three that belong, the odd one, why ] per language; en and nl
    const SETS = [
      { en: [['Mercury', 'Venus', 'Mars'], 'Moon', 'The others are planets.'], nl: [['Mercurius', 'Venus', 'Mars'], 'Maan', 'De andere zijn planeten.'] },
      { en: [['Violin', 'Cello', 'Harp'], 'Trumpet', 'The others have strings.'], nl: [['Viool', 'Cello', 'Harp'], 'Trompet', 'De andere hebben snaren.'] },
      { en: [['Whale', 'Dolphin', 'Seal'], 'Shark', 'The others are mammals.'], nl: [['Walvis', 'Dolfijn', 'Zeehond'], 'Haai', 'De andere zijn zoogdieren.'] },
      { en: [['Paris', 'Madrid', 'Rome'], 'Barcelona', 'The others are capitals.'], nl: [['Parijs', 'Madrid', 'Rome'], 'Barcelona', 'De andere zijn hoofdsteden.'] },
      { en: [['Tomato', 'Cucumber', 'Pepper'], 'Carrot', 'The others are fruits, botanically speaking.'], nl: [['Tomaat', 'Komkommer', 'Paprika'], 'Wortel', 'De andere zijn plantkundig gezien vruchten.'] },
      { en: [['Penguin', 'Ostrich', 'Kiwi'], 'Eagle', 'The others can\u2019t fly.'], nl: [['Pinguïn', 'Struisvogel', 'Kiwi'], 'Arend', 'De andere kunnen niet vliegen.'] },
      { en: [['Square', 'Rectangle', 'Rhombus'], 'Triangle', 'The others have four sides.'], nl: [['Vierkant', 'Rechthoek', 'Ruit'], 'Driehoek', 'De andere hebben vier zijden.'] },
      { en: [['Gold', 'Silver', 'Copper'], 'Diamond', 'The others are metals.'], nl: [['Goud', 'Zilver', 'Koper'], 'Diamant', 'De andere zijn metalen.'] },
      { en: [['Spider', 'Scorpion', 'Tick'], 'Ant', 'The others have eight legs.'], nl: [['Spin', 'Schorpioen', 'Teek'], 'Mier', 'De andere hebben acht poten.'] },
      { en: [['Seven', 'Eleven', 'Thirteen'], 'Nine', 'The others are prime numbers.'], nl: [['Zeven', 'Elf', 'Dertien'], 'Negen', 'De andere zijn priemgetallen.'] },
      { en: [['Oak', 'Birch', 'Maple'], 'Pine', 'The others lose their leaves in autumn.'], nl: [['Eik', 'Berk', 'Esdoorn'], 'Den', 'De andere verliezen hun blad in de herfst.'] },
      { en: [['Nile', 'Amazon', 'Danube'], 'Sahara', 'The others are rivers.'], nl: [['Nijl', 'Amazone', 'Donau'], 'Sahara', 'De andere zijn rivieren.'] },
      { en: [['Red', 'Yellow', 'Blue'], 'Green', 'The others are the primary colours of paint.'], nl: [['Rood', 'Geel', 'Blauw'], 'Groen', 'De andere zijn de primaire verfkleuren.'] },
      { en: [['Frog', 'Toad', 'Salamander'], 'Lizard', 'The others are amphibians; a lizard is a reptile.'], nl: [['Kikker', 'Pad', 'Salamander'], 'Hagedis', 'De andere zijn amfibieën; een hagedis is een reptiel.'] },
      { en: [['January', 'March', 'May'], 'June', 'The others have 31 days.'], nl: [['Januari', 'Maart', 'Mei'], 'Juni', 'De andere hebben 31 dagen.'] },
      { en: [['Oxygen', 'Nitrogen', 'Helium'], 'Water', 'The others are elements.'], nl: [['Zuurstof', 'Stikstof', 'Helium'], 'Water', 'De andere zijn elementen.'] },
      { en: [['Bee', 'Butterfly', 'Beetle'], 'Bat', 'The others are insects.'], nl: [['Bij', 'Vlinder', 'Kever'], 'Vleermuis', 'De andere zijn insecten.'] },
      { en: [['Chess', 'Checkers', 'Go'], 'Poker', 'The others are board games without luck.'], nl: [['Schaken', 'Dammen', 'Go'], 'Poker', 'De andere zijn bordspellen zonder geluk.'] },
      { en: [['Euro', 'Dollar', 'Yen'], 'Bitcoin', 'The others are issued by a country or union.'], nl: [['Euro', 'Dollar', 'Yen'], 'Bitcoin', 'De andere worden uitgegeven door een land of unie.'] },
      { en: [['Lion', 'Tiger', 'Lynx'], 'Wolf', 'The others are cats.'], nl: [['Leeuw', 'Tijger', 'Lynx'], 'Wolf', 'De andere zijn katachtigen.'] },
      { en: [['Hammer', 'Saw', 'Screwdriver'], 'Whisk', 'The others are DIY tools; a whisk belongs in the kitchen.'], nl: [['Hamer', 'Zaag', 'Schroevendraaier'], 'Garde', 'De andere zijn klusgereedschap; een garde hoort in de keuken.'] },
      { en: [['Soprano', 'Alto', 'Tenor'], 'Piano', 'The others are singing voices.'], nl: [['Sopraan', 'Alt', 'Tenor'], 'Piano', 'De andere zijn zangstemmen.'] },
      { en: [['Everest', 'K2', 'Kilimanjaro'], 'Lake Garda', 'The others are mountains.'], nl: [['Everest', 'K2', 'Kilimanjaro'], 'Gardameer', 'De andere zijn bergen.'] },
      { en: [['Potato', 'Onion', 'Garlic'], 'Lettuce', 'The others grow under the ground.'], nl: [['Aardappel', 'Ui', 'Knoflook'], 'Sla', 'De andere groeien onder de grond.'] },
      { en: [['Hexagon', 'Honeycomb', 'Snowflake'], 'Pentagon', 'The others have six sides or points.'], nl: [['Zeshoek', 'Honingraat', 'Sneeuwvlok'], 'Vijfhoek', 'De andere hebben zes zijden of punten.'] },
      { en: [['Rose', 'Tulip', 'Daisy'], 'Fern', 'The others flower.'], nl: [['Roos', 'Tulp', 'Madeliefje'], 'Varen', 'De andere bloeien.'] },
      { en: [['Kilogram', 'Gram', 'Tonne'], 'Litre', 'The others measure weight.'], nl: [['Kilogram', 'Gram', 'Ton'], 'Liter', 'De andere meten gewicht.'] },
      { en: [['Jupiter', 'Saturn', 'Neptune'], 'Earth', 'The others are giant planets.'], nl: [['Jupiter', 'Saturnus', 'Neptunus'], 'Aarde', 'De andere zijn reuzenplaneten.'] },
      { en: [['Cheddar', 'Brie', 'Gouda'], 'Butter', 'The others are cheeses.'], nl: [['Cheddar', 'Brie', 'Gouda'], 'Boter', 'De andere zijn kazen.'] },
      { en: [['Octopus', 'Squid', 'Snail'], 'Crab', 'The others are molluscs.'], nl: [['Octopus', 'Pijlinktvis', 'Slak'], 'Krab', 'De andere zijn weekdieren.'] },
      { en: [['Rain', 'Snow', 'Hail'], 'Fog', 'The others fall from the sky.'], nl: [['Regen', 'Sneeuw', 'Hagel'], 'Mist', 'De andere vallen uit de lucht.'] },
      { en: [['Football', 'Hockey', 'Basketball'], 'Tennis', 'The others are team sports.'], nl: [['Voetbal', 'Hockey', 'Basketbal'], 'Tennis', 'De andere zijn teamsporten.'] },
    ];

    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const style = el('style');
    style.textContent = `
      .oo { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 12px; text-align: center; }
      .oo h1 { margin: 0; font-size: 22px; }
      .oo .head { display: flex; justify-content: space-between; color: var(--muted); font-weight: 700; }
      .oo .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .oo .opts .pd-btn { min-height: 72px; font-size: 18px; overflow-wrap: anywhere; }
      .oo .opts .pd-btn.right { background: var(--ok); color: #fff; }
      .oo .opts .pd-btn.wrong { background: var(--bad); color: #fff; }
      .oo .why { margin: 0; min-height: 2.8em; font-weight: 700; }
      .oo .best { margin: 0; color: var(--muted); }
    `;
    document.head.appendChild(style);

    const box = el('div', 'oo');
    const head = el('div', 'head');
    const roundEl = el('span');
    const scoreEl = el('span');
    head.append(roundEl, scoreEl);
    const opts = el('div', 'opts');
    const why = el('p', 'why', T('Which one doesn\u2019t belong?', 'Welke hoort er niet bij?'));
    why.setAttribute('aria-live', 'polite');
    const next = el('button', 'pd-btn primary', T('Next', 'Volgende'));
    next.hidden = true;
    const best = ctx.storage.get('best', 0);
    const bestEl = el('p', 'best', best ? T(`Best: ${best} of ${ROUNDS}`, `Record: ${best} van ${ROUNDS}`) : '');
    box.append(el('h1', null, T('Odd One Out', 'Wie hoort er niet bij?')), head, opts, why, next, bestEl);
    root.append(box);

    const lang = ctx.lang === 'nl' ? 'nl' : 'en';
    const rounds = ctx.shuffle(SETS).slice(0, ROUNDS);
    let round = 0, score = 0, answered = false;

    function show() {
      answered = false;
      next.hidden = true;
      const [ins, odd] = rounds[round][lang];
      roundEl.textContent = T(`Round ${round + 1} of ${ROUNDS}`, `Ronde ${round + 1} van ${ROUNDS}`);
      scoreEl.textContent = T(`${score} right`, `${score} goed`);
      why.textContent = T('Which one doesn\u2019t belong?', 'Welke hoort er niet bij?');
      opts.replaceChildren(...ctx.shuffle([...ins, odd]).map((w) => {
        const b = el('button', 'pd-btn', w);
        b.addEventListener('click', () => answer(b, w === odd));
        b.dataset.odd = w === odd ? '1' : '';
        return b;
      }));
    }

    function answer(b, right) {
      if (answered) return;
      answered = true;
      if (right) { score++; ctx.sound('good'); } else { ctx.sound('bad'); ctx.vibrate(40); b.classList.add('wrong'); }
      for (const o of opts.children) { o.disabled = true; if (o.dataset.odd) o.classList.add('right'); }
      const [, odd, reason] = rounds[round][lang];
      why.textContent = (right ? T('Right! ', 'Goed! ') : T(`It was ${odd}. `, `Het was ${odd}. `)) + reason;
      scoreEl.textContent = T(`${score} right`, `${score} goed`);
      if (round + 1 < ROUNDS) { next.hidden = false; next.focus(); } else end();
    }

    next.addEventListener('click', () => { round++; ctx.sound('tap'); show(); });

    function end() {
      const win = score >= WIN;
      const prev = ctx.storage.get('best', 0);
      if (score > prev) ctx.storage.set('best', score);
      bestEl.textContent = T(`You got ${score} of ${ROUNDS} right.`, `Je had er ${score} van de ${ROUNDS} goed.`);
      ctx.sound(win ? 'win' : 'lose');
      ctx.finish({ win, score });
    }

    show();
  },
});
