// Zweites Google-Konto auf demselben Gerät (ab 3.247): erst fragen, getrennt halten oder übernehmen, nichts geht verloren. Nur Testdaten.
// Aufruf nach python3 bauen.py: node tests/konto_test.js [bilderordner]   (läuft in gym_test mit)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const SEITE = path.join(__dirname, '..', 'website'), BILDER = process.argv[2];
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; };
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp' };
const dienen = () => new Promise((fertig) => { const s = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(SEITE, f);
  if (f === '/cloud.json' || !p.startsWith(SEITE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' });
  if (f !== '/index.html') return fs.createReadStream(p).pipe(r);
  const h = fs.readFileSync(p, 'utf8'), i = h.lastIndexOf('})();\n</script>'); r.end(h.slice(0, i) + 'window.__ev = (c) => eval(c);\n' + h.slice(i)); }); s.listen(0, () => fertig(s)); });
(async () => {
  const s = await dienen(), b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' }), p = await ctx.newPage(), fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto('http://localhost:' + s.address().port + '/'); await p.waitForFunction(() => window.__ev && window.__ev('!!S.db'));
  const ev = (c) => p.evaluate((x) => window.__ev(x), c);
  const melde = (uid) => ev('kontoGemeldet(' + (uid ? '{ uid: "' + uid + '", displayName: "Test", email: "' + uid + '@example.org" }' : 'null') + ')');
  const trainings = () => ev('Object.keys(S.db.trainings).sort().join()');
  const eintragen = (id) => ev('S.db.trainings["' + id + '"] = { id: "' + id + '", start: Date.now() - 3600000, ende: Date.now(), t: Date.now(), name: "Test", uebungen: [] }; dbSpeichern()');

  await eintragen('von-a'); await melde('a');
  ok(await ev('S.nutzer && S.nutzer.uid') === 'a' && !await ev('!!S.dialog && S.dialog.art === "konto-wahl"'), 'erstes Konto: keine Frage');
  await melde(null); await melde('a'); ok(await ev('S.nutzer.uid') === 'a', 'dasselbe Konto wieder: keine Frage');
  await melde(null); await melde('b');
  ok(await ev('S.nutzer === null && S.dialog.art === "konto-wahl"') && !!await p.$('[data-k="konto-getrennt"]'), 'zweites Konto: fragt, noch nicht angemeldet');
  if (BILDER) await p.waitForTimeout(700);
  if (BILDER) await p.screenshot({ path: BILDER + '/konto-wahl.png' });
  await p.click('[data-k="konto-getrennt"]');
  ok(await ev('S.nutzer.uid') === 'b' && await trainings() === '', 'getrennt: zweites Konto sieht die Trainings nicht');
  await eintragen('von-b'); await melde(null); await melde('a');
  ok(!!await p.$('[data-k="konto-getrennt"]'), 'zurück zum ersten Konto: fragt wieder');
  await p.click('[data-k="konto-getrennt"]');
  ok(await trainings() === 'von-a', 'getrennt: die Trainings des ersten Kontos sind wieder da');
  await p.reload(); await p.waitForFunction(() => window.__ev && window.__ev('!!S.db'));
  ok(await trainings() === 'von-a', 'auch nach dem Neuladen');
  await melde('b'); await p.click('[data-k="konto-mit"]');
  ok(await trainings() === 'von-a,von-b' && await ev('S.nutzer.uid') === 'b', 'übernehmen: beide Stände zusammen, nichts fehlt');
  await melde(null); await melde('c'); await p.click('[data-k="konto-nein"]');
  ok(await ev('!S.nutzer && !S.dialog') && await trainings() === 'von-a,von-b', 'Abbrechen ändert nichts');

  // ab 3.251: Ränder. Jedes Mal frisch anfangen.
  const frisch = async (q) => { await q.evaluate(() => { window.__ev = null; localStorage.clear(); location.reload(); }); await q.waitForFunction(() => window.__ev && window.__ev('!!S.db')); };
  const liegt = (k) => p.evaluate((x) => JSON.parse(localStorage.getItem(x)), k);
  // Konto löschen samt Gerät: das andere Konto behält Trainings und Fotos
  await frisch(p); await eintragen('von-a'); await ev('S.db.essen.ea = { id: "ea", t: 5, datum: Date.now(), name: "A", foto: true }; S.db.koerper.ka = { id: "ka", t: 5, datum: Date.now(), bild: true }; dbSpeichern(); Promise.all([fotoIdb("put", "ea", "x"), fotoIdb("put", "koerperbild-ka", "x")]).then(() => 1)');
  await melde('a'); await melde(null); await melde('b'); await p.click('[data-k="konto-getrennt"]'); await eintragen('von-b'); await ev('fotoIdb("put", "eb", "x").then(() => 1)');
  await ev('(() => { FB.fs = {}; FB.db = {}; FB.au = { reauthenticateWithPopup: async () => {}, GoogleAuthProvider: class {}, deleteUser: async () => {} }; kontoDatenLoeschen = async () => {}; S.sync = "ok"; return kontoLoeschen({ lokal: true }).then(() => { FB.fs = FB.au = undefined; }); })()');
  const fotos = await ev('Promise.all(["ea", "koerperbild-ka", "eb"].map((x) => fotoIdb("get", x))).then((l) => l.map(Boolean).join())');
  ok(await trainings() === '' && Object.keys(await liegt('kb-beiseite')).join() === 'a' && /anderen Kontos/.test(await ev('S.hinweis')), 'Konto b samt Gerät gelöscht: Trainings von a liegen noch beiseite');
  ok(fotos === 'true,true,false', 'Fotos von a bleiben, die von b sind weg ' + fotos);
  await melde(null); await melde('a'); ok(await trainings() === 'von-a' && !await ev('!!S.dialog'), 'a meldet sich an und hat alles wieder');

  // Nichts Eigenes da: ohne Frage wechseln, Einstellungen und Zustimmungen bleiben beim alten Konto
  await frisch(p); await melde('a'); await ev('S.db.einst.kiOk = 7; S.db.einst.t = Date.now(); dbSpeichern()'); await melde(null); await melde('b');
  ok(await ev('S.nutzer.uid') === 'b' && !await ev('S.db.einst.kiOk'), 'leeres Gerät: keine Frage, KI-Zustimmung von a gilt nicht für b');
  await melde(null); await melde('a'); ok(await ev('S.db.einst.kiOk') === 7, 'bei a gilt sie wieder');

  // Zwei Fenster: Das eine wechselt das Konto, das andere lädt neu und mischt nichts
  await frisch(p); await eintragen('von-a'); await melde('a'); const p2 = await ctx.newPage(); p2.on('pageerror', (e) => fehler.push(e.message));
  await p2.goto(p.url()); await p2.waitForFunction(() => window.__ev && window.__ev('!!S.db')); await p2.evaluate(() => { window.__alt = true; });
  await melde(null); await melde('b'); await p.click('[data-k="konto-getrennt"]'); await eintragen('von-b');
  await p2.waitForFunction(() => !window.__alt && window.__ev && window.__ev('!!S.db')); await p2.evaluate(() => window.__ev('kontoGemeldet({ uid: "b", displayName: "Test" })'));
  ok(await p2.evaluate(() => window.__ev('Object.keys(S.db.trainings).join()')) === 'von-b' && await trainings() === 'von-b', 'zweites Fenster lädt neu und zeigt nur b'); await p2.close();
  ok(Object.keys((await liegt('kb-beiseite')).a.db.trainings).join() === 'von-a', 'der Stand von a ist rein geblieben');

  // Speicher voll: nichts geht verloren, nichts mischt sich
  for (const zuviel of ['kb-beiseite', 'kb-db']) {
    await frisch(p); await eintragen('von-a'); await melde('a'); await melde(null); await melde('b');
    await ev('window.__set = ls.set; ls.set = (k, v) => (k === "' + zuviel + '" && !v.a !== (k === "kb-beiseite") && !(v.trainings || {})["von-a"] ? false : window.__set(k, v))'); await p.click('[data-k="konto-getrennt"]');
    ok(!!await p.$('.dialog [role=alert]') && await trainings() === 'von-a' && await liegt('kb-konto') === 'a' && !!(await liegt('kb-db')).trainings['von-a'], 'Speicher voll (' + zuviel + '): alles bleibt, wie es war');
    await ev('ls.set = window.__set; 1'); await p.click('[data-k="konto-getrennt"]'); ok(await trainings() === '' && await ev('S.nutzer.uid') === 'b', 'danach klappt es');
  }
  ok(!fehler.length, 'keine Skriptfehler ' + fehler.join(' | '));
  await b.close(); s.close(); process.exit(schlecht ? 1 : 0);
})();
