// Bilder für App Store und Google Play (ab 3.147, seit 3.252 mit Überschriften, Deutsch und Englisch), in den verlangten
// Pixelgrößen, dazu Titelbild 1024×500 und Symbol 512×512 für Google. Maße: doku/app-stores.md, Abschnitt 6.
// Aufruf nach python3 bauen.py: node werkzeug/store_bilder.js [Zielordner]   (Vorgabe: store-bilder/, wird nicht eingecheckt)
// Alle Trainings, Gewichte und der Name sind erfunden. Die Uhr steht auf einem festen Donnerstag, damit die Woche gefüllt ist.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { server } = require('../tests/iphone/iphone');
const WURZEL = path.join(__dirname, '..', 'website'), PORT = 8797;
const ZIEL = path.resolve(process.argv[2] || 'store-bilder');
const JETZT = new Date('2027-03-18T18:10:00+01:00');
const GROESSEN = { 'apple-iphone-mittel': [402, 874, 3], 'apple-iphone-gross': [440, 956, 3], 'apple-ipad-13': [1032, 1376, 2], 'google-handy': [432, 864, 2.5] };
const k = (x) => `[data-k="${x}"]`;
const zeige = (ansicht, para) => (p) => p.evaluate(([a, o]) => { const kb = window.__kb; kb.S.dialog = null; kb.zeige(a, o || {}); }, [ansicht, para]);
const abbrechen = (p) => p.evaluate(() => { const S = window.__kb.S; S.aktiv = S.timer = S.dialog = S.rirFrage = null; });

// [Dateiname, Überschrift Deutsch, Englisch, Weg dorthin, optional: dorthin scrollen]
const SEITEN = [
  ['1-training', 'Satz abhaken, Pause läuft', 'Tick off a set, rest timer starts', async (p) => {
    await zeige('training')(p); await p.click(k('naechstes-start')); await p.click(k('ok-0-0'));
    await p.click(k('ok-0-1')); await p.click(k('ok-0-2')); await p.waitForTimeout(4000); }], // warten, bis das Rekord-Konfetti weg ist
  ['2-start', 'Du weißt, was als Nächstes kommt', 'Always know what’s next', async (p) => { await abbrechen(p); await zeige('training')(p); }],
  ['3-fortschritt', 'Sieh, wie du stärker wirst', 'Watch yourself get stronger', zeige('fortschritt')],
  ['4-kraftkurve', 'Jede Übung mit Kurve und Rekorden', 'Records and charts for every lift', zeige('uebung', { id: 'bankdruecken' }), 'Höchstgewicht'],
  ['5-muskeln', 'Welche Muskeln kamen dran?', 'Which muscles did you train?', zeige('fortschritt', { teil: 'muskeln' })],
  ['6-plan', 'Dein Plan nach deinen Tagen', 'A plan that fits your week', zeige('meinplan')],
  ['7-uebungen', 'Über 700 Übungen erklärt', '700+ exercises explained', zeige('uebungen')],
  ['8-studien', 'Studien, einfach erklärt', 'Research, explained simply', zeige('studien')],
];

