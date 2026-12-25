// Bedienbar mit Tastatur, Vorlesefunktion, großer Schrift und auf sehr schmalen Anzeigen (ab 3.193).
// Aufruf: node tests/bedienbar_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch(), fehler = [];
  const seite = async (breite, hoehe) => {
    const ctx = await b.newContext({ viewport: { width: breite, height: hoehe }, hasTouch: true, locale: 'de-DE', serviceWorkers: 'block', reducedMotion: 'reduce' });
    await ctx.addInitScript(() => { window.__kb_test = true; }); await ctx.route(/\/firebase\//, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message)); await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.zeige); await p.click('[data-k="vorlagen-auf"]'); // ab 3.200 beim ersten Öffnen eingeklappt
   
    return p; };
  const p = await seite(390, 844);
  const fokus = () => p.evaluate(() => { const a = document.activeElement; return a === document.body ? '' : a.getAttribute('data-k') || a.tagName.toLowerCase(); });
  const taste = async (ziel, t) => { await p.focus(k(ziel)); await p.keyboard.press(t || 'Enter'); };

  await taste('vorlage-start-start-push');
  ok(await fokus() === 'main', 'Neue Ansicht: Fokus liegt im Inhalt, nicht verloren');
  await taste('ue-menue-0');
  ok(await p.evaluate(() => !!document.activeElement.closest('[role=dialog]') && document.querySelector('main').inert), 'Fenster bekommt den Fokus, dahinter ist gesperrt');
  await p.keyboard.press('Escape');
  ok(!(await p.$('[role=dialog]')) && await fokus() === 'ue-menue-0', 'Esc schließt das Fenster, Fokus zurück auf den Knopf');
  // Verschieben per Tastatur: Supersatz bleibt zusammen, Fokus bleibt
  const folge = () => p.evaluate(() => window.__kb.S.aktiv.uebungen.map((x) => x.u));
  const start = await folge();
  await taste('ue-menue-0');
  ok(await p.$eval(k('ue-schieben'), (e) => e.offsetWidth <= 1), 'Verschiebe-Knöpfe sind ohne Tastaturfokus unsichtbar');
  await taste('ue-runter');
  ok((await folge())[1] === start[0] && await fokus() === 'ue-runter' && await p.$eval(k('ue-schieben'), (e) => e.offsetWidth > 100), 'Nach unten verschiebt, Fokus bleibt, Knöpfe sichtbar');
  await taste('ue-hoch');
  ok((await folge()).join() === start.join(), 'Nach oben stellt die Reihenfolge wieder her');
  await p.keyboard.press('Escape');
  const ss = await p.evaluate(() => { const a = [..."abcd"].map((n) => ({ n, ss: n === "b" || n === "c" ? "s" : undefined })), f = () => a.map((x) => x.n).join(""), r = [];
    for (const [n, d] of [["a", 1], ["a", -1], ["b", 1], ["b", 1], ["c", -1]]) { window.__kb.uebungSchieben(a, a.findIndex((x) => x.n === n), d); r.push(f()); } return r.join(" "); });
  ok(ss === "bcad abcd acbd adcb acbd", 'Supersatz wandert als Block (' + ss + ')');

  await p.fill(k('kg-0-0'), '60'); await p.focus(k('wdh-0-0')); await p.keyboard.type('8'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter');
  ok(await fokus() === 'ok-0-0' && await p.getAttribute(k('ok-0-0'), 'aria-pressed') === 'true', 'Nach dem Abhaken per Tastatur bleibt der Fokus auf dem Haken');
  ok(await p.getAttribute(k('rir-0-0-2'), 'aria-label') === '2 Wiederholungen übrig', 'Die Reserve-Knöpfe sagen, was die Zahl bedeutet');
  await p.evaluate(() => { window.__kb.S.timer.ende = Date.now(); });
  await p.waitForFunction(() => /Pause vorbei/.test(document.getElementById('ansage').textContent)); ok(true, 'Pausenende wird angesagt');

  // Antippen: kein Eingabefeld bekommt von selbst den Fokus (sonst ginge die Handy-Tastatur auf)
  await p.tap(k('kg-0-1')); await p.tap(k('ok-0-2'));
  ok(!/^(kg|wdh)-/.test(await fokus()), 'Beim Antippen springt der Fokus in kein Eingabefeld');

  // Größere Schrift im Browser wirkt
  const gr = () => p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.uebung h3')).fontSize));
  const vorher = await gr(); await p.evaluate(() => { document.documentElement.style.fontSize = '24px'; });
  await p.waitForFunction((v) => parseFloat(getComputedStyle(document.querySelector('.uebung h3')).fontSize) > v * 1.4, vorher, { timeout: 3000 }).catch(() => {}); // feste 100 ms reichten unter Last nicht immer
  ok(await gr() > vorher * 1.4, 'Schrift wächst mit der Schriftgröße des Browsers (' + vorher + ' → ' + await gr() + ' px)');

  // Sehr schmal (stark vergrößerte Anzeige)
  const q = await seite(260, 560); await q.click(k('vorlage-start-start-push'));
  await q.fill(k('kg-0-0'), '60'); await q.fill(k('wdh-0-0'), '8'); await q.evaluate(() => { document.activeElement.blur(); document.querySelector('[data-k="ok-0-0"]').click(); });
  const ueber = await q.evaluate(() => { const r = [...document.querySelectorAll('.timer > button, .timer > .dehn')].map((e) => e.getBoundingClientRect());
    return r.some((a, i) => r.some((c, j) => j > i && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1)); });
  ok(!ueber, 'Pausenleiste überlappt bei 260 px nicht');
  const flach = await seite(640, 360); await flach.click(k('vorlage-start-start-push'));
  ok(await flach.evaluate(() => getComputedStyle(document.querySelector('.training-kopf')).position === 'static'), 'Bei sehr niedriger Höhe scrollt der Trainingskopf mit');

  ok(!fehler.length, 'Keine Fehler in der Seite ' + fehler.slice(0, 3).join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Bedienbar: alles ok'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
