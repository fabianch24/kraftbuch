// Uhr über den ganzen Bildschirm (ab 3.259): Satzpause und Stoppuhr, klein und wieder groß, Reserve-Frage darin,
// Handy, kleines Handy, quer, Tablet, PC. Aufruf: node tests/vollbild_test.js (nach python3 bauen.py), Bilder mit BILDER=ordner
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch();
  for (const [breite, hoehe, schema] of [[390, 844, 'light'], [320, 568, 'dark'], [844, 390, 'light'], [820, 1180, 'light'], [1280, 800, 'dark'], [390, 664, 'light']]) {
    const wo = breite + '×' + hoehe + ': ';
    const ctx = await b.newContext({ viewport: { width: breite, height: hoehe }, colorScheme: schema, isMobile: breite < 800, hasTouch: breite < 900, locale: 'de-DE', serviceWorkers: 'block', deviceScaleFactor: process.env.BILDER ? 2 : 1 });
    await ctx.addInitScript(() => { window.__kb_test = window.__kb_voll = true; });
    const p = await ctx.newPage(), fehler = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
    await p.evaluate(() => { const K = window.__kb; Object.assign(K.S.db.einst, { kiOk: 1, regelnOk: 1, reserve: true }); K.starteTraining({ id: null, name: 'Probe', uebungen: [{ u: 'bankdruecken', saetze: 3, ziel: 8, bis: 12, aw: 0 }, { u: 'plank', saetze: 2, ziel: 20, bis: 45 }] }); for (const x of K.S.aktiv.uebungen) x.saetze = x.saetze.filter((s) => s.art !== 'w'); K.zeige('training'); });
    const tipp = async (x) => { await p.click(k(x)); await p.waitForTimeout(150); };
    const passt = () => p.evaluate(() => { const v = document.querySelector('[data-k="voll"]'); if (!v) return 'keine große Uhr'; const f = [];
      for (const e of v.querySelectorAll('button, h2, .voll-uhr, .voll-naechst')) { const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1) f.push((e.dataset.k || e.className) + ' seitlich'); }
      const t = v.querySelector('.voll-zeit').getBoundingClientRect(), u = v.querySelector('.voll-uhr').getBoundingClientRect(); if (t.width > u.width * 0.8) f.push('Zeit breiter als der Kranz'); if (v.scrollHeight > v.clientHeight + 1) f.push('muss gescrollt werden (' + v.scrollHeight + ' > ' + v.clientHeight + ')'); return f.join(); });
    const bild = async (n) => { if (process.env.BILDER) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(process.env.BILDER, n + '-' + breite + '.png') }); } };
    await p.fill(k('kg-0-0'), '60'); await p.fill(k('wdh-0-0'), '8'); await p.evaluate(() => document.activeElement.blur()); await tipp('ok-0-0');
    ok(!!(await p.$(k('voll'))) && /^[12]:\d\d$/.test(await p.textContent(k('voll-zeit'))), wo + 'nach dem Haken große Pausenuhr');
    ok(/Bankdrücken/.test(await p.textContent(k('voll-naechst'))), wo + 'nennt den nächsten Satz');
    ok(await passt() === '', wo + 'alles passt ' + await passt()); await bild('pause');
    await tipp('voll-rir-0-0-2'); ok(!(await p.$(k('voll-reserve-0-0'))) && await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze[0].rir === 2), wo + 'Reserve in der großen Uhr');
    const ende = () => p.evaluate(() => window.__kb.S.timer.ende); const e0 = await ende(); await tipp('voll-plus'); ok(await ende() === e0 + 15000, wo + '+15'); await tipp('voll-minus');
    await tipp('voll-klein'); ok(!(await p.$(k('voll'))) && !!(await p.$(k('timer'))), wo + '„Training ansehen“ zeigt die Leiste');
    await p.reload(); await p.waitForFunction(() => window.__kb && window.__kb.zeige); ok(!(await p.$(k('voll'))) && !!(await p.$(k('timer'))), wo + 'bleibt nach Neuladen klein');
    await tipp('timer-gross'); ok(!!(await p.$(k('voll'))), wo + 'Antippen der Leiste macht wieder groß');
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); ok(!(await p.$(k('voll'))), wo + 'Esc macht klein'); await tipp('timer-gross');
    await tipp('voll-weiter'); ok(!(await p.$(k('voll'))) && !(await p.$(k('timer'))), wo + '„Weiter“ beendet die Pause');
    await tipp('stoppuhr-1-0'); await p.waitForTimeout(1100);
    ok(!!(await p.$(k('voll'))) && /^0:0[1-3]$/.test(await p.textContent(k('voll-zeit'))), wo + 'Stoppuhr groß'); ok(await passt() === '', wo + 'Stoppuhr passt ' + await passt()); await bild('stopp');
    await tipp('voll-klein'); ok(!(await p.$(k('voll'))) && !!(await p.$(k('stoppuhr-zeit'))), wo + 'Stoppuhr klein läuft weiter'); await tipp('stopp-gross');
    await tipp('voll-stopp'); ok(await p.evaluate(() => window.__kb.S.aktiv.uebungen[1].saetze[0].ok && !window.__kb.S.aktiv.stoppuhr), wo + 'Stopp hakt den Satz ab');
    ok(!!(await p.$(k('voll'))), wo + 'danach große Pause');
    await p.evaluate(() => { window.__kb.S.timer.ende = Date.now() + 300; }); await p.waitForTimeout(900); ok(/Weiter geht/.test(await p.textContent(k('voll-zeit'))), wo + 'Ende: Weiter geht’s'); await bild('fertig');
    await p.waitForTimeout(4200); ok(!(await p.$(k('voll'))), wo + 'Uhr verschwindet von selbst');
    ok(!fehler.length, wo + 'keine Programmfehler ' + fehler.join()); await ctx.close();
  }
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Alles in Ordnung'); process.exit(schlecht ? 1 : 0);
})();