// Erfundener Verlauf: 26 Wochen Montag/Mittwoch/Freitag, die laufende Woche bis Mittwoch.
function daten({ jetzt, sprache }) {
  const kb = window.__kb, S = kb.S, en = sprache === 'en', TAG = 864e5;
  // [Übung, Sätze, von, bis, Gewicht am Anfang, Gewicht heute]
  const PLAN = [
    [en ? 'Full body A' : 'Ganzkörper A', [['kniebeugen', 4, 5, 8, 70, 95], ['schulterdruecken', 3, 6, 10, 30, 42.5], ['latziehen', 4, 8, 12, 45, 62.5], ['beinbeuger', 3, 10, 15, 30, 45], ['kabelcurls', 3, 10, 15, 15, 22.5], ['kabelcrunch', 3, 10, 15, 30, 45]]],
    [en ? 'Full body B' : 'Ganzkörper B', [['bankdruecken', 4, 6, 10, 57.5, 77.5], ['lh-rudern', 4, 6, 10, 45, 65], ['beinpresse', 3, 8, 12, 110, 170], ['seitheben-kabel', 4, 10, 15, 5, 10], ['trizeps-kabel', 3, 10, 15, 20, 32.5], ['waden', 4, 10, 15, 60, 90]]],
    [en ? 'Full body C' : 'Ganzkörper C', [['kreuzheben', 3, 4, 6, 90, 130], ['kh-schraeg', 3, 8, 12, 18, 28], ['latziehen', 3, 8, 12, 45, 60], ['beinstrecker', 3, 10, 15, 35, 55], ['reverse-fly', 3, 12, 15, 10, 15], ['crunches', 3, 10, 15, 0, 0]]],
  ];
  const montag = new Date(jetzt); montag.setHours(18, 0, 0, 0); montag.setDate(montag.getDate() - (montag.getDay() + 6) % 7);
  let n = 0;
  for (let w = 25; w >= 0; w--) PLAN.forEach(([name, ue], d) => {
    const t = new Date(montag); t.setDate(t.getDate() - 7 * w + d * 2); const start = t.getTime(); if (start > jetzt) return;
    const anteil = 1 - w / 25, id = 'bsp-' + (n++);
    S.db.trainings[id] = { id, t: 1, name, start, ende: start + (58 + n % 9) * 60000, uebungen: ue.map(([u, saetze, von, bis, a, b], i) => {
      const schritt = b < 30 ? 1.25 : 2.5, kg = Math.round((a + (b - a) * anteil) / schritt) * schritt;
      return { u, saetze: Array.from({ length: saetze }, (_, s) => ({ kg, wdh: Math.max(von, Math.min(bis, von + 1 + (n + i) % 3 - (s > 1 ? 1 : 0))), art: 'n', ok: true, rir: 2 })) };
    }) };
  });
  const tage = PLAN.map(([name, ue], i) => { const id = 'plan-bsp-' + (i + 1); S.db.vorlagen[id] = { id, name, plan: 'plan-bsp', t: jetzt, uebungen: ue.map(([u, saetze, ziel, bis]) => ({ u, saetze, ziel, bis, pause: ziel < 6 ? 150 : ziel < 10 ? 120 : 60 })) }; return id; });
  S.db.plan = { id: 'plan-bsp', name: en ? 'Full body, 3 days' : 'Ganzkörper, 3 Tage', t: jetzt, tage, naechster: 1, optionen: { ziel: 'beides', tage: 3, dauer: 60, erfahrung: 'fortgeschritten', geraete: 'studio' } };
  for (let i = 0; i < 180; i += 3) S.db.koerper['kg-' + i] = { id: 'kg-' + i, t: 1, datum: jetzt - i * TAG, kg: Math.round((78.6 - i * 0.012 + Math.sin(i) * 0.3) * 10) / 10 };
  Object.assign(S.db.einst, { profilName: 'Alex', sprache, t: jetzt });
  localStorage.setItem('kb-db', JSON.stringify(S.db));
  localStorage.setItem('kb-sicherung-spaeter', String(jetzt)); // keine Karte „nur auf diesem Handy“
}

async function fotos(browser, sprache, [width, height, deviceScaleFactor]) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor, colorScheme: 'dark', isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: sprache === 'en' ? 'en-GB' : 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.addInitScript(() => { window.__kb_test = true; }); // ohne Einblendungen, Update-Prüfung und Offline-Hilfe
  await ctx.route('**/media/*.mp4', (r) => r.abort()); // Videos raus (einige dürfen nicht in die Stores), es bleiben die Bilder
  const p = await ctx.newPage(); await p.clock.install({ time: JETZT });
  await p.goto('http://localhost:' + PORT + '/'); await p.waitForSelector(k('start-leer'));
  await p.evaluate(daten, { jetzt: JETZT.getTime(), sprache });
  await p.reload(); await p.waitForSelector(k('naechstes-start'));
  if (await p.$(k('neu-ok'))) await p.click(k('neu-ok'));
  await p.addStyleTag({ content: '.ohne-netz{display:none}' }); // Hinweis zum abgebrochenen Video
  const bilder = [];
  for (const [bild, de, en, gehe, bis] of SEITEN) {
    await gehe(p); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
    if (bis) await p.getByText(sprache === 'en' ? 'Max weight' : bis, { exact: true }).first().evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 80));
    await p.waitForTimeout(900);
    bilder.push([bild, sprache === 'en' ? en : de, await p.screenshot({ type: 'jpeg', quality: 95 })]);
  }
  await ctx.close(); return bilder;
}

