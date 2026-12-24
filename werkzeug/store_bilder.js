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
    // Titelbild für Google Play (1024×500, Pflicht): Logo, Name und ein echtes Bild aus der App. Links und rechts bleibt Platz, Google schneidet manchmal zu.
    const daten = (f, typ) => 'data:image/' + typ + ';base64,' + fs.readFileSync(f).toString('base64'), t = await b.newPage({ viewport: { width: 1024, height: 500 } });
    await t.setContent(`<style>body{margin:0;width:1024px;height:500px;overflow:hidden;background:#090D19;color:#fff;font-family:Inter,system-ui,sans-serif;position:relative}
      .logo{position:absolute;left:52px;top:28px;width:260px;-webkit-mask:radial-gradient(closest-side,#000 82%,transparent)} h1{position:absolute;left:84px;top:262px;margin:0;font-size:72px;letter-spacing:-2px;line-height:1}
      p{position:absolute;left:87px;top:352px;margin:0;font-size:27px;line-height:1.35;color:#B9C4DA} .app{position:absolute;left:640px;top:54px;width:300px;border-radius:34px;border:7px solid #232B3D}</style>
      <img class="logo" src="${daten(path.join(__dirname, '../symbol.png'), 'png')}"><h1>Kraftbuch</h1><p>Sätze eintragen, Plan erstellen,<br>Fortschritt sehen.</p><img class="app" src="${daten(path.join(ZIEL, 'google-handy/1-training.jpg'), 'jpeg')}">`);
    await t.screenshot({ path: path.join(ZIEL, 'google-titelbild.png') });
    console.log('Bilder in ' + ZIEL);
  } finally { await b.close(); s.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
