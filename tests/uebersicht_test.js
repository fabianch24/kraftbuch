// ab 3.283: volles Blatt „Heute anders“, ruhige Rahmen, Varianten-Auswahl, Kurve mit leichten Tagen, Übungsseite
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.resolve(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let falsch = 0; const ok = (w, t) => { if (!w) { falsch++; console.log('FEHLER ' + t); } };
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 600 }, isMobile: true, hasTouch: true, locale: 'de-DE', serviceWorkers: 'block', colorScheme: 'dark' });
  await ctx.addInitScript(() => { window.__kb_test = true; });
  const p = await ctx.newPage(), fehler = []; p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.uebung('chin-ups').name !== 'Unbekannte Übung');
  const k = (x) => `[data-k="${x}"]`;
  await p.evaluate(() => { const K = window.__kb, S = K.S; Object.assign(S.db.einst, { kiOk: 1, regelnOk: 1, neuGesehen: '9.999' });
    const ue = [{ u: 'bankdruecken', saetze: 3, ziel: 6, bis: 10 }, { u: 'kniebeugen', saetze: 3, ziel: 6, bis: 10 }];
    for (const [id, name] of [['a', 'Tag A'], ['b', 'Tag B'], ['c', 'Tag C']]) S.db.vorlagen[id] = { id, name, t: 1, plan: 'p', uebungen: ue };
    S.db.plan = { id: 'p', name: 'Plan', t: 1, tage: ['a', 'b', 'c'], naechster: 0 };
    const jetzt = Date.now(); // 12 Trainings, zwei davon viel leichter, eines mit Kurzhanteln
    for (let i = 12; i >= 1; i--) { const kg = i === 4 || i === 7 ? 30 : 80; S.db.trainings['t' + i] = { id: 't' + i, t: 1, name: 'Tag A', vorlage: 'a', start: jetzt - i * 3 * 864e5, ende: jetzt - i * 3 * 864e5 + 3e6,
      uebungen: [{ u: 'bankdruecken', saetze: [{ kg, wdh: 8, ok: true, art: 'n' }] }, { u: i === 2 ? 'kh-bank' : 'kniebeugen', saetze: [{ kg: 50, wdh: 8, ok: true, art: 'n' }] }] }; }
    K.zeige('training'); });
  // Blatt voll: die anderen Plantage müssen ganz zu sehen sein
  await p.click(k('heute-anders'));
  const g = await p.evaluate(() => [...document.querySelectorAll('.dialog > .gruppe')].map((e) => [e.clientHeight, e.scrollHeight]));
  ok(g.length === 1 && g[0][0] >= g[0][1] - 1 && g[0][0] >= 80, 'Anderer Plantag ist nicht zusammengedrückt ' + JSON.stringify(g));
  ok(await p.locator(k('vorlage-start-b')).isVisible(), 'Tag B steht im Blatt');
  await p.click(k('anders-zu'));
  // Kurve: leichte Tage als graue Punkte, die Linie lässt sie aus
  await p.evaluate(() => window.__kb.zeige('uebung', { id: 'bankdruecken' }));
  ok(await p.locator('.kurve .punkt-aus').count() === 2 && await p.locator('.kurve .punkt-k').count() === 10, 'Zwei leichte Tage grau');
  ok(/Graue Punkte/.test(await p.textContent(k('kurve-leicht'))), 'Graue Punkte erklärt');
  ok(!(await p.$(k('kurve-erklaerung'))), 'Formel steht nicht offen da'); await p.click(k('kurve-info'));
  ok(/Epley/.test(await p.textContent(k('kurve-erklaerung'))), 'Info-Zeichen zeigt die Erklärung');
  // Varianten: kurze Auswahl, Rest im Blatt mit Suche
  const opt = () => p.evaluate((s) => [...document.querySelector(s).options].map((o) => o.value), k('variante-uebung'));
  const kurz = await opt();
  ok(kurz.includes('bankdruecken') && kurz.includes('kh-bank') && kurz[kurz.length - 1] === 'alle' && kurz.length <= 7, 'Auswahl ist kurz ' + JSON.stringify(kurz));
  await p.selectOption(k('variante-uebung'), 'alle');
  const alle = await p.locator('[data-k^="variante-"]').count();
  ok(alle >= 10 && await p.locator('.dialog .gruppe-titel').count() >= 3, 'Alle Varianten nach Gerät ' + alle);
  const hoch = await p.evaluate(() => [...document.querySelectorAll('.dialog .gruppe')].every((e) => e.clientHeight >= e.scrollHeight - 1));
  ok(hoch, 'Gruppen im Variantenblatt nicht zusammengedrückt');
  await p.fill(k('varianten-suche'), 'negativ'); const n = await p.locator('.dialog .gr-zeile').count(); ok(n >= 2 && n < alle, 'Suche filtert ' + n);
  await p.locator('.dialog .gr-zeile').first().click(); await p.waitForTimeout(100);
  ok(!(await p.$('.dialog')) && /negativ|decline/i.test((await opt()).find((v) => v !== 'bankdruecken' && /negativ|decline/i.test(v)) || ''), 'Gewählte Variante geöffnet');
  // Notizfeld: nur ein Rahmen
  await p.evaluate(() => window.__kb.zeige('uebung', { id: 'bankdruecken' })); await p.click(k('notiz-uebung-knopf')); await p.waitForTimeout(100); await p.focus(k('notiz-uebung'));
  const r = await p.evaluate((s) => { const f = document.querySelector(s), z = f.closest('.notiz-zettel'); return [getComputedStyle(f).boxShadow, getComputedStyle(f).outlineStyle, getComputedStyle(z).outlineStyle]; }, k('notiz-uebung'));
  ok(r.join() === 'none,none,none', 'Notizfeld hat nur den Rahmen der Karte ' + JSON.stringify(r));
  // ab 3.285: laufendes Training: nur eine Übung offen, Tipp mit eigenem Knopf, Notiz an einer Stelle, ruhiges Menü
  await p.evaluate(() => { const K = window.__kb; K.S.db.notizen = {}; K.starteTraining(K.S.db.vorlagen.a); });
  await p.waitForSelector(k('ue-1'));
  const offen = () => p.evaluate(() => [...document.querySelectorAll('.karte.uebung.offen')].map((e) => e.dataset.k).join());
  ok(await offen() === 'ue-0', 'Nur die erste Übung ist offen: ' + await offen());
  await p.fill(k('wdh-0-0'), '7'); await p.click(k('auf-1'));
  ok(await offen() === 'ue-1' && !!(await p.$('.zu-zeile.ist-dran[data-k="ue-0"]')), 'Die andere löst sie ab, die dran ist bleibt erkennbar: ' + await offen());
  await p.click(k('auf-0')); ok(await offen() === 'ue-0' && await p.inputValue(k('wdh-0-0')) === '7', 'Eingetragene Werte bleiben beim Wechsel');
  ok(!(await p.$(k('empfehlung-0'))), 'Tipp ist zu'); await p.click(k('empfehlung-auf-0'));
  ok(!!(await p.$(k('empfehlung-0'))), 'Tipp öffnet sich an der Übung'); await p.click(k('empfehlung-auf-0')); ok(!(await p.$(k('empfehlung-0'))), 'derselbe Knopf schließt ihn');
  const stellen = () => p.evaluate(() => ['knopf', 'streifen', 'zettel'].filter((a) => document.querySelector('[data-k="notiz-0-' + a + '"]')).join());
  ok(await stellen() === 'knopf', 'Ohne Notiz nur der Knopf: ' + await stellen());
  await p.click(k('notiz-0-knopf')); ok(await stellen() === 'zettel', 'Beim Schreiben nur das Feld: ' + await stellen());
  await p.fill(k('notiz-0'), 'Stufe 3'); await p.click(k('notiz-0-zu')); ok(await stellen() === 'streifen', 'Mit Notiz nur der Streifen: ' + await stellen());
  await p.click(k('ue-menue-0'));
  ok(!(await p.$(k('bereich-6-10'))) && !(await p.$(k('ss-wahl'))) && !(await p.$(k('ue-schritt'))), 'Im Menü sind die Einstellungen zugeklappt');
  await p.click(k('menue-ss')); await p.click(k('ue-supersatz'));
  ok(await offen() === 'ue-0,ue-1', 'Im Supersatz sind beide offen: ' + await offen());
  ok(!fehler.length, 'keine Seitenfehler ' + fehler.slice(0, 3));
  console.log(falsch ? 'FEHLER: ' + falsch : 'Übersicht ok'); await b.close(); server.close(); process.exit(falsch ? 1 : 0);
})().catch((e) => { console.error('FEHLER', e.message); process.exit(1); });
