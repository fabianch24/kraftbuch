// Großer Bildschirm (ab 3.206, src/47-breit.js): Reiter links, Liste neben Einzelheiten, Enter beim Nachtragen und Trainieren,
// und am Handy (auch quer) bleibt alles wie vorher. Aufruf: python3 bauen.py && node tests/breit_test.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  const p = path.join(WURZEL, f); if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;

(async () => {
  await new Promise((r) => server.listen(0, r));
  const b = await chromium.launch(), fehler = [];
  const neu = async (width, height, touch) => {
    const ctx = await b.newContext({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!touch, serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'de-DE' });
    await ctx.addInitScript(() => { window.__kb_test = true; });
    const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForSelector(k('start-leer'));
    await p.evaluate(() => { const kb = window.__kb, S = kb.S;
      for (let i = 0; i < 60; i++) { const start = Date.now() - (i + 1) * 2 * 86400000; S.db.trainings['t' + i] = { id: 't' + i, name: 'Training ' + i, start, ende: start + 3600000, t: 1,
        uebungen: [{ u: i % 2 ? 'bankdruecken' : 'kniebeugen', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }] }] }; }
      kb.render(); });
    return { ctx, p };
  };
  const lage = (p) => p.evaluate(() => { const t = document.querySelector('.tabs').getBoundingClientRect(); return { leiste: t.left === 0 && t.height > t.width, spalten: !!document.querySelector('.spalten'), md: !!document.querySelector('.md'), breiter: document.documentElement.scrollWidth - innerWidth }; });

  // PC: Reiter links, zwei Spalten, Verlauf als Liste neben dem Training
  let { ctx, p } = await neu(1280, 800);
  let l = await lage(p); ok(l.leiste && l.spalten && l.breiter <= 0, 'PC: Reiter links, Startseite in zwei Spalten ' + JSON.stringify(l));
  await p.evaluate(() => window.__kb.zeige('verlauf'));
  ok((await p.textContent('.md-detail h1')) === 'Training 0', 'Verlauf: neuestes Training steht rechts');
  await p.evaluate(() => { document.querySelector('.md-liste').scrollTop = 600; });
  await p.click(k('tr-t8'));
  const nach = await p.evaluate(() => ({ h1: document.querySelector('.md-detail h1').textContent, an: document.querySelector('.md-liste [aria-current="true"]').dataset.k, y: document.querySelector('.md-liste').scrollTop, ansicht: window.__kb.S.ansicht }));
  ok(nach.h1 === 'Training 8' && nach.an === 'tr-t8' && nach.ansicht === 'verlauf' && nach.y > 200, 'Antippen zeigt rechts, die Liste bleibt stehen ' + JSON.stringify(nach));

  // Bearbeiten mit der Tastatur
  await p.click(k('tr-edit')); await p.click(k('edit-kg-0-0')); await p.waitForTimeout(100); await p.keyboard.type('70'); await p.keyboard.press('Enter'); await p.keyboard.type('6'); await p.keyboard.press('Enter');
  ok(await p.evaluate(() => document.activeElement.dataset.k === 'edit-satz-dazu-0'), 'Enter führt von kg über Wiederholungen zu „+ Satz“');
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.activeElement.dataset.k === 'edit-kg-0-1'), 'Enter legt den Satz an und steht im neuen Gewicht');
  await p.keyboard.type('72,5'); await p.keyboard.press('Enter'); await p.keyboard.press('Shift+Enter');
  ok(await p.evaluate(() => document.activeElement.dataset.k === 'edit-kg-0-1'), 'Umschalt+Enter geht zurück');
  const saetze = await p.evaluate(() => window.__kb.S.db.trainings.t8.uebungen[0].saetze.map((s) => s.kg + 'x' + s.wdh));
  ok(saetze.join() === '70x6,72.5x6', 'Gespeichert: ' + saetze.join());

  // Übungen: Liste und Übung nebeneinander
  await p.click(k('tab-uebungen'));
  ok(!!(await p.$('.md-detail h1')), 'Übungen: rechts steht gleich eine Übung');
  await p.fill(k('suche'), 'Bankdrücken'); await p.click(k('uebung-bankdruecken'));
  const u = await p.evaluate(() => ({ h1: document.querySelector('.md-detail h1').textContent, suche: document.querySelector('[data-k=suche]').value, kurve: !!document.querySelector('.md-detail .kurve'), zurueck: [...document.querySelectorAll('.md-detail .zurueck')].some((e) => e.offsetParent) }));
  ok(u.h1 === 'Bankdrücken' && u.suche === 'Bankdrücken' && u.kurve && !u.zurueck, 'Übung mit Kurve daneben, Suche bleibt ' + JSON.stringify(u));

  // Vorlagen: Liste, Bearbeiten und Sammlung nebeneinander
  await p.evaluate(() => { const S = window.__kb.S; S.db.vorlagen.a = { id: 'a', name: 'Alpha', t: 1, uebungen: [{ u: 'bankdruecken', saetze: 3 }] }; S.db.vorlagen.b = { id: 'b', name: 'Beta', t: 1, uebungen: [] }; window.__kb.zeige('vorlage', { id: 'a' }); });
  ok(!!(await p.$(k('sammlung'))) && !(await p.$(k('v-uebung-dazu'))) && (await p.getAttribute(k('vl-a'), 'aria-current')) === 'true', 'Vorlage: Liste, Bearbeiten und Sammlung nebeneinander');
  await p.click(k('vl-b')); await p.fill(k('sam-suche'), 'Kniebeuge'); await p.press(k('sam-suche'), 'Enter'); await p.click(k('sam-bankdruecken')).catch(() => {});
  await p.fill(k('sam-suche'), 'Bankdrücken'); await p.click(k('sam-bankdruecken')); await p.click(k('sam-bankdruecken'));
  const vb = await p.evaluate(() => ({ u: window.__kb.S.db.vorlagen.b.uebungen.map((x) => x.u), suche: document.querySelector('[data-k=sam-suche]').value, a: window.__kb.S.db.vorlagen.a.uebungen.length }));
  ok(vb.u.join() === 'kniebeugen,bankdruecken' && vb.suche === 'Bankdrücken' && vb.a === 1, 'Enter und Antippen fügen hinzu, nichts doppelt, Suche bleibt ' + JSON.stringify(vb));

  // Laufendes Training: Enter hakt ab
  await p.click(k('tab-training')); await p.click(k('start-leer'));
  await p.evaluate(() => { const S = window.__kb.S; S.aktiv.uebungen.push({ u: 'bankdruecken', ziel: 8, saetze: [{ kg: '', wdh: '' }, { kg: '', wdh: '' }] }); window.__kb.render(); });
  await p.click(k('kg-0-0')); await p.waitForTimeout(100); await p.keyboard.type('80'); await p.keyboard.press('Enter'); await p.keyboard.type('5'); await p.keyboard.press('Enter');
  const akt = await p.evaluate(() => ({ s: window.__kb.S.aktiv.uebungen[0].saetze[0], fokus: document.activeElement.dataset.k }));
  ok(akt.s.ok && +akt.s.kg === 80 && +akt.s.wdh === 5 && akt.fokus === 'kg-0-1', 'Enter hakt den Satz ab und springt zum nächsten ' + JSON.stringify(akt));

  // Fenster schmal ziehen: wieder wie am Handy, und zurück
  await p.evaluate(() => window.__kb.zeige('verlauf'));
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(150);
  l = await lage(p); ok(!l.leiste && !l.md && l.breiter <= 0, 'Schmal gezogen: wie am Handy ' + JSON.stringify(l));
  await p.setViewportSize({ width: 1024, height: 768 }); await p.waitForTimeout(150);
  l = await lage(p); ok(l.leiste && l.md && l.breiter <= 0, 'Tablet quer: Liste neben Einzelheiten ' + JSON.stringify(l));
  await ctx.close();

  // Tablet hoch: Startseite in zwei Spalten (ab 3.280), sonst wie am Handy
  ({ ctx, p } = await neu(820, 1180, true));
  { const a = await lage(p); ok(!a.leiste && a.spalten && a.breiter <= 0, '820×1180: zwei Spalten, Reiter unten ' + JSON.stringify(a)); }
  await ctx.close();
  // Handy hoch und quer, großes Handy quer: unverändert
  for (const [w, hoehe] of [[390, 844], [844, 390], [932, 430]]) {
    ({ ctx, p } = await neu(w, hoehe, true));
    const a = await lage(p); await p.evaluate(() => window.__kb.zeige('verlauf')); await p.click(k('tr-t3'));
    const d = await lage(p), ansicht = await p.evaluate(() => window.__kb.S.ansicht);
    ok(!a.leiste && !a.spalten && !d.md && ansicht === 'tr' && d.breiter <= 0, w + '×' + hoehe + ': wie bisher');
    await ctx.close();
  }
  ok(!fehler.length, 'keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
  await b.close(); server.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Großer Bildschirm: alles ok'); process.exit(fehlerZahl ? 1 : 0);
})();
