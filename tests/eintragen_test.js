// Sätze eintragen am Handy (ab 3.209): Der abgehakte Satz bleibt stehen, der nächste ist ohne Wischen erreichbar (auch in der nächsten Übung),
// die Felder sind 44 Pixel hoch. Nur erfundene Daten. Aufruf: node tests/eintragen_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch();
  for (const [breite, hoehe, reserve] of [[390, 664, false], [390, 664, true], [320, 568, true]]) {
    const ctx = await b.newContext({ viewport: { width: breite, height: hoehe }, isMobile: true, hasTouch: true, locale: 'de-DE', serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.__kb_test = true; });
    const p = await ctx.newPage(), fehler = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
    await p.evaluate((reserve) => { const K = window.__kb; Object.assign(K.S.db.einst, { kiOk: 1, regelnOk: 1, reserve });
      const v = { id: 'v', name: 'Probe', t: 1, uebungen: ['bankdruecken', 'latziehen', 'kniebeugen'].map((u) => ({ u, saetze: 3, ziel: 8, bis: 12 })) };
      K.S.db.vorlagen.v = v; K.starteTraining(v); for (const x of K.S.aktiv.uebungen) for (const s of x.saetze) Object.assign(s, { kg: 40, wdh: 9, ok: true });
      K.S.aktiv.start -= 3 * 864e5; K.trainingBeenden(true); K.S.dialog = null; K.zeige('training'); K.starteTraining(v); }, reserve);
    const lage = (s) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { o: r.top, u: r.bottom, h: r.height, frei: document.querySelector('.unten').getBoundingClientRect().top, kopf: document.querySelector('.training-kopf').getBoundingClientRect().bottom }; }, s);
    const wo = `${breite}×${hoehe}, Reserve ${reserve ? 'an' : 'aus'}`, verdeckt = [], gesprungen = [];
    ok((await lage(k('kg-0-0'))).h >= 44 && (await lage(k('wdh-0-0'))).h >= 44, wo + ': Felder für kg und Wiederholungen sind 44 px hoch');
    // ab 3.257: „So geht's“ zeigt Bild und Anleitung im Training, nach drei Trainings mit der Übung nicht mehr
    await p.tap(k('so-gehts-0')); await p.waitForSelector('.dialog ol.anleitung li');
    ok(await p.locator('.dialog .clip').evaluate((e) => e.offsetHeight) > 100, wo + ': So geht’s zeigt Bild und Anleitung');
    await p.tap(k('dialog-zu')); await p.waitForTimeout(400);
    ok(await p.evaluate(() => { const K = window.__kb, t = Object.values(K.S.db.trainings)[0]; for (const i of [1, 2]) K.S.db.trainings['x' + i] = { ...t, id: 'x' + i }; K.render(); const weg = !document.querySelector('[data-k="so-gehts-0"]'); for (const i of [1, 2]) delete K.S.db.trainings['x' + i]; K.render(); return weg; }), wo + ': nach drei Trainings ist der Knopf weg');
    let n = 0;
    for (let xi = 0; xi < 3; xi++) for (let si = 0; si < await p.evaluate((i) => window.__kb.S.aktiv.uebungen[i].saetze.length, xi); si++) {
      const haken = k('ok-' + xi + '-' + si), vor = await lage(haken);
      if (n && (vor.u > vor.frei || vor.o < vor.kopf)) verdeckt.push(xi + '-' + si);
      if (!n) await p.locator(haken).scrollIntoViewIfNeeded();
      await p.tap(haken); n++; await p.waitForTimeout(850);
      const da = await lage(haken); if (breite >= 360 && da.o < da.kopf - 2) gesprungen.push(xi + '-' + si); // der eben abgehakte Satz bleibt zu sehen
      if (reserve && await p.$(k('rir-' + xi + '-' + si + '-2'))) { await p.tap(k('rir-' + xi + '-' + si + '-2')); await p.waitForTimeout(850); }
    }
    ok(n >= 9 && !verdeckt.length, wo + ': ' + n + ' Sätze nacheinander abgehakt, ohne zu wischen' + (verdeckt.length ? ' (verdeckt: ' + verdeckt.join(', ') + ')' : ''));
    ok(!gesprungen.length, wo + ': der abgehakte Satz bleibt sichtbar' + (gesprungen.length ? ' (weg: ' + gesprungen.join(', ') + ')' : ''));
    // wieder öffnen: die Zeile bleibt genau stehen
    await p.evaluate(() => document.querySelector('[data-k="ok-2-1"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); const a = await lage(k('ok-2-1')); await p.tap(k('ok-2-1')); await p.waitForTimeout(400); const z = await lage(k('ok-2-1'));
    ok(Math.abs(a.o - z.o) <= 2, wo + ': beim Wiederöffnen bleibt der Satz stehen (' + Math.round(z.o - a.o) + ' px)');
    ok(!fehler.length, wo + ': keine Programmfehler ' + fehler.slice(0, 2).join(' '));
    await ctx.close();
  }
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Alle Prüfungen bestanden'); process.exit(schlecht ? 1 : 0);
})();
