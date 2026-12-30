// Lange drücken (ab 3.259): Menüs an Vorlage, Verlauf, Übungsliste, Satz, Essen und Reitern; kurzes Tippen bleibt wie vorher.
// Nur erfundene Daten. Aufruf: node tests/halten_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true, locale: 'de-DE', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__kb_test = true; });
  const p = await ctx.newPage(), fehler = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
  const cdp = await ctx.newCDPSession(p);
  await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
  await p.evaluate(() => { const K = window.__kb; Object.assign(K.S.db.einst, { kiOk: 1, regelnOk: 1, neuGesehen: '3.261' });
    const v = { id: 'v', name: 'Probe', t: 1, uebungen: [{ u: 'bankdruecken', saetze: 3, ziel: 8, bis: 12 }] };
    K.S.db.vorlagen.v = v; K.starteTraining(v); for (const s of K.S.aktiv.uebungen[0].saetze) Object.assign(s, { kg: 40, wdh: 9, ok: true });
    K.S.aktiv.start -= 3 * 864e5; K.trainingBeenden(true); K.S.dialog = null; K.S.vorlagenAuf = true; localStorage.setItem('kb-vorlagen-auf', 'true'); K.zeige('training'); });
  // echter Finger: aufsetzen, 650 ms liegen lassen, abheben
  const halte = async (sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel);
    await p.waitForTimeout(200); const r = await p.locator(sel).first().boundingBox(), punkt = { x: Math.round(r.x + Math.min(40, r.width / 2)), y: Math.round(r.y + r.height / 2) };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punkt] }); await p.waitForTimeout(650); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(450); };
  const menue = () => p.$$eval('.aktion-liste button', (a) => a.map((x) => x.dataset.k.replace('halt-', '')).join(' '));
  const zu = async () => { await p.tap(k('aktion-abbrechen')); await p.waitForTimeout(350); };

  await halte(k('vorlage-v')); ok(await menue() === 'start bearbeiten duplizieren teilen loeschen', 'Vorlage: Menü (' + await menue() + ')');
  await p.tap(k('halt-loeschen')); await p.waitForTimeout(350); ok(!(await p.$(k('vorlage-v'))) && !!(await p.$(k('rueckgaengig'))), 'Vorlage gelöscht, „Rückgängig“ da');
  await p.tap(k('rueckgaengig')); await p.waitForTimeout(350); ok(!!(await p.$(k('vorlage-v'))), 'Vorlage wieder da');

  await halte(k('tab-training')); ok((await menue()).includes('leer'), 'Reiter Training: Schnellwahl (' + await menue() + ')'); await zu();

  await p.evaluate(() => window.__kb.zeige('verlauf')); const tr = await p.$eval('.verlauf-karte', (e) => e.dataset.k);
  await halte(k(tr)); ok(await menue() === 'ansehen nochmal vorlage bild bearbeiten loeschen', 'Verlauf: Menü (' + await menue() + ')'); await zu();
  await p.tap(k(tr)); await p.waitForTimeout(350); ok(!!(await p.$(k('nochmal'))), 'kurzes Tippen öffnet weiter das Training');

  await p.evaluate(() => window.__kb.zeige('uebungen')); const ue = await p.$eval('.ue-zeile', (e) => e.dataset.k);
  await halte(k(ue)); ok(await menue() === 'ansehen dazu fav', 'Übungsliste: Menü (' + await menue() + ')');
  await p.tap(k('halt-fav')); await p.waitForTimeout(350); ok(await p.evaluate(() => Object.keys(window.__kb.S.db.einst.fav || {}).length) === 1, 'Favorit gesetzt');

  await p.evaluate(() => { const K = window.__kb; K.starteTraining(K.S.db.vorlagen.v); });
  await halte(k('art-0-0')); ok(await menue() === 'art doppelt loeschen', 'Satz: Menü (' + await menue() + ')');
  const vorherZahl = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.length); await p.tap(k('halt-doppelt')); await p.waitForTimeout(350); const nachher = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.length); ok(nachher === vorherZahl + 1, 'Satz verdoppelt (' + vorherZahl + ' → ' + nachher + ')');
  await halte(k('kg-0-0')); ok(!(await p.$('.aktion-liste')), 'im Gewichtsfeld geht kein Menü auf');
  // ab 3.262: nichts markierbar (sonst „Kopieren / Übersetzen“ auf dem iPhone), Felder schon
  const wahl = (s) => p.$eval(s, (e) => getComputedStyle(e).userSelect);
  ok(await wahl('body') === 'none' && await wahl(k('kg-0-0')) !== 'none', 'Seite nicht markierbar, Gewichtsfeld schon');
  await halte(k('art-0-0')); ok(await wahl('.aktion-liste') === 'none' && await p.$eval('html', (e) => !e.classList.contains('haelt')), 'Menü nicht markierbar, Halten wieder beendet'); await zu();
  // ab 3.262: Fenster gleitet weg (Abbild ohne data-k) und ist danach fort
  await p.evaluate(() => document.documentElement.classList.add('bewegt'));
  await halte(k('art-0-0')); await p.tap(k('aktion-abbrechen')); ok(!!(await p.$('.dialog-geist')), 'Fenster gleitet weg'); ok(!(await p.$(k('aktion-abbrechen'))), 'nach Abbrechen nichts mehr anwählbar'); await p.waitForTimeout(400); ok(!(await p.$('.dialog-hg')), 'Abbild entfernt');
  ok(!fehler.length, 'keine Programmfehler ' + fehler.slice(0, 2).join(' '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Alle Prüfungen bestanden'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
