// Zurück wie bei Apple (ab 3.243): die Seite folgt dem Finger, die vorige liegt darunter. Geprüft mit nachgestellten Fingerbewegungen.
// Aufruf: node tests/wischen_test.js (nach python3 bauen.py). Safari-Engine: node tests/wischen_test.js webkit (vorher tests/iphone/einrichten.sh)
const playwright = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website'), ENGINE = process.argv[2] === 'webkit' ? 'webkit' : 'chromium', BILDER = process.env.BILDER || '';
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/', b = await playwright[ENGINE].launch(), fehler = [];
  const geraet = async ({ app = true, ruhig = false } = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'de-DE', serviceWorkers: 'block' });
    await ctx.addInitScript((app) => { window.__kb_test = true; localStorage.setItem('kb-vorlagen-auf', 'true'); if (app) Object.defineProperty(navigator, 'standalone', { get: () => true }); }, app);
    await ctx.route(/\/firebase\//, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL_); await p.waitForFunction(() => window.__kb && window.__kb.zeige); await p.waitForSelector(k('tab-profil'));
    if (!ruhig) await p.evaluate(() => document.documentElement.classList.add('bewegt')); // im Test sonst aus
    return p;
  };
  // Finger: touchstart/-move/-end an der Stelle darunter
  const finger = (p, typ, x, y) => p.evaluate(([typ, x, y]) => { const e = new Event(typ, { bubbles: true, cancelable: true }), t = [{ clientX: x, clientY: y }];
    Object.defineProperty(e, 'touches', { value: typ === 'touchend' || typ === 'touchcancel' ? [] : t }); Object.defineProperty(e, 'changedTouches', { value: t });
    (document.querySelector('#app main') || document.body).dispatchEvent(e); return e.defaultPrevented; }, [typ, x, y]);
  const ziehen = async (p, bis, { y = 400, schritte = 6, pause = 30, los = true } = {}) => {
    await finger(p, 'touchstart', 8, y); for (let i = 1; i <= schritte; i++) { await p.waitForTimeout(pause); await finger(p, 'touchmove', 8 + (bis - 8) * i / schritte, y + i); }
    if (los) await finger(p, 'touchend', bis, y + schritte);
  };
  const stand = (p) => p.evaluate(() => { const S = window.__kb.S, m = document.querySelector('#app main'), u = document.querySelector('.wisch-unter'), r = m.getBoundingClientRect();
    return { ansicht: S.ansicht + (S.para.teil ? ':' + S.para.teil : '') + (S.para.id ? ':' + S.para.id : ''), stapel: S.stapel.length, y: Math.round(scrollY), x: Math.round(r.left), unter: !!u, unterText: u ? u.textContent.slice(0, 4000) : '', klasse: m.className, mains: document.querySelectorAll('#app main').length, ebenen: document.querySelectorAll('.wisch-unter').length }; });
  const ruhe = (p) => p.waitForTimeout(650);

  const p = await geraet();
  await p.click(k('tab-uebungen')); await p.evaluate(() => scrollTo(0, 500)); await p.waitForTimeout(350);
  const liste = await stand(p);
  const oeffnen = async () => { await p.evaluate(() => window.__kb.zeige('uebung', { id: 'kniebeugen' })); await p.waitForTimeout(350); };
  await oeffnen();
  let s = await stand(p); ok(s.ansicht === 'uebung:kniebeugen' && s.stapel === 1, 'Übung geöffnet ' + s.ansicht);

  // Halb gezogen: Seite folgt dem Finger, darunter die Liste an ihrer Stelle
  await ziehen(p, 208, { los: false, pause: 60 }); s = await stand(p);
  ok(s.x === 200 && s.unter && /Bankdrücken|Kniebeuge/.test(s.unterText) && s.ansicht === 'uebung:kniebeugen', 'Seite folgt dem Finger, Liste liegt darunter ' + JSON.stringify([s.x, s.unter]));
  ok(Math.abs(await p.evaluate(() => document.querySelector('.wisch-bild').scrollTop) - 500) <= 2, 'Darunter dieselbe Scrollstelle wie vorher');
  if (BILDER) await p.screenshot({ path: path.join(BILDER, 'wischen-halb-' + ENGINE + '.png') });
  // Zurückgeschoben: bleibt auf der Seite
  await finger(p, 'touchmove', 60, 406); await p.waitForTimeout(150); await finger(p, 'touchend', 60, 406); await ruhe(p); s = await stand(p);
  ok(s.ansicht === 'uebung:kniebeugen' && s.x === 0 && !s.unter && !/wischend/.test(s.klasse) && s.stapel === 1, 'Kurz und zurückgeschoben: bleibt, nichts hängt ' + JSON.stringify(s.ansicht));
  // Langsam über die Hälfte: zurück, genau ein Schritt
  await ziehen(p, 260, { pause: 150 }); await ruhe(p); s = await stand(p);
  ok(s.ansicht === liste.ansicht && s.stapel === 0 && !s.unter && s.x === 0 && s.mains === 1, 'Über die Hälfte: zurück zur Liste ' + JSON.stringify([s.ansicht, s.stapel, s.unter]));
  ok(Math.abs(s.y - liste.y) <= 2, 'Scrollstelle wie vorher ' + s.y + ' / ' + liste.y);
  ok(/r-wisch/.test(s.klasse) || !/r-zurueck/.test(s.klasse), 'Kein zweites Einblenden danach');
  // Schneller kurzer Wisch reicht
  await oeffnen(); await ziehen(p, 130, { schritte: 3, pause: 8 }); await ruhe(p); s = await stand(p);
  ok(s.ansicht === liste.ansicht && !s.unter, 'Schneller kurzer Wisch geht zurück ' + s.ansicht);
  // Senkrecht vom Rand: scrollt normal, nichts wird abgefangen
  await oeffnen(); await finger(p, 'touchstart', 8, 400); const abgefangen = await finger(p, 'touchmove', 14, 340); await finger(p, 'touchend', 14, 340); s = await stand(p);
  ok(!abgefangen && !s.unter && s.ansicht === 'uebung:kniebeugen', 'Senkrecht am Rand bleibt Scrollen');
  // Abgebrochen (Anruf, Systemgeste)
  await ziehen(p, 250, { los: false }); await finger(p, 'touchcancel', 250, 406); await ruhe(p); s = await stand(p);
  ok(s.ansicht === 'uebung:kniebeugen' && !s.unter && s.x === 0, 'Abgebrochene Geste lässt alles stehen');
  // Zurück-Knopf: derselbe Übergang
  await p.click(k('zurueck')); await p.waitForTimeout(100); s = await stand(p);
  ok(s.unter && s.x > 0 && s.ansicht === 'uebung:kniebeugen', 'Knopf: Seite gleitet hinaus ' + s.x);
  await ruhe(p); s = await stand(p); ok(s.ansicht === liste.ansicht && !s.unter && s.stapel === 0, 'Knopf: danach in der Liste');

  // Laufendes Training: Eingaben bleiben
  await p.click(k('tab-training')); await p.evaluate(() => { scrollTo(0, 0); window.__kb.zeige('training'); });
  await p.evaluate(() => window.__kb.zeige('vorlagen')); await p.click(k('vorlage-start-start-push')); await p.waitForSelector(k('kg-0-0'));
  await p.fill(k('kg-0-0'), '62,5'); await p.fill(k('wdh-0-0'), '7'); await p.evaluate(() => document.activeElement.blur());
  await p.evaluate(() => window.__kb.zeige('uebung', { id: 'bankdruecken' })); await p.waitForTimeout(300);
  await ziehen(p, 120, { los: false, pause: 40 });
  ok(await p.evaluate(() => [...document.querySelectorAll('.wisch-bild input')].some((i) => i.value === '62,5')), 'Darunter stehen die getippten Werte');
  if (BILDER) await p.screenshot({ path: path.join(BILDER, 'wischen-training-' + ENGINE + '.png') });
  await finger(p, 'touchmove', 300, 406); await p.waitForTimeout(150); await finger(p, 'touchend', 300, 406); await ruhe(p); s = await stand(p);
  ok(s.ansicht === 'training' && (await p.inputValue(k('kg-0-0'))) === '62,5' && (await p.inputValue(k('wdh-0-0'))) === '7', 'Zurück ins Training, Eingaben da');
  // Einstellungen: aus dem Bereich in die Übersicht, nicht weiter
  // ab 3.272: Wischen im Training verkleinert nur, beendet nie
  await ziehen(p, 320); await ruhe(p); ok(await p.evaluate(() => window.__kb.S.trKlein === true && !!window.__kb.S.aktiv) && !!(await p.$(k('zum-training'))), 'Im Training verkleinert der Wisch vom Rand, das Training läuft weiter');
  await p.click(k('tab-profil')); await p.evaluate(() => window.__kb.zeige('mehr')); await p.click(k('einst-daten')); await p.waitForTimeout(200);
  await ziehen(p, 320); await ruhe(p); s = await stand(p); ok(s.ansicht === 'mehr', 'Einstellungen: ein Schritt zurück ' + s.ansicht);
  // Reiter: kein Zurück, keine Ebene
  await p.click(k('tab-uebungen')); await ziehen(p, 320); await ruhe(p); s = await stand(p); ok(s.ansicht === 'uebungen' && !s.ebenen, 'Auf einem Reiter passiert nichts');

  // „Bewegung reduzieren“: wischt zurück, ohne Bewegung
  const r = await geraet({ ruhig: true });
  await r.evaluate(() => window.__kb.zeige('uebung', { id: 'kniebeugen' })); await ziehen(r, 300, { los: false }); s = await stand(r);
  ok(!s.unter && s.x === 0, 'Bewegung reduzieren: nichts bewegt sich'); await finger(r, 'touchend', 300, 406); await r.waitForTimeout(100); s = await stand(r);
  ok(s.ansicht === 'training', 'Bewegung reduzieren: Wisch geht trotzdem zurück ' + s.ansicht);

  // Im Browser (Safari) wischt iOS selbst: die App bewegt beim Wischen nichts
  const q = await geraet({ app: false });
  await q.evaluate(() => window.__kb.zeige('uebung', { id: 'kniebeugen' })); await ziehen(q, 320); await ruhe(q); s = await stand(q);
  ok(s.ansicht === 'uebung:kniebeugen' && !s.ebenen && s.x === 0, 'Browser: keine eigene Wischgeste');
  await q.evaluate(() => history.back()); await q.waitForTimeout(300); s = await stand(q); ok(s.ansicht === 'training' && !s.ebenen, 'Browser: Zurück von iOS wie bisher ' + s.ansicht);
  await q.evaluate(() => window.__kb.zeige('uebung', { id: 'kniebeugen' })); await q.click(k('zurueck')); await ruhe(q); s = await stand(q);
  ok(s.ansicht === 'training' && s.stapel === 0 && !s.ebenen, 'Browser: Knopf mit Übergang, ein Schritt ' + s.ansicht);
  await q.waitForTimeout(200); ok((await stand(q)).ansicht === 'training', 'Browser: kein zweiter Sprung');

  ok(!fehler.length, 'Ohne Fehler ' + fehler.join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' FEHLER' : 'ALLES GRÜN (' + ENGINE + ')'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
