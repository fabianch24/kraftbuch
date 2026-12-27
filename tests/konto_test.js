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
  ok(!fehler.length, 'keine Skriptfehler ' + fehler.join(' | '));
  await b.close(); s.close(); process.exit(schlecht ? 1 : 0);
})();
