// Bildschirmfotos für App Store und Google Play (ab 3.147), in den verlangten Pixelgrößen. Maße: doku/app-stores.md.
// Aufruf nach python3 bauen.py: node werkzeug/store_bilder.js [Zielordner]   (Vorgabe: store-bilder/, wird nicht eingecheckt)
// Daten: tests/iphone/testdaten (Strong-Export). Vor dem Hochladen ansehen: Name und Gewichte in den Bildern sieht jeder.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { server } = require('../tests/iphone/iphone');
const { vor, zeige, k, WURZEL } = require('../tests/iphone/kraftbuch');
const ZIEL = path.resolve(process.argv[2] || 'store-bilder'), PORT = 8797;
const GROESSEN = { 'apple-iphone-mittel': [402, 874, 3], 'apple-iphone-gross': [440, 956, 3], 'apple-ipad-13': [1032, 1376, 2], 'google-handy': [432, 864, 2.5] };
const SEITEN = [
  ['1-training', async (p) => { await zeige('training')(p); await p.click(k('naechstes-start')); await p.waitForSelector(k('ok-0-0')); await p.click(k('ok-0-0')); }],
  ['2-start', async (p) => { await p.evaluate(() => { const K = window.__kb; K.S.aktiv = K.S.timer = K.S.dialog = null; K.zeige('training'); }); }],
  ['3-uebung', zeige('uebung', { id: 'bankdruecken' })], ['4-fortschritt', zeige('fortschritt')], ['5-plan', zeige('meinplan')], ['6-studien', zeige('studien')], ['7-uebungen', zeige('uebungen')],
];
(async () => {
  const s = await server(WURZEL, PORT), b = await chromium.launch();
  try {
    await Promise.all(Object.entries(GROESSEN).map(async ([name, [width, height, deviceScaleFactor]]) => {
      const dir = path.join(ZIEL, name); fs.mkdirSync(dir, { recursive: true });
      const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor, colorScheme: 'dark', isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'de-DE' });
      await ctx.addInitScript(() => { window.__kb_test = true; }); // ohne Einblendungen, Update-Prüfung und Offline-Hilfe
      const p = await ctx.newPage(); await p.goto('http://localhost:' + PORT + '/'); await vor(p);
      await p.evaluate(() => { window.__kb.S.db.einst.profilName = 'Alex'; });
      if (await p.$(k('neu-ok'))) await p.click(k('neu-ok')); // Karte „Neu im Kraftbuch“ weg
      for (const [bild, gehe] of SEITEN) { await gehe(p); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(900); await p.screenshot({ path: path.join(dir, bild + '.jpg'), type: 'jpeg', quality: 95 }); }
      await ctx.close();
    }));
    console.log('Bilder in ' + ZIEL);
  } finally { await b.close(); s.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