// Überschrift oben, darunter das Bildschirmfoto als abgerundete Karte. Gesamtgröße = verlangte Store-Größe.
async function rahmen(seite, [width, height], titel, foto) {
  const tablet = width > 700, kopf = Math.round(height * 0.14), breite = Math.round(width * (tablet ? 0.84 : 0.86));
  await seite.setContent(`<!doctype html><meta charset="utf-8"><style>
    html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:linear-gradient(160deg,#2a62d8,#14285c)}
    h1{margin:0;height:${kopf}px;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 ${Math.round(width * 0.07)}px;
      color:#fff;font:800 ${Math.round(width * (tablet ? 0.042 : 0.074))}px/1.15 Inter,system-ui,sans-serif;letter-spacing:-.01em;text-wrap:balance}
    img{display:block;width:${breite}px;margin:0 auto;border-radius:${Math.round(width * 0.06 * (tablet ? 0.5 : 1))}px;box-shadow:0 24px 60px #0008;border:1px solid #ffffff30}
  </style><h1>${titel}</h1><img src="data:image/jpeg;base64,${foto.toString('base64')}">`);
  await seite.evaluate(() => document.querySelector('img').decode());
  return seite.screenshot({ type: 'jpeg', quality: 92 });
}

// Titelbild (Google) und Symbol in 512×512
async function titel(browser, sprache) {
  const p = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  const symbol = fs.readFileSync(path.join(__dirname, '..', 'symbol.png')).toString('base64');
  const [a, b] = sprache === 'en' ? ['Your strength training log', 'Log sets. Follow your plan. Get stronger.'] : ['Dein Trainingstagebuch', 'Sätze eintragen. Plan folgen. Stärker werden.'];
  await p.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;width:1024px;height:500px;display:flex;align-items:center;gap:52px;padding-left:80px;box-sizing:border-box;background:linear-gradient(135deg,#2a62d8,#14285c);color:#fff;font-family:Inter,system-ui,sans-serif}
    img{width:250px;height:250px;border-radius:56px;box-shadow:0 20px 50px #0007}h1{margin:0;font-size:80px;letter-spacing:-.02em}p{margin:12px 0 0;font-size:30px}p+p{font-size:23px;opacity:.8}</style>
    <img src="data:image/png;base64,${symbol}"><div><h1>Kraftbuch</h1><p>${a}</p><p>${b}</p></div>`);
  fs.writeFileSync(path.join(ZIEL, sprache, 'google-titelbild-1024x500.jpg'), await p.screenshot({ type: 'jpeg', quality: 95 }));
  await p.setViewportSize({ width: 512, height: 512 });
  await p.setContent(`<body style="margin:0"><img style="display:block;width:512px" src="data:image/png;base64,${symbol}">`);
  fs.writeFileSync(path.join(ZIEL, 'google-symbol-512.png'), await p.screenshot()); await p.close();
}

(async () => {
  const s = await server(WURZEL, PORT), b = await chromium.launch();
  try {
    for (const sprache of ['de', 'en']) {
      await Promise.all(Object.entries(GROESSEN).map(async ([name, groesse]) => {
        const dir = path.join(ZIEL, sprache, name); fs.mkdirSync(dir, { recursive: true });
        const bilder = await fotos(b, sprache, groesse);
        const ctx = await b.newContext({ viewport: { width: groesse[0], height: groesse[1] }, deviceScaleFactor: groesse[2] }), r = await ctx.newPage();
        for (const [bild, text, foto] of bilder) fs.writeFileSync(path.join(dir, bild + '.jpg'), await rahmen(r, groesse, text, foto));
        await ctx.close();
      }));
      await titel(b, sprache);
    }
    console.log('Bilder in ' + ZIEL);
  } finally { await b.close(); s.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
