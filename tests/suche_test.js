// Übungssuche (ab 3.198): Wörter aus dem Gym, englische Namen und Tippfehler führen zur naheliegenden Übung; ohne Treffer geht es weiter.
// Aufruf: node tests/suche_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
const ERSTE = { 'rdl': 'rdl', 'flachbank': 'bankdruecken', 'military': 'schulterdruecken', 'larry scott': 'preacher-curl', 'seildrücken': 'trizeps-kabel', 'french press': 'stirndruecken',
  'beincurl': 'beinbeuger', 'innenschenkel': 'hip-adduction', 'beckenheben': 'hipthrust', 'stepper': 'stair-climber', 'barren': 'dips', 'chest fly': 'crossover', 'lunges': 'ausfall',
  'rudern': 'kabelrudern', 'rücken': 'hyperext', 'latzug eng': 'latziehen', 'bankdrüken': 'bankdruecken', 'latzihen': 'latziehen' };
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch(), fehler = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__kb_test = true; });
  const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.uebungenTreffer('hip adduction', null).length);
  const ids = (q) => p.evaluate((q) => window.__kb.uebungenTreffer(q, null).map((u) => u.id), q);
  const falsch = []; for (const [q, id] of Object.entries(ERSTE)) { const t = await ids(q); if (t[0] !== id) falsch.push(q + ' → ' + t[0]); }
  ok(!falsch.length, 'die naheliegende Übung steht oben ' + falsch.join(', '));
  ok(!(await ids('rücken')).includes('bankdruecken'), '„Rücken“ findet kein Bankdrücken');
  ok((await ids('unterarm')).length > 3, '„Unterarm“ findet Unterarm-Übungen');
  await p.evaluate(() => window.__kb.zeige('uebungen'));
  await p.fill(k('suche'), 'Kraftturm Zzz');
  ok(/Keine Übung gefunden/.test(await p.innerText(k('nichts'))), 'ohne Treffer steht das da');
  await p.click(k('eigene-uebung'));
  ok(await p.inputValue(k('neu-name')) === 'Kraftturm Zzz', 'eigene Übung: der gesuchte Name steht schon da');
  await p.click(k('neu-los'));
  ok((await ids('kraftturm zzz')).length === 1, 'angelegt und gefunden');
  await p.evaluate(() => window.__kb.zeige('training')); await p.click(k('start-leer'));
  if (await p.locator(k('uebung-dazu')).count()) {
    await p.click(k('uebung-dazu')); await p.fill(k('wahl-suche'), 'Qxv Gerät'); await p.click(k('nichts-anlegen')); await p.click(k('neu-los'));
    ok(await p.innerText(k('wahl-los')) === 'Hinzufügen (1)', 'aus der Auswahl angelegt: zurück und gleich ausgewählt');
  } else ok(false, 'Training gestartet');
  ok(!fehler.length, 'keine Seitenfehler ' + fehler.join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' FEHLER' : 'alles ok'); process.exit(schlecht ? 1 : 0);
})();
