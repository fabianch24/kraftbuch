// Zustimmung für Gesundheitswerte (ab 3.253): Ohne sie bleiben Gewicht, Zielgewicht, Maße, Health-Werte und Läufe mit Puls auf dem Gerät, alles andere geht
// online. Zurücknehmen, zweites Gerät, Löschen, Bestand von früher, zweites Konto, Handy/Tablet/PC. Nur erfundene Daten.
// Aufruf nach python3 bauen.py: node tests/gesund_test.js [bilderordner]   (läuft in gym_test mit)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website'), BILDER = process.argv[2];
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' });
  if (f !== '/index.html') return fs.createReadStream(p).pipe(r); const h = fs.readFileSync(p, 'utf8'), i = h.lastIndexOf('})();\n</script>'); r.end(h.slice(0, i) + 'window.__ev = (c) => eval(c);\n' + h.slice(i)); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/', b = await chromium.launch(), fehler = [];
  let cloud = {};
  const geraet = async (breite, dunkel) => {
    const ctx = await b.newContext({ viewport: { width: breite || 390, height: breite > 900 ? 800 : 844 }, colorScheme: dunkel ? 'dark' : 'light', locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.__kb_test = true; }); await ctx.addInitScript(require('./wolke.js')); await ctx.route(/\/firebase\//, (r) => r.abort());
    await ctx.exposeFunction('cloudLesen', (p) => cloud[p] || null); await ctx.exposeFunction('cloudSchreiben', (p, v) => { if (v == null) delete cloud[p]; else cloud[p] = JSON.parse(v); });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
    p.verbinden = async () => { await p.waitForFunction(() => window.__kb && window.__ev);
      await p.evaluate(() => { const K = window.__kb; K.FB.db = {}; K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), getDoc: async (r) => { const d = await window.cloudLesen(r.pfad); return { exists: () => !!d, data: () => d }; }, setDoc: async (r, v) => window.cloudSchreiben(r.pfad, JSON.stringify(v)), deleteDoc: async (r) => window.cloudSchreiben(r.pfad, null) }; window.__wolke(K.FB.fs); });
      p.ev = (c) => p.evaluate((x) => window.__ev(x), c); p.an = (uid) => p.ev(`S.nutzer = { uid: '${uid || 'test'}', displayName: 'Test' }, abgleich().then(() => S.sync)`); p.hoch = () => p.ev('hochladen()');
      p.frage = async () => !!(await p.$(k('gesund-ok-ja'))); };
    await p.goto(URL_); await p.verbinden(); return p; };
  const stamm = (uid) => cloud['nutzer/' + (uid || 'test') + '/daten/gym-stamm'] || {}, koerper = () => stamm().koerper || {}, da = () => Object.keys(koerper()).filter((x) => !koerper()[x].weg).sort().join();
  const heute = (art) => 'Object.keys(S.db.koerper).filter((x) => x.startsWith("' + art + '-")).length';

  // Angemeldet, erster Eintrag: gefragt wird sofort, bis zur Antwort geht nur anderes hoch
  const p = await geraet(); ok(await p.an() === 'ok' && !(await p.frage()), 'Ohne Gesundheitswerte keine Frage');
  await p.evaluate(() => window.__kb.zeige('fortschritt', { teil: 'koerper' })); await p.fill(k('gewicht'), '82,5'); await p.click(k('gewicht-eintragen'));
  ok(await p.frage(), 'Erstes Gewicht: die App fragt');
  await p.ev(`S.db.koerper['bild-1'] = { id: 'bild-1', t: jetzt(), datum: jetzt(), bild: true }, S.db.koerper['lauf-ohne'] = { id: 'lauf-ohne', t: jetzt(), datum: jetzt(), lauf: { art: 'Dauerlauf', km: 5, sek: 1700 } },
    S.db.koerper['lauf-mit'] = { id: 'lauf-mit', t: jetzt(), datum: jetzt(), lauf: { art: 'Dauerlauf', km: 5, sek: 1700, puls: 150 } }, S.db.koerper['lauf-runde'] = { id: 'lauf-runde', t: jetzt(), datum: jetzt(), lauf: { art: 'Intervalle', runden: [{ typ: 'lauf', m: 400, puls: 170 }] } },
    S.db.koerper['hl-1'] = { id: 'hl-1', t: jetzt(), datum: jetzt(), hl: { schritte: 8000 } }, S.db.koerper['mass-1'] = { id: 'mass-1', t: jetzt(), datum: jetzt(), masse: { arm: 38 } }, S.db.notizen.dips = { id: 'dips', t: jetzt(), text: 'langsam' }, S.db.einst.gewichtZiel = 78, S.db.einst.t = jetzt(), sichern(), 1`);
  await p.hoch(); ok(da() === 'bild-1,lauf-ohne' && stamm().notizen.dips && !('gewichtZiel' in stamm().einst), 'Vor der Antwort geht nur anderes online: ' + da());
  if (BILDER) await p.screenshot({ path: BILDER + '/frage-handy.png' });
  await p.click(k('gesund-ok-nein')); await p.hoch(); await p.an(); await p.an();
  ok(stamm().einst.gesundOk === 0 && da() === 'bild-1,lauf-ohne' && !JSON.stringify(cloud).includes('82.5') && !('gewichtZiel' in stamm().einst), 'Nein: nichts davon geht online, auch nach weiteren Abgleichen');
  ok(await p.ev(heute('kg')) === 1 && await p.ev('S.db.einst.gewichtZiel') === 78 && !(await p.frage()), 'Auf dem Gerät ist alles noch da, keine zweite Frage');
  ok(/nur auf diesem Gerät/.test(await p.textContent(k('gesund-zeile'))), 'Beim Gewicht steht, dass es nur hier liegt'); if (BILDER) await p.screenshot({ path: BILDER + '/zeile-handy.png' });
  await p.reload(); await p.verbinden(); await p.an(); ok(!(await p.frage()) && await p.ev('S.db.einst.gewichtZiel') === 78 && await p.ev(heute('kg')) === 1, 'Nach dem Neuladen auch');

  // Zustimmen in den Einstellungen, zweites Gerät bekommt Werte und Antwort
  await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'recht' })); ok(!(await p.isChecked(k('gesund-schalter'))), 'Schalter ist aus');
  await p.click(k('gesund-schalter')); await p.click(k('gesund-ok-ja')); await p.hoch();
  ok(stamm().einst.gesundOk > 0 && stamm().einst.gewichtZiel === 78 && da().split(',').length === 7 && await p.isChecked(k('gesund-schalter')), 'Zugestimmt: alles geht online, auch was vorher hier blieb');
  const q = await geraet(); await q.ev(`S.db.koerper['kg-q'] = { id: 'kg-q', t: jetzt(), datum: jetzt(), kg: 90 }, sichern(), 1`); await q.an();
  ok(!(await q.frage()) && /kg-q/.test(da()) && await q.ev('S.db.einst.gewichtZiel') === 78, 'Zweites Gerät: keine neue Frage, die Zustimmung gilt für das Konto');

  // Zurücknehmen: online bleibt, Neues nicht mehr; das andere Gerät hält sich daran, auch bevor es davon weiß
  await p.an(); await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'recht' })); await p.click(k('gesund-schalter')); await p.hoch(); const vorher = JSON.stringify(koerper());
  ok(stamm().einst.gesundOk === 0 && stamm().einst.gewichtZiel === 78 && !!(await p.$(k('gesund-stand'))), 'Zurückgenommen: der Stand online bleibt unverändert');
  await q.ev(`S.db.koerper['kg-neu'] = { id: 'kg-neu', t: jetzt(), datum: jetzt(), kg: 91 }, S.db.koerper['kg-q'].kg = 89, S.db.koerper['kg-q'].t = jetzt(), sichern(), 1`); await q.hoch();
  ok(JSON.stringify(koerper()) === vorher && await q.ev('S.db.einst.gesundOk') === 0 && await q.ev('S.db.koerper["kg-q"].kg') === 89, 'Zweites Gerät lädt nichts mehr hoch, die Änderung bleibt dort');
  await p.ev('S.db.einst.gewichtZiel = 75, S.db.einst.t = jetzt(), sichern(), 1'); await p.hoch(); await p.an(); ok(stamm().einst.gewichtZiel === 78 && await p.ev('S.db.einst.gewichtZiel') === 75, 'Neues Zielgewicht bleibt auf dem Gerät');
  // Löschen räumt auch online auf, Nie-Hochgeladenes hinterlässt dort keine Spur
  await p.ev(`koerperWeg('mass-1'), S.db.koerper['kg-hier'] = { id: 'kg-hier', t: jetzt(), datum: jetzt(), kg: 80 }, sichern(), koerperWeg('kg-hier'), 1`); await p.hoch();
  ok(koerper()['mass-1'].weg && !('masse' in koerper()['mass-1']) && !koerper()['kg-hier'], 'Gelöschtes ist auch online weg');

  // Bestand von früher: Werte liegen schon online, noch nie gefragt
  cloud = {}; const alt = { id: 'kg-alt', t: 5, datum: Date.now() - 864e5, kg: 84 }; cloud['nutzer/test/daten/gym-stamm'] = { t: 5, monate: [], koerper: { 'kg-alt': alt }, einst: { t: 5, gewichtZiel: 80 } };
  for (const [breite, name, dunkel, en] of [[360, 'handy-dunkel', true], [820, 'tablet'], [1280, 'pc-englisch', false, true]]) {
    const g = await geraet(breite, dunkel); if (en) await g.ev('S.db.einst.sprache = "en", S.db.einst.t = jetzt(), render(), 1'); await g.an(); ok(await g.frage(), name + ': nach dem Update kommt die Frage einmal beim Öffnen'); await g.waitForTimeout(500);
    ok(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('[data-k^="gesund-ok"]')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })), name + ': Frage passt auf den Schirm');
    if (en) ok(/Back up health values/.test(await g.textContent(k('dialog-gesund-ok'))) && !/[äöüß]/.test(await g.textContent(k('dialog-gesund-ok'))), 'Frage auf Englisch');
    if (BILDER) await g.screenshot({ path: BILDER + '/frage-' + name + '.png' });
    await g.ev(`S.dialog = null, S.db.koerper['kg-${breite}'] = { id: 'kg-${breite}', t: jetzt(), datum: jetzt(), kg: 83 }, sichern(), render(), 1`); await g.hoch(); await g.an();
    ok(JSON.stringify(koerper()) === JSON.stringify({ 'kg-alt': alt }) && stamm().einst.gewichtZiel === 80 && !(await g.frage()), name + ': weggetippt, der alte Stand bleibt online, Neues hier, keine Dauerfrage');
    await g.evaluate(() => window.__kb.zeige('mehr', { teil: 'recht' })); await g.waitForTimeout(400); ok(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': Einstellungen passen'); if (BILDER) { await g.locator(k('schutz-teil')).scrollIntoViewIfNeeded(); await g.screenshot({ path: BILDER + '/einstellungen-' + name + '.png' }); }
    await g.context().close(); }
  // Im Training wird nicht gefragt
  const t = await geraet(); await t.ev('S.aktiv = { id: "x", start: jetzt(), uebungen: [], name: "Test" }, 1'); await t.an(); ok(!(await t.frage()), 'Mitten im Training keine Frage');

  // Zweites Konto: Die Zustimmung des ersten gilt nicht für das zweite
  const z = await geraet(); await z.ev(`S.db.koerper['kg-a'] = { id: 'kg-a', t: jetzt(), datum: jetzt(), kg: 70 }, S.db.einst.gesundOk = 7, S.db.einst.t = jetzt(), dbSpeichern(), kontoGemeldet({ uid: 'a', displayName: 'A' }), 1`); await z.waitForTimeout(600);
  await z.ev(`S.nutzer = null, kontoGemeldet({ uid: 'b', displayName: 'B' }), 1`); await z.click(k('konto-mit')); await z.waitForSelector(k('gesund-ok-ja'));
  ok(!!(stamm('a').koerper || {})['kg-a'] && !(stamm('b').koerper || {})['kg-a'], 'In ein anderes Konto übernommen: dort wird neu gefragt, vorher geht nichts hoch');
  ok(!fehler.length, 'Keine Fehler in der Seite ' + fehler.slice(0, 3).join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Gesundheitswerte: alles ok'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
