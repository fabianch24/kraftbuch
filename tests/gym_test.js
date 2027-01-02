// Kraftbuch: Training aus Vorlage, Sätze mit Vorschlag, Pause, Rekord, Steigerungsempfehlung, Verlauf, Übung mit Kurve,
// eigene Übung, Abgleich-Logik. Layout auf 360, 390 und 1280 px in hell und dunkel. Aufruf: node tests/gym_test.js (nach python3 bauen.py)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website'), PORT = 8790;
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
// Studien als feste Testdaten (die echten entstehen erst im Ablauf)
const heute = new Date().toISOString().slice(0, 10);
const studie = (pmid, thema, kern, kurz) => ({ pmid, doi: '10.1/' + pmid, titel: 'Original title ' + pmid, autoren: 'Schoenfeld BJ, Ogborn D, Krieger JW', jahr: 2017, journal: 'J Sports Sci', art: 'Metaanalyse', thema, kern, kurz,
  ergebnis: 'Untersucht wurden 15 Studien. Mehr Sätze brachten im Schnitt mehr Zuwachs, mit einer sehr langen Erklärung, die auch auf schmalen Bildschirmen umbrechen muss.', praxis: 'Steigere deine Sätze pro Woche langsam.', grenzen: 'Vor allem junge Männer.', studien: 15, teilnehmer: 1200, aufgenommen: kern ? '2026-11-26' : heute });
const STUDIEN = { stand: heute, themen: [['volumen', 'Trainingsvolumen'], ['pausen', 'Satzpausen'], ['supplemente', 'Nahrungsergänzung']], eintraege: [
  studie('27433992', 'volumen', true, 'Mehr Sätze pro Woche bringen im Schnitt mehr Muskelwachstum.'), studie('39205815', 'pausen', true, 'Längere Satzpausen bringen etwas mehr Muskelwachstum.'),
  studie('99999999', 'supplemente', false, 'Kreatin steigert die Kraft im Oberkörper etwas.')] };
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = (p) => p.evaluate(() => {
  const B = innerWidth, f = [];
  if (document.documentElement.scrollWidth > B + 1) f.push('Seite breiter als der Bildschirm (' + document.documentElement.scrollWidth + ')');
  for (const el of document.querySelectorAll('button, input, h1, h2, h3, .karte, .kachel, .satz, .timer, .hinweis, .tabs')) {
    if (el.closest('.chips')) continue; // Muskelgruppen scrollen absichtlich seitlich
    const r = el.getBoundingClientRect();
    if (r.width && (r.left < -1 || r.right > B + 1)) f.push((el.dataset.k || el.className || el.tagName) + ' ragt seitlich heraus');
    if (r.width && el.scrollWidth > el.clientWidth + 2 && /^(H1|H2|H3)$/.test(el.tagName)) f.push(el.tagName + ' abgeschnitten: ' + el.textContent.slice(0, 30));
  }
  return f.slice(0, 6);
});
async function neueSeite(b, breite, schema) {
  const ctx = await b.newContext({ viewport: { width: breite, height: breite > 800 ? 900 : 844 }, deviceScaleFactor: 1, colorScheme: schema, isMobile: breite < 800, hasTouch: breite < 800 });
  await ctx.addInitScript(() => { window.__kb_test = true; });
  await ctx.addInitScript(require('./wolke.js'));
  await ctx.route('**/studien.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(STUDIEN) }));
  const p = await ctx.newPage(), fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 4).join(' '))); p.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  await p.goto('http://localhost:' + PORT + '/'); await p.waitForSelector(k('start-leer'));
  await p.evaluate(() => { const E = window.__kb.S.db.einst; E.kiOk = E.regelnOk = 1; E.kiFoto = 2; }); // ab 3.147: Zustimmungen prüft tests/schutz_test.js
  ok(await p.locator('article.vorlage').count() === 0 && !(await p.$(k('vorlagen-auf'))) && !(await p.$(k('mobility-auf'))) && !(await p.$(k('essen-heute'))), 'Erstes Öffnen: Vorlagen, Essen und Mobility kommen erst nach dem ersten Training (ab 3.277)');
  await p.evaluate(() => { window.__kb.S.dialog = { art: 'karte', was: 'mobility' }; window.__kb.render(); });
  await p.waitForFunction(() => !/Unbekannte/.test((document.querySelector('[data-k="mob-ham"]') || {}).textContent || 'x'));
  ok(!!(await p.$(k('mobility'))), 'Mobility-Bereich auf der Trainingsseite');
  await p.click(k('mob-ham-start')); await p.waitForSelector(k('ok-0-0'));
  ok(await p.locator('.uebung').count() === 5 && /Sek/.test(await p.textContent('.satz.kopfzeile')) && /30–60 Sekunden/.test(await p.textContent(k('ziel-0'))), 'Mobility startet mit Zeitbereich in Sekunden');
  await p.evaluate(() => { window.__kb.S.aktiv = null; localStorage.removeItem('kb-aktiv'); window.__kb.zeige('training'); });
  await p.click(k('tab-uebungen')); await p.fill(k('suche'), 'bench press');
  ok(await p.locator('[data-k="uebung-bankdruecken"]').count() === 1, 'Suche findet mit englischem Begriff (bench press) Bankdrücken');
  await p.evaluate(() => { window.__kb.S.db.einst.sprache = 'en'; window.__kb.render(); });
  ok(/Bench Press/i.test(await p.textContent('[data-k="uebung-bankdruecken"]')), 'Englische Oberfläche: Übungsnamen auf Englisch');
  await p.evaluate(() => { window.__kb.S.db.einst.sprache = 'de'; window.__kb.S.para = {}; window.__kb.S.mobAuf = false; window.__kb.zeige('training'); });
  return { ctx, p, fehler };
}
const oeffne = async (p, xi) => { const a = await p.$(k('auf-' + xi)); if (a) await a.click(); }; // ab 3.275: nur die aktuelle Übung ist offen
async function satz(p, xi, si, kg, wdh) { await oeffne(p, xi); if (kg != null) await p.fill(k('kg-' + xi + '-' + si), kg); if (wdh != null) await p.fill(k('wdh-' + xi + '-' + si), wdh); await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.click(k('ok-' + xi + '-' + si)); }
// Erst das Feld verlassen, dann tippen: Mit Feld im Fokus steht unten auch die Tastatur-Leiste. Playwright traf den Haken dann manchmal nur durch den
// schmalen Spalt zwischen ihr und der Pausenleiste, beim Verlassen rutschte die Pausenleiste darüber („Hilfe: viel zu schwer“, 320 px, etwa jedes 20. Mal rot).
const vs = async (p, id) => { if (!(await p.$(k('vorlage-start-' + id)))) await p.evaluate(() => window.__kb.zeige('vorlagen')); await p.click(k('vorlage-start-' + id)); }; // ab 3.277: beim ersten Öffnen stehen keine Vorlagen auf der Startseite
const hinweis = async (p) => { if (await p.$(k('hinweis-zeile')) && !(await p.$('.dialog'))) await p.click(k('hinweis-zeile')); }; // ab 3.276: Hinweise sind eine Zeile unter „Mehr“
const tipp0 = async (p) => { if (await p.$(k('empfehlung-0'))) return; const b = await p.$(k('empfehlung-auf-0')); if (b) await b.click(); }; // ab 3.285: der Tipp hat seinen Knopf an der Übung
const menue = async (p, zeile) => { const z = await p.$(k('menue-' + zeile)); if (z && (await z.getAttribute('aria-expanded')) !== 'true') await z.click(); }; // ab 3.285: Einstellungen im Übungsmenü klappen einzeln auf
async function beenden(p) { await p.click(k('beenden')); await p.click(k('beenden-ja')); await p.waitForSelector(k('fertig-zu')); }
// Die eigenen Dateien je Thema laufen neben dem Ablauf unten her, immer zwei gleichzeitig (jede mit eigenem Server und Browser).
// Ausgegeben wird von ihnen nur eine Zeile, bei Rot alles. Neue Testdatei: hier eintragen, dann läuft sie auch vor jedem Veröffentlichen.
const NEBENTESTS = [
  ['design_test', [], 'Designs zur Auswahl'], // ab 3.261
  ['vollbild_test', [], 'Uhr über den ganzen Bildschirm'], // ab 3.260
  ['wischen_test', [], 'Zurückwischen'], // ab 3.243
  ['empfang_test', [], 'ohne und mit totem Netz im Gym'], // ab 3.228
  ['ankommen_test', [], 'Ankommen über einen Link'], // ab 3.225
  ['eigennamen_test', [], 'eigene Namen auf Englisch'], // ab 3.223
  ['rueckgaengig_test', [], 'Gelöschtes zurückholen'], // ab 3.220
  ['halten_test', [], 'Lange drücken'], // ab 3.260
  ['eintragen_test', [], 'Sätze eintragen ohne Wischen'], // ab 3.209
  ['sonderfaelle_test', [], 'Supersatz, Dropsatz, Stoppuhr, Tauschen'], // ab 3.217
  ['loeschen_test', [], 'Alle Sätze einer Übung löschen'], // ab 3.245
  ['zusammenlegen_test', [], 'Übungen zusammenlegen'], // ab 3.186, so läuft es auch vor jedem Veröffentlichen
  ['bedienbar_test', [], 'Tastatur, Vorlesen, große Schrift'], // ab 3.193
  ['sicherung_test', [], 'Sicherung als Datei'], // ab 3.199
  ['koerper_test', [], 'Essen, Laufen, Körperwerte'], // ab 3.190
  ['steigerung_test', [], 'Steigerung über Monate'], // ab 3.195
  ['auswertung_test', [], 'Verlauf und Auswertung'], 
  ['plan_test', [], 'Mein Plan im Alltag'], // ab 3.197
  ['breit_test', [], 'Großer Bildschirm'], // ab 3.206
  ['suche_test', [], 'Übungssuche'], // ab 3.198
  ['robust_test', [], 'Störungen und „Problem melden“'], // ab 3.208
  ['abgleich_test', ['12'], 'Abgleich zwischen drei Geräten'], // ab 3.191
  ['konto_test', [], 'Zweites Konto auf demselben Gerät'], // ab 3.247
  ['gesund_test', [], 'Zustimmung für Gesundheitswerte'], // ab 3.256
  ['abstand_test', [], 'Abstände in festen Stufen'], // ab 3.284
  ['uebersicht_test', [], 'Blätter, Varianten, Kurve, Rahmen'], // ab 3.283
];
const ergebnisse = [], laeuft = new Set();
process.on('exit', () => laeuft.forEach((k) => k.kill()));
function nebentest([name, werte]) {
  return new Promise((fertig) => { const start = Date.now(), teile = [];
    const kind = require('child_process').spawn(process.execPath, [path.join(__dirname, name + '.js'), ...werte]); laeuft.add(kind);
    kind.stdout.on('data', (d) => teile.push(d)); kind.stderr.on('data', (d) => teile.push(d));
    kind.on('close', (status) => { laeuft.delete(kind); fertig({ status, sek: Math.round((Date.now() - start) / 1000), text: Buffer.concat(teile).toString() }); });
  });
}
async function alleNebentests() { let n = 0; await Promise.all([0, 1].map(async () => { while (n < NEBENTESTS.length) { const i = n++; ergebnisse[i] = await nebentest(NEBENTESTS[i]); } })); }
(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const nebenher = alleNebentests();
  const b = await chromium.launch();
  // Ablauf auf dem Handy (390 px, hell)
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await p.evaluate(() => window.__kb.zeige('vorlagen'));
    ok(await p.locator('article.vorlage:not([data-k^="mob-"])').count() === 3, 'Drei Vorlagen zum Start (Push, Pull, Beine)');
    await p.evaluate(() => window.__kb.zeige('training'));
    await vs(p, 'start-push'); await p.waitForSelector(k('ok-0-0'));
    ok(await p.evaluate(() => { const K = window.__kb; return K.naechstesGewicht(100, 'lh', 1) === 102.5 && K.naechstesGewicht(22.5, 'kh', 1) === 25 && K.standardBereich('kniebeugen').ziel === 6 && K.scheibenFuer(140).seite.every((s) => s !== 25) && K.bilder['sz-schraeg-skull'] === 2 && K.standardBereich('sz-schraeg-skull').ziel === 10; }), 'Machbare Gewichte (2,5-kg-Kurzhanteln, keine 25-kg-Scheiben) und Wiederholungsbereich');
    { const erst = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].u), g = await p.locator(k('ue-0') + ' .ue-kopf').boundingBox();
      ok(!(await p.$(k('griff-training-0'))), 'Kein Griff mehr an der Übung (ab 3.111)');
      await p.mouse.move(g.x + 30, g.y + g.height / 2); await p.mouse.down(); await p.waitForSelector(k('sortier'), { timeout: 3000 });
      ok(await p.locator('.sortier-zeile').count() === await p.evaluate(() => window.__kb.S.aktiv.uebungen.length), 'Langdruck zeigt alle Übungen als kompakte Liste (ab 3.111)');
      const z = await p.locator(k('sortier-2')).boundingBox(); await p.mouse.move(g.x + 30, z.y + z.height / 2 + 20, { steps: 12 }); await p.mouse.up();
      ok(!(await p.$(k('sortier'))), 'Loslassen klappt die Liste wieder zu');
      const neu = await p.evaluate(() => window.__kb.S.aktiv.uebungen.map((x) => x.u));
      ok(neu[0] !== erst && neu.includes(erst), 'Übung per Langdruck und Ziehen an eine andere Stelle verschoben');
      await p.evaluate((e) => { const a = window.__kb.S.aktiv.uebungen, i = a.findIndex((x) => x.u === e); a.unshift(a.splice(i, 1)[0]); window.__kb.render(); }, erst); }
    await p.click(k('ue-menue-0')); await menue(p, 'ss'); await p.click(k('ue-supersatz'));
    ok(await p.evaluate(() => { const a = window.__kb.S.aktiv.uebungen; return !!a[0].ss && a[0].ss === a[1].ss; }) && !!(await p.$(k('ss-0'))), 'Zwei Übungen als Supersatz verbunden');
    await p.fill(k('kg-0-0'), '60'); await p.fill(k('wdh-0-0'), '8'); await p.click(k('ok-0-0'));
    ok(!(await p.$(k('timer'))), 'Im Supersatz keine Pause nach der ersten Übung');
    await p.click(k('ok-0-0')); await p.fill(k('kg-0-0'), ''); await p.fill(k('wdh-0-0'), '');
    await p.click(k('lb-' + (await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].u)))); await p.fill(k('kg-0-0'), '45');
    ok(await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze[0].kg) === '20.41' && await p.inputValue(k('kg-0-0')) === '45', 'Pfund-Eingabe: 45 lb werden als 20,41 kg gespeichert (3.111)');
    await p.click(k('lb-' + (await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].u)))); await p.fill(k('kg-0-0'), '');
    await p.click(k('ue-menue-0')); await menue(p, 'ss'); await p.click(k('ue-supersatz-weg'));
    ok(await p.evaluate(() => !window.__kb.S.aktiv.uebungen[0].ss && !window.__kb.S.aktiv.uebungen[1].ss), 'Supersatz gelöst');
    ok(await p.locator('.uebung').count() === 5 && await p.locator('[data-k^="satz-0-"]').count() === 3, 'Push startet mit 5 Übungen zu je 3 Sätzen');
    await satz(p, 0, 0, '60', '8');
    ok(await p.isVisible(k('reserve-0-0')), 'Nach dem Haken fragt das Kraftbuch nach der Reserve');
    ok(!(await p.$(k('timer-naechst'))), 'Pausenleiste ohne „Als Nächstes“, solange es bei derselben Übung weitergeht (ab 3.272)');
    ok(!(await p.$('.tabs')) && !(await p.$('.ki-punkt')), 'Training offen: keine untere Leiste, kein schwebender KI-Knopf (ab 3.272)');
    { await p.click(k('tr-klein')); await p.waitForSelector(k('zum-training'));
      ok(!!(await p.$(k('tab-training'))) && !!(await p.$(k('weiter-training'))) && /Pause \d+:\d\d/.test(await p.textContent(k('zum-training'))), 'Verkleinert: untere Leiste da, Mini-Leiste mit Pausenzeit und „Weiter trainieren“');
      await p.click(k('tab-uebungen')); await p.click(k('tab-training')); ok(!!(await p.$(k('weiter-training'))), 'Reiter Training bleibt verkleinert');
      await p.click(k('zum-training')); await p.waitForSelector(k('ok-0-0')); ok(await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze[0].ok), 'Mini-Leiste holt das Training zurück, Sätze unverändert'); }
    ok(await p.evaluate(() => !!document.querySelector('.unten .timer [data-k="reserve-0-0"]') && document.querySelectorAll('.timer [data-k^="rir-0-0-"]').length === 5), 'Reserve-Frage steht mit fünf Tasten in der Pausenleiste (ab 3.274)');
    await p.click(k('rir-0-0-2'));
    ok(!(await p.$(k('reserve-0-0'))) && await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze[0].rir === 2), 'Reserve 2 gespeichert, Frage verschwindet');
    ok(!(await p.$(k('hinweis'))) && /^Reserve 2: passt so$/.test(await p.textContent(k('reserve-folge'))), 'Reserve 2 ändert nichts: „passt so“ in der Pausenleiste');
    { const drei = await p.evaluate(() => { const K = window.__kb, A = K.S.aktiv, alt = JSON.stringify(A), timer = JSON.stringify(K.S.timer); delete A.uebungen[0].saetze[0].rir; K.S.rirFrage = { xi: 0, si: 0 }; K.render(); document.querySelector('[data-k="rir-0-0-3"]').click();
        const r = { folge: (document.querySelector('[data-k="reserve-folge"]') || {}).textContent, platz: document.querySelector('[data-k="kg-0-1"]').placeholder, marke: (document.querySelector('[data-k="rir-marke-0-0"]') || {}).textContent, blink: document.querySelector('[data-k="kg-0-1"]').classList.contains('blink') };
        K.S.aktiv = JSON.parse(alt); K.S.timer = JSON.parse(timer); K.S.rirFolge = null; K.render(); return r; });
      ok(/^Reserve 3: nächster Satz /.test(drei.folge) && drei.marke === 'R3' && drei.blink, 'Reserve 3: nächster Vorschlag ändert sich, Folge als Satz, „R3“ am Satz, Feld blinkt ' + JSON.stringify(drei)); }
    ok(!!(await p.$(k('timer'))) && /2:(2\d|30)/.test(await p.textContent(k('timer-zeit'))), 'Nach dem Haken läuft die Pause der Vorlage (2:30)');
    ok(await p.getAttribute(k('kg-0-1'), 'placeholder') === '60' && await p.getAttribute(k('wdh-0-1'), 'placeholder') === '8', 'Nächster Satz schlägt 60 × 8 vor');
    { await p.click(k('ue-menue-0'));
      ok(await p.$$eval(k('ue-schieben'), (e) => e.length === 1 && e[0].offsetWidth <= 1) && !!(await p.$(k('ue-tipp'))) && (await layout(p)).length === 0, 'Im Übungsmenü keine sichtbaren Nach-oben/unten-Punkte, nur ein Tipp (ab 3.111, 3.194 nur für Tastatur/Vorlesen)');
      await p.evaluate(() => { window.__kb.S.dialog = null; window.__kb.render(); }); }
    ok(await p.getAttribute(k('kg-0-2'), 'placeholder') === '60', 'Auch der übernächste Satz schlägt 60 kg vor');
    await satz(p, 0, 1); await satz(p, 0, 2);
    ok(await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.filter((s) => s.ok).length) === 3 && !!(await p.$(k('auf-0'))) && !!(await p.$(k('ok-1-0'))), 'Leerer Haken übernimmt den Vorschlag, die fertige Übung klappt ein und die nächste auf');
    await p.click(k('timer-plus')); await p.click(k('timer-weg'));
    ok(!(await p.$(k('timer'))), 'Pause lässt sich verlängern und überspringen');
    ok((await layout(p)).length === 0, '390 px hell: Training passt in die Breite ' + JSON.stringify(await layout(p)));
    // Mit wem trainiert (3.11)
    await p.click(k('beenden')); await p.click(k('mit')); ok(!!(await p.$(k('mit-anmelden'))), 'Ohne Anmeldung: Hinweis, dass man Freunde nach der Anmeldung auswählt');
    await p.fill(k('mit-name'), 'Tim'); await p.press(k('mit-name'), 'Enter');
    await p.fill(k('mit-name'), ' tim '); await p.click(k('mit-dazu'));
    ok(await p.evaluate(() => JSON.stringify(window.__kb.S.aktiv.mit)) === '[{"n":"Tim"}]' && (await layout(p)).length === 0, 'Trainingspartner eingetragen, doppelt wird ignoriert');
    await p.click(k('mit-zu')); ok(/Tim/.test(await p.textContent(k('mit'))), 'Abschluss-Blatt zeigt den Partner Tim');
    await p.click(k('beenden-nein'));
    await beenden(p);
    ok(/Mit Tim/.test(await p.textContent(k('dialog-fertig'))), 'Zusammenfassung zeigt den Trainingspartner');
    ok(!(await p.$(k('neue-erfolge'))) && (await layout(p)).length === 0, 'Keine Erfolge im Fertig-Dialog (ab 3.108, Fabian will keine)');
    await p.click(k('dialog-fertig') + ' ' + k('mit')); await p.fill(k('mit-name'), 'Lena'); await p.click(k('mit-dazu')); await p.click(k('mit-zu'));
    ok(!!(await p.$(k('dialog-fertig'))) && /Tim und Lena/.test(await p.textContent(k('dialog-fertig'))), 'Partner in der Zusammenfassung ergänzt, Zusammenfassung bleibt offen');
    ok(/1\.440/.test(await p.textContent(k('dialog-fertig'))), 'Zusammenfassung: 1.440 kg bewegt');
    await p.click(k('fertig-zu'));
    // ab 3.111: automatische Aufwärmsätze vor großen Grundübungen, Einstellung je Übung in der Vorlage, Übernahme aus dem Training
    await vs(p, 'start-push'); await p.waitForSelector(k('ue-0')); await tipp0(p); await p.waitForSelector(k('empfehlung-0'));
    const aw = await p.evaluate(() => window.__kb.S.aktiv.uebungen.map((x) => ({ u: x.u, w: x.saetze.filter((s) => s.art === 'w').length, a: x.saetze.filter((s) => s.art !== 'w').length, aw0: x.aw0 || 0, kg: x.saetze.filter((s) => s.art === 'w').map((s) => s.kg) })));
    ok(aw[0].w === 2 && aw[0].a === 3 && aw[0].aw0 === 2 && aw[0].kg[0] < aw[0].kg[1] && aw[0].kg[1] < 62.5, 'Automatik: große Grundübung (Bankdrücken) startet mit 2 Aufwärmsätzen vor 3 Arbeitssätzen ' + JSON.stringify(aw[0]));
    ok(aw.slice(1).every((x) => x.w === 0 || ['schraegbank', 'schulterdruecken', 'kh-schulter'].includes(x.u)), 'Automatik: Isolationsübungen bekommen keine Aufwärmsätze ' + JSON.stringify(aw.map((x) => x.u + ':' + x.w)));
    ok(await p.evaluate(() => !window.__kb.planAenderungen(window.__kb.S.aktiv).liste.some((a) => a.typ === 'aufwaerm')), 'Automatische Aufwärmsätze allein ändern die Vorlage nicht');
    const awTr = await p.evaluate(() => { const A = window.__kb.S.aktiv, x = A.uebungen[0]; x.saetze = x.saetze.filter((s) => s.art !== 'w'); const l1 = window.__kb.planAenderungen(A).liste.find((a) => a.typ === 'aufwaerm');
      x.saetze.unshift({ kg: 40, wdh: 5, art: 'w', ok: false }, { kg: 50, wdh: 3, art: 'w', ok: false }, { kg: 55, wdh: 2, art: 'w', ok: false }); const l2 = window.__kb.planAenderungen(A).liste.find((a) => a.typ === 'aufwaerm'); return { l1: l1 && l1.neu, l2: l2 && l2.neu }; });
    ok(awTr.l1 === 0 && awTr.l2 === 3, 'Aufwärmsätze weg oder dazu im Training werden für die Vorlage vorgeschlagen ' + JSON.stringify(awTr));
    await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.S.db.einst.aufwaermAuto = false; window.__kb.zeige('training'); });
    await p.click(k('vorlage-bearbeiten-start-push')); await p.click(k('v-auf-0')); await p.waitForSelector(k('v-aw-0'));
    ok(await p.inputValue(k('v-aw-0')) === '', 'Vorlage: Aufwärmen steht auf „Automatisch“'); await p.selectOption(k('v-aw-0'), '2');
    ok(await p.evaluate(() => window.__kb.S.db.vorlagen['start-push'].uebungen[0].aw) === 2, 'Vorlage: 2 Aufwärmsätze gespeichert');
    await p.evaluate(() => window.__kb.zeige('training'));
    await p.evaluate(() => { window.__kb.S.db.einst.aufwaermAuto = false; });
    await vs(p, 'start-push'); await p.waitForSelector(k('ue-0')); await tipp0(p); await p.waitForSelector(k('empfehlung-0'));
    ok(await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.filter((s) => s.art === 'w').length) === 2, 'Aufwärmsätze aus der Vorlage gelten auch bei ausgeschalteter Automatik');
    await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.S.db.vorlagen['start-push'].uebungen[0].aw = 0; window.__kb.S.db.einst.aufwaermAuto = true; window.__kb.zeige('training'); });
    await vs(p, 'start-push'); await p.waitForSelector(k('ue-0')); await tipp0(p); await p.waitForSelector(k('empfehlung-0'));
    ok(await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.filter((s) => s.art === 'w').length) === 0, 'Vorlage „Keine“ schlägt die Automatik');
    await p.evaluate(() => { const S = window.__kb.S; S.aktiv = null; delete S.db.vorlagen['start-push'].uebungen[0].aw; S.db.einst.aufwaermAuto = false; window.__kb.zeige('training'); });
    // zweites Training: Empfehlung und Rekord
    await vs(p, 'start-push'); await p.waitForSelector(k('ue-0')); await tipp0(p); await p.waitForSelector(k('empfehlung-0'));
    ok(/62,5 kg/.test(await p.textContent(k('empfehlung-0'))), 'Empfehlung nach allen Zielwiederholungen: 62,5 kg');
    ok(await p.getAttribute(k('kg-0-0'), 'placeholder') === '62,5' && /60 × 8/.test(await p.textContent(k('vorher-0-0'))), 'Vorschlag 62,5 kg, daneben „Vorher 60 × 8“');
    await satz(p, 0, 0, null, '8');
    ok(!!(await p.$(k('rekord-0-0'))) && /Gewicht/.test(await p.textContent(k('rekord-0-0'))), 'Rekord wird sofort gefeiert');
    ok(!!(await p.$(k('konfetti'))), 'Rekord: Konfetti fliegt (ab 3.61)'); await p.waitForFunction(() => !document.querySelector('[data-k="konfetti"]'), null, { timeout: 4000 }); ok(true, 'Konfetti verschwindet wieder');
    await p.click(k('vorher-0-1'));
    ok(await p.inputValue(k('kg-0-1')) === '60', '„Vorher“ übernimmt die Werte vom letzten Mal');
    await p.click(k('art-0-2')); await p.click(k('satzart-w'));
    ok((await p.textContent(k('art-0-2'))).trim() === 'W' && await p.evaluate(() => { const z = document.querySelector('[data-k="satz-0-2"]'); return z.offsetHeight === document.querySelector('[data-k="satz-0-1"]').offsetHeight; }), 'Aufwärmsatz steht als „Warm“ in der Zeile, ohne sie höher zu machen');
    // Pause je Satz (ab 3.158)
    await p.click(k('art-0-1')); await p.selectOption(k('satz-pause'), '180'); await p.click(k('satzart-zu'));
    ok(await p.getAttribute(k('pausemarke-0-1'), 'aria-label') === 'Pause 3:00' && !(await p.$(k('pausemarke-0-0'))), 'Eigene Pause nur an diesem Satz sichtbar');
    await satz(p, 0, 1, null, null);
    ok(await p.evaluate(() => window.__kb.S.timer.dauer) === 180000, 'Pausentimer nimmt die Pause des Satzes');
    ok(await p.evaluate(() => { const S = window.__kb.S, a = window.__kb.planAenderungen(S.aktiv).liste.find((z) => z.typ === 'satzpause'); return !!a && a.neu.pausen[1] === 180 && !a.neu.pausen[0]; }), 'Pause je Satz wird für die Vorlage vorgeschlagen');
    await p.click(k('ok-0-1')); // wieder öffnen, damit die Zahlen unten gleich bleiben
    // Übung hinzufügen, eigene Übung
    await p.click(k('uebung-dazu')); await p.fill(k('wahl-suche'), 'hammer'); await p.click(k('wahl-hammercurls')); await p.click(k('wahl-los'));
    ok(await p.locator('.uebung').count() === 6, 'Übung über die Suche hinzugefügt');
    await beenden(p); ok(await p.locator('[data-k^="rueck-"]').count() > 0 && /kg|Wiederholungen/.test(await p.textContent(k('rueckmeldung'))), 'Rückmeldung nach dem Training mit Vergleich');
    ok(!!(await p.$(k('fertig-health'))), 'Apple-Health-Knopf nach dem Training (ab 3.115, Kurzbefehl)'); await p.click(k('fertig-zu'));
    await p.click(k('tab-fortschritt'));
    ok(/^2 Trainings/.test(await p.textContent(k('dran-jetzt'))) && !!(await p.$(k('dran-raster'))), 'Fortschritt: zwei Trainings diese Woche, Punkte für zwölf Wochen');
    await p.click(k('vergleich-auf')); ok(!!(await p.$('svg.saeulen')), '„Woche im Vergleich“ zeigt die Säulen der Arbeitssätze'); await p.click(k('vergleich-zu'));
    await p.click(k('fs-muskeln'));
    const wert = (name) => p.evaluate((n) => { const z = [...document.querySelectorAll('.muskel-zeile')].find((e) => e.firstChild.textContent === n); return z ? parseFloat(z.lastChild.textContent.replace(',', '.')) : -1; }, name);
    ok(await wert('Brust') === 4 && await wert('Trizeps') === 2, 'Fortschritt: Sätze pro Muskel (Brust 4, Trizeps als Hilfsmuskel 2)');
    await p.click(k('fs-kraft'));
    ok(!!(await p.$(k('kraft-bankdruecken'))), 'Fortschritt: Kraftkurve für Bankdrücken');
    await p.click(k('fs-koerper'));
    await p.fill(k('gewicht'), '80,5'); await p.click(k('gewicht-eintragen'));
    ok(/80,5/.test(await p.textContent(k('gewicht-trend'))), 'Körpergewicht eingetragen, geglätteter Wert erscheint');
    await p.click(k('fs-verlauf'));
    ok(await p.locator('.verlauf-karte').count() === 2, 'Verlauf zeigt beide Trainings');
    ok(/mit Tim und Lena/.test(await p.textContent('main')), 'Verlauf zeigt „mit Tim und Lena“');
    await p.click('.verlauf-karte'); await p.waitForSelector(k('nochmal'));
    ok(/62,5 kg × 8/.test(await p.textContent('main')) && !/Hammercurls/.test(await p.textContent('main')), 'Training im Verlauf: nur abgehakte Sätze');
    await p.click(k('mit')); ok(await p.locator('[data-k^="mit-weg-"]').count() === 0 && await p.locator('[data-k="mit-vor-Tim"]').count() === 1, 'Neues Training: früherer Partner Tim als Vorschlag');
    await p.click(k('mit-vor-Tim')); await p.click(k('mit-zu'));
    ok(await p.evaluate(() => Object.values(window.__kb.S.db.trainings).filter((t) => (t.mit || []).some((m) => m.n === 'Tim')).length === 2), 'Partner nachträglich im Verlauf eingetragen');
    await p.click(k('tab-uebungen')); await p.click(k('uebung-bankdruecken'));
    ok(!!(await p.$('svg.kurve')) && /62,5/.test(await p.textContent('.rekorde')), 'Übung zeigt Rekorde und Kurve');
    await p.click(k('anleitung-auf'));
    ok(/Brust/.test(await p.textContent(k('muskeln'))) && /Trizeps hilft mit/.test(await p.textContent(k('muskeln'))), 'Übung zeigt Haupt- und Hilfsmuskeln');
    if (await p.evaluate(() => Object.keys(window.__kb.bilder || {}).length >= 40)) {
      ok(await p.evaluate(() => { const v = document.querySelector('[data-k="clip"] video'); return !!v && /media\/bankdruecken\.mp4$/.test(v.getAttribute('src')) && v.loop && v.muted; }), 'Bankdrücken zeigt das Video in Schleife (ab 3.27)');
      await p.click(k('tab-uebungen')); await p.click(k('uebung-hipthrust'));
      if (await p.$(k('anleitung-auf'))) await p.click(k('anleitung-auf'));
      ok(await p.evaluate(async () => { const b = [...document.querySelectorAll('[data-k="clip"] img')]; await Promise.all(b.map((i) => i.decode().catch(() => {}))); return b.length >= 1 && b.every((i) => i.naturalWidth >= 300); }), 'Übung zeigt Fotos (Hip Thrust)');
      await p.click(k('tab-uebungen')); await p.click(k('uebung-bankdruecken'));
    } else console.log('Hinweis: ohne Übungsfotos gebaut (kein Netz?)');
    await p.click(k('mass-vol'));
    ok(/Volumen/.test(await p.getAttribute('svg.kurve', 'aria-label')), 'Kurve wechselt auf Volumen');
    await p.click(k('zurueck')); await p.click(k('eigene-uebung')); await p.fill(k('neu-name'), 'Landmine Press'); await p.click(k('neu-los'));
    await p.fill(k('suche'), 'landmine');
    ok(await p.locator('[data-k^="uebung-eigen-"]').count() === 1, 'Eigene Übung angelegt und auffindbar');
    // Vorlage bearbeiten
    await p.click(k('tab-training')); await p.click(k('vorlage-bearbeiten-start-pull')); await p.click(k('v-auf-0')); await p.fill(k('v-ziel-0'), '6'); await p.fill(k('v-bis-0'), '8'); await p.click(k('v-fertig'));
    ok(await p.evaluate(() => { const x = window.__kb.S.db.vorlagen['start-pull'].uebungen[0]; return x.ziel === 6 && x.bis === 8; }), 'Vorlage gespeichert (6 bis 8 Wiederholungen)');
    // Studien: Themen, Suche, Aufklappen mit Link zur Originalarbeit, Wege aus „Mehr“
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-studien')); await p.waitForSelector(k('studie-27433992'));
    ok(await p.locator('article.studie').count() === 3 && !/Neu dazugekommen/.test(await p.textContent(k('studien-liste'))) && /Was du tun sollst/.test(await p.textContent(k('studien-liste'))), 'Studien: alle drei Karten nach Thema, je Thema ein Satz (3.210)');
    ok(JSON.parse(fs.readFileSync(path.join(WURZEL, 'studien.json'), 'utf8')).eintraege.some((e) => e.en && e.en.kurz), 'Studien: der Bau liefert die englischen Texte mit (3.210)');
    await p.click(k('thema-pausen'));
    ok(await p.locator('article.studie').count() === 1 && !!(await p.$(k('studie-39205815'))), 'Studien: Thema filtert');
    await p.click(k('thema-alle')); await p.fill(k('studien-suche'), 'kreatin');
    ok(await p.locator('article.studie').count() === 1 && !!(await p.$(k('studie-99999999'))), 'Studien: Suche findet Kreatin');
    await p.fill(k('studien-suche'), ''); await p.click(k('studie-mehr-27433992'));
    ok(await p.isVisible(k('studie-text-27433992')) && /Für dein Training/.test(await p.textContent(k('studie-text-27433992'))) && /pubmed\.ncbi\.nlm\.nih\.gov\/27433992/.test(await p.innerHTML(k('studie-text-27433992'))), 'Studien: Karte klappt auf, Link zu PubMed');
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-einstellungen'));
    ok(await p.locator('.einst-zeile').count() >= 7, 'Einstellungen: Übersicht mit den Bereichen (ab 3.148)');
    await p.click(k('einst-training')); await p.click(k('zu-pausen'));
    ok(await p.locator('article.studie').count() === 1 && await p.getAttribute(k('thema-pausen'), 'aria-pressed') === 'true', 'Aus den Einstellungen direkt zu den Studien über Satzpausen');
    await p.click(k('tab-training'));
    // Speicherung im Browser und Laden nach Neustart, laufendes Training bleibt
    await vs(p, 'start-beine'); await satz(p, 0, 0, '100', '5');
    await p.click(k('ue-menue-0')); await menue(p, 'gewicht');
    ok(/100 kg/.test(await p.textContent(k('scheiben'))) && /20, 20/.test(await p.textContent(k('scheiben'))), 'Scheibenrechner ohne 25-kg-Scheiben: 100 kg sind 20 und 20 pro Seite');
    await p.click(k('ue-aufwaermen')); ok(await p.locator('[data-k^="ue-0"] .satz-nr.art-w').count() === 1, 'Aufwärmsatz hinzufügen fügt genau einen Satz ein (3.26)');
    await p.click(k('ue-menue-0')); await p.click(k('ue-aufwaermen')); await p.click(k('ue-menue-0')); await p.click(k('ue-aufwaermen'));
    ok(await p.locator('[data-k^="ue-0"] .satz-nr.art-w').count() === 3 && await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.slice(0, 3).map((s) => s.kg).join() === '40,60,80'), 'Aufwärmsätze mit 40, 60 und 80 kg eingefügt');
    // 3.26: beliebigen Satz durch Wischen löschen, Vorschlag leichter nach einem Satz am Limit, Einheiten
    { const vor = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.map((s) => s.kg + '/' + (s.art || 'n')));
      await p.evaluate(() => document.querySelector('[data-k="satz-0-1"]').dispatchEvent(new Event('wisch')));
      const nach = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.map((s) => s.kg + '/' + (s.art || 'n')));
      ok(nach.length === vor.length - 1 && nach[0] === vor[0] && nach[1] === vor[2], 'Satz in der Mitte durch Wischen gelöscht (3.26)');
      const r = await p.evaluate(() => { const K = window.__kb, x = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 100, wdh: 5, ok: true, rir: 0 }, { }] }, v = K.vorschlag(x, 1);
        const y = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 100, wdh: 9, ok: true, rir: 2 }, { }] }, w = K.vorschlag(y, 1);
        return [v.kg, v.wdh, v.runter, w.kg, w.runter, K.standardBereich('chest-supported-machine-row').einheit, K.standardBereich('plank').einheit]; });
      ok(r[0] === 90 && r[1] === 8 && r[2] === true && r[3] === 100 && !r[4], 'Satz am Limit unter dem Bereich: nächster Satz 90 kg mit 8 Wiederholungen, sonst gleich (3.26) ' + r);
      ok(r[5] === 'wdh' && r[6] === 's', 'Brustgestütztes Maschinenrudern in Wiederholungen, Plank in Sekunden (3.26)'); }
    { const r2 = await p.evaluate(() => { const K = window.__kb, x = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 100, wdh: 9, ok: true, rir: 4 }, { }] }, v = K.vorschlag(x, 1);
        const y = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 100, wdh: 6, ok: true, rir: 4 }, { }] }, w = K.vorschlag(y, 1); return [v.kg, v.wdh, v.hoch, w.kg, !!w.hoch]; });
      ok(r2[0] > 100 && r2[1] === 8 && r2[2] === true && r2[3] === 100 && !r2[4], 'Reserve 4+ im Bereich: nächster Satz schwerer, unter dem Bereich nicht (3.91) ' + r2); }
    await oeffne(p, 1); await p.click(k('ue-menue-1')); await p.click(k('ue-tauschen'));
    { const e = await p.$$eval('[data-k^="wahl-e-"]', (l) => l.map((x) => x.dataset.k.slice(7)));
      ok(e.includes('hipthrust') && !e.includes('rdl') && e.length <= 5, '„Passt als Ersatz“ steht oben, ohne die getauschte Übung (3.163): ' + e.join(', '));
      await p.fill(k('wahl-suche'), 'bank'); ok(await p.locator(k('wahl-ersatz')).count() === 0, 'Beim Suchen verschwindet „Passt als Ersatz“'); await p.fill(k('wahl-suche'), ''); }
    await p.click(k('wahl-hipthrust'));
    ok(/Hip Thrust/.test(await p.textContent(k('ue-1'))), 'Übung getauscht (Rumänisches Kreuzheben gegen Hip Thrust)');
    await p.reload(); await p.waitForSelector(k('ue-0')); await oeffne(p, 0); // ab 3.285: offen bleibt nach dem Neuladen die zuletzt geöffnete Übung
    ok(await p.locator('.satz.ok').count() === 1 && await p.evaluate(() => Object.keys(window.__kb.S.db.trainings).length === 2), 'Nach dem Neuladen: laufendes Training und Verlauf sind noch da');
    await p.click(k('verwerfen')); await p.click(k('verwerfen-ja'));
    ok(!(await p.$(k('ok-0-0'))), 'Training verworfen');
    // Plan erstellen: vier Tage, Kraft, übernehmen, das nächste Training rückt nach dem Beenden weiter
    await p.click(k('tab-training')); await p.click(k('plan-erstellen')); await p.click(k('pw-tage-4'));
    ok(!(await p.$('[data-k^="pw-ziel-"]')) && !(await p.$('[data-k^="pw-erfahrung-"]')) && !(await p.$('[data-k^="pw-geraete-"]')), 'Plan fragt nur noch Tage und Dauer (ab 3.6)');
    ok(/Oberkörper und Unterkörper/.test(await p.textContent(k('plan-name'))) && await p.locator('[data-k^="plan-tag-"]').count() === 4 && /3 × \d+–\d+/.test(await p.textContent(k('plan-tag-0'))), 'Plan: vier Tage Ober- und Unterkörper, drei Sätze je Übung');
    ok(!(await p.$('[data-k^="plan-weg-"]')) && !(await p.$('[data-k^="plan-ss-"]')) && !(await p.$(k('plan-rueckmeldung'))), 'Plan: erst ruhige Liste, ohne Werkzeuge und Rückmeldung (ab 3.152)');
    await p.click(k('plan-mehr')); await p.click(k('plan-anpassen'));
    const vorher = await p.locator('[data-k^="plan-weg-0-"]').count(); await p.click(k('plan-weg-0-0'));
    await p.click(k('plan-dazu-0')); await p.click(k('wahl-dips')); await p.click(k('wahl-los'));
    ok(await p.locator('[data-k^="plan-weg-0-"]').count() === vorher && /Dips/.test(await p.textContent(k('plan-tag-0'))) && await p.locator('[data-k^="plan-rm-"]').count() >= 3, 'Plan anpassen (entfernen, hinzufügen) und Rückmeldung zum Plan');
    // Ab 3.9: im Plan verschieben, Sätze ändern, Supersatz
    const tag0 = () => p.evaluate(() => window.__kb.S.planEntwurf.plan.tage[0].uebungen.map((x) => ({ u: x.u, s: x.saetze, ss: x.ss || null })));
    const t0 = await tag0();
    await p.click(k('plan-runter-0-0')); await p.click(k('plan-satz-mehr-0-0')); await p.click(k('plan-ss-0-0'));
    const t1 = await tag0();
    ok(t1[0].u === t0[1].u && t1[1].u === t0[0].u && t1[0].s === t0[1].s + 1 && t1[0].ss && t1[0].ss === t1[1].ss && /Supersatz ✓/.test(await p.textContent(k('plan-ss-0-0'))), 'Plan: verschieben, Satz dazu, Supersatz mit der nächsten Übung');
    await p.click(k('plan-hoch-0-1')); await p.click(k('plan-satz-weniger-0-1'));
    const t2 = await tag0();
    ok(t2[0].u === t0[0].u && t2[1].s === t0[1].s && t2[0].ss === t2[1].ss, 'Plan: zurückschieben und Satz weg, Supersatz bleibt');
    await p.click(k('plan-uebernehmen'));
    ok(await p.evaluate((u) => { const P = window.__kb.S.db.plan, v = window.__kb.S.db.vorlagen[P.tage[0]]; return v.uebungen[0].u === u && !!v.uebungen[0].ss && v.uebungen[0].ss === v.uebungen[1].ss; }, t0[0].u), 'Übernommener Plan behält Reihenfolge und Supersatz');
    // Mein Plan: immer sehen und bearbeiten
    await p.click(k('plan-ansehen')); await p.waitForSelector(k('mp-tag-0'));
    ok(await p.locator('[data-k^="mp-tag-"]').count() === 4 && /Als Nächstes/.test(await p.textContent(k('mp-tag-0'))) && /Supersatz mit der nächsten/.test(await p.textContent(k('mp-tag-0'))), 'Mein Plan: alle Tage, nächster markiert, Supersatz sichtbar');
    await p.click(k('mp-bearbeiten-1')); await p.waitForSelector(k('vorlage-name'));
    ok(/Mein Plan/.test(await p.textContent(k('zurueck'))), 'Tag bearbeiten öffnet die Vorlage, zurück geht zu Mein Plan');
    await p.click(k('zurueck')); await p.click(k('mp-naechster-2'));
    ok(/Als Nächstes/.test(await p.textContent(k('mp-tag-2'))) && await p.evaluate(() => window.__kb.S.db.plan.naechster) === 2, 'Mein Plan: nächsten Tag festlegen');
    await p.click(k('mp-naechster-0')); await p.click(k('zurueck'));
    await p.evaluate(() => { localStorage.removeItem('kb-vorlagen-auf'); window.__kb.render(); });
    ok(await p.locator('article.vorlage:not([data-k^="mob-"])').count() === 0, 'Mit Plan sind die Vorlagen eingeklappt (ab 3.153)');
    await p.click(k('vorlagen-auf'));
    { const n = await p.locator('article.vorlage:not([data-k^="mob-"])').count(); await p.click(k('zurueck')); ok(/Oberkörper A/.test(await p.textContent(k('naechstes'))) && n === 7, 'Plan übernommen: nächstes Training oben, vier neue Vorlagen auf der Vorlagen-Seite'); }
    await p.click(k('naechstes-start')); await satz(p, 0, 0, '50', '5'); await beenden(p); await p.click(k('fertig-zu'));
    ok(/Unterkörper A/.test(await p.textContent(k('naechstes'))), 'Nach dem Training rückt der Plan zum nächsten Tag');
    // Ab 3.16: Änderungen aus dem Training in den Plan übernehmen (Gewicht, Sätze, Wiederholungen, Übung weg und dazu)
    await p.evaluate(() => window.__kb.zeige('meinplan')); await p.click(k('mp-start-0')); await p.waitForSelector(k('ok-0-0'));
    const vorPa = await p.evaluate(() => { const P = window.__kb.S.db.plan; return window.__kb.S.db.vorlagen[P.tage[0]].uebungen.map((x) => ({ u: x.u, s: x.saetze || 3 })); });
    await satz(p, 0, 0, '57,5', '6');
    await oeffne(p, 1); await p.click(k('satz-dazu-1')); await satz(p, 1, 0, '20', '15');
    await oeffne(p, 1); await p.click(k('ue-menue-1')); await menue(p, 'bereich'); await p.click(k('bereich-15-20')); await p.click(k('ue-zu'));
    const vorWeg = await p.locator('.uebung').count();
    await oeffne(p, 2); await p.click(k('ue-menue-2')); await p.click(k('ue-weg')); await p.waitForSelector(k('rueckgaengig'));
    ok(/entfernt/.test(await p.textContent(k('hinweis'))) && await p.locator('.uebung').count() === vorWeg - 1, 'Übung entfernt mit Rückgängig-Knopf');
    await p.click(k('rueckgaengig'));
    ok(await p.locator('.uebung').count() === vorWeg && !(await p.$(k('rueckgaengig'))), 'Rückgängig holt die Übung zurück');
    await oeffne(p, 2); await p.click(k('ue-menue-2')); await p.click(k('ue-weg'));
    await p.click(k('uebung-dazu')); await p.click(k('wahl-waden')); await p.click(k('wahl-los'));
    const neuIdx = await p.locator('.uebung').count() - 1; await satz(p, neuIdx, 0, '15', '12');
    await beenden(p); await p.waitForSelector(k('pa-karte'));
    ok(/Änderungen für den Plan/.test(await p.textContent(k('pa-karte'))), 'Zusammenfassung zeigt Änderungen für den Plan');
    await p.click(k('pa-ansehen')); await p.waitForSelector(k('pa-liste'));
    const paText = await p.textContent(k('pa-liste'));
    ok(!/Gewicht/.test(paText) && !/ kg/.test(paText) && /Sätze/.test(paText) && /15–20/.test(paText) && /entfernen/.test(paText) && / dazu/.test(paText), 'Übersicht (ab 3.129 ohne Gewicht): Sätze, Wiederholungen, Übung weg und dazu' + ' – ' + paText.slice(0, 200));
    const lf = await layout(p); ok(!lf.length, 'Übersicht der Plan-Änderungen: Layout 390 px' + (lf.length ? ': ' + lf.join(', ') : ''));
    await p.screenshot({ path: '/tmp/kb-pa.png' }).catch(() => {});
    await p.click(k('pa-ja')); await p.waitForSelector(k('pa-fertig'));
    const nachPa = await p.evaluate(() => { const P = window.__kb.S.db.plan; return window.__kb.S.db.vorlagen[P.tage[0]].uebungen.map((x) => ({ u: x.u, s: x.saetze || 3, ziel: x.ziel, bis: x.bis, kg: x.kg })); });
    ok(nachPa[0].kg == null && nachPa[1].s === vorPa[1].s + 1 && nachPa[1].ziel === 15 && nachPa[1].bis === 20 && !nachPa.some((x) => x.u === vorPa[2].u) && nachPa.length === vorPa.length, 'Plan übernommen (ohne Gewicht): Sätze, Bereich, Übung getauscht gegen die neue' + ' – ' + JSON.stringify(nachPa).slice(0, 300));
    await p.click(k('fertig-zu')); await p.evaluate(() => window.__kb.zeige('meinplan')); await p.waitForSelector(k('mp-tag-0'));
    ok(new RegExp((vorPa[1].s + 1) + ' × 15–20').test(await p.textContent(k('mp-tag-0'))), 'Mein Plan zeigt die neuen Werte');
    await p.click(k('mp-start-0')); await p.waitForSelector(k('kg-0-0'));
    await tipp0(p); ok(!!(await p.getAttribute(k('kg-0-0'), 'placeholder')), 'Training aus Plan startet mit Vorschlag aus dem letzten Training');
    const vorgabe = await p.evaluate(() => { const S = window.__kb.S, x = S.aktiv.uebungen[0], alt = x.kg; x.kg = 45; x.kgT = Date.now(); window.__kb.render(); const v = window.__kb.vorschlag(x, 0).kg; x.kg = alt; return v; });
    ok(vorgabe !== 45, 'Altes Vorlagengewicht wird ignoriert (ab 3.129)');
    await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.zeige('training'); });
    const plaene = await p.evaluate(() => { const f = []; for (const tage of [2, 3, 4, 5, 6]) for (const geraete of ['studio', 'kurzhantel']) for (const dauer of [45, 90]) {
      const pl = window.__kb.planErstellen({ ziel: 'muskel', tage, dauer, erfahrung: 'neu', geraete });
      if (pl.tage.length !== tage) f.push(tage + ' Tage: ' + pl.tage.length);
      for (const t of pl.tage) { const ids = t.uebungen.map((x) => x.u); if (ids.length < 3 || ids.length > 10 || new Set(ids).size !== ids.length || t.uebungen.some((x) => !(x.ziel < x.bis))) f.push(tage + '/' + geraete + '/' + dauer + ' ' + t.name + ': ' + ids.join()); } }
      return f; });
    ok(!plaene.length, 'Plan für 2 bis 6 Tage, Studio und Kurzhanteln: 3 bis 10 verschiedene Übungen je Tag' + (plaene.length ? ' – ' + plaene.slice(0, 3).join(' | ') : ''));
    // Planvorschläge nach den Studien (ab 3.18): ab 3 Tagen mit 60 Minuten keine Mängel, sonst die kleinste Änderung
    const maengel = await p.evaluate(() => { const K = window.__kb, f = []; for (const tage of [3, 4, 5, 6]) for (const dauer of [60, 75, 90]) { const o = { ...K.PLAN_STANDARD, tage, dauer };
      const rm = K.planRueckmeldung(K.planErstellen(o), o).filter((x) => !x.ok); if (rm.length) f.push(tage + 'x' + dauer + ': ' + rm[0].text.slice(0, 80)); } return f; });
    ok(!maengel.length, 'Planvorschlag ab 3 Tagen und 60 Minuten ohne Mängel in der Rückmeldung' + (maengel.length ? ' – ' + maengel.join(' | ') : ''));
    ok(await p.evaluate(() => { const K = window.__kb, o = { ...K.PLAN_STANDARD, tage: 2, dauer: 45 }; return K.planRueckmeldung(K.planErstellen(o), o).some((x) => /Mit \d Tagen zu je \d+ Minuten erreicht der Vorschlag alle Richtwerte/.test(x.text)); }), 'Zu wenig Zeit: Rückmeldung nennt die kleinste Änderung ohne Lücke');
    ok(await p.evaluate(() => JSON.stringify(window.__kb.scheibenFuer(62.5).seite) === '[20,1.25]' && window.__kb.scheibenFuer(15) === null), 'Scheibenrechner: 62,5 kg sind 20 und 1,25 pro Seite');
    // ab 3.156: Tage mit Beinen beginnen mit der großen Beinübung; Neue mit Beinpresse, ohne Kreuzheben vom Boden und ohne Klimmzüge
    const bein = await p.evaluate(() => { const K = window.__kb, f = []; for (const neu of [true, false]) for (const tage of [2, 3, 4, 5, 6]) for (const dauer of [45, 60, 90]) {
      const pl = K.planErstellen({ ...K.PLAN_STANDARD, tage, dauer, neu });
      for (const t of pl.tage) { const erste = t.uebungen[0];
        if (/Ganzkörper|Unterkörper|Beine/.test(t.name) && !(/^(kniebeugen|frontkniebeugen|beinpresse|goblet|rdl|hipthrust)$/.test(erste.u) || (!neu && erste.u === 'kreuzheben'))) f.push((neu ? 'neu ' : '') + tage + '/' + dauer + ' ' + t.name + ' beginnt mit ' + erste.u);
        if (/Ganzkörper|Unterkörper|Beine/.test(t.name) && erste.saetze < 3) f.push(tage + '/' + dauer + ' ' + erste.u + ' nur ' + erste.saetze);
        if (neu && t.uebungen.some((x) => x.u === 'kreuzheben' || x.u === 'klimmzuege')) f.push('neu ' + tage + '/' + dauer + ' ' + t.name + ' zu schwer'); }
      if (neu && pl.tage.some((t) => /Ganzkörper A|Unterkörper A|^Beine$|^Unterkörper$/.test(t.name) && t.uebungen[0].u !== 'beinpresse')) f.push('neu ' + tage + '/' + dauer + ': Tag A ohne Beinpresse vorn'); }
      return f; });
    ok(!bein.length, 'Plan: Beintage beginnen mit der großen Beinübung, Neue mit Beinpresse' + (bein.length ? ' – ' + bein.slice(0, 4).join(' | ') : ''));
    // Abgleich: neuere Angabe gewinnt, Gelöschtes bleibt gelöscht
    const m = await p.evaluate(() => window.__kb.mische({ a: { id: 'a', t: 1, x: 1 }, b: { id: 'b', t: 5, weg: true } }, { a: { id: 'a', t: 3, x: 2 }, b: { id: 'b', t: 2, x: 9 }, c: { id: 'c', t: 1 } }));
    ok(m.a.x === 2 && m.b.weg && m.c, 'Abgleich: neuere Angabe gewinnt, Gelöschtes bleibt gelöscht');
    ok(!fehler.length, 'keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Layout aller Bildschirme: 360 dunkel, 1280 hell und dunkel
  for (const [breite, schema] of [[360, 'dark'], [1280, 'light'], [1280, 'dark']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema), funde = [];
    const pruef = async (wo) => { for (const f of await layout(p)) funde.push(wo + ': ' + f); };
    await pruef('Start');
    await vs(p, 'start-pull'); await satz(p, 0, 0, '120', '5'); await pruef('Training mit Pause');
    await p.click(k('ue-menue-0')); await pruef('Übungsmenü'); await p.click(k('ue-zu'));
    await p.click(k('uebung-dazu')); await pruef('Übungen wählen'); await p.click(k('dialog-zu'));
    await p.click(k('beenden')); await p.click(k('mit')); await p.fill(k('mit-name'), 'Maximilian Mustermann'); await p.click(k('mit-dazu')); await p.click(k('mit-dazu')); await pruef('Mit wem trainiert'); await p.click(k('mit-zu')); await pruef('Abschluss-Blatt'); await p.click(k('beenden-nein'));
    await beenden(p); await pruef('Zusammenfassung'); await p.click(k('fertig-zu'));
    await p.click(k('tab-fortschritt')); await pruef('Fortschritt'); for (const t of ['muskeln', 'kraft', 'koerper']) { await p.click(k('fs-' + t)); await pruef('Fortschritt ' + t); } await p.click(k('fs-verlauf')); await pruef('Verlauf'); await p.click('.verlauf-karte'); await pruef('Training');
    await p.click(k('tab-uebungen')); await pruef('Übungen'); await p.click(k('uebung-kreuzheben')); await pruef('Übung');
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-einstellungen')); await pruef('Mehr'); for (const t of ['training', 'gewichte', 'aussehen', 'plan', 'anzeige', 'daten', 'health', 'recht']) { await p.click(k('einst-' + t)); await pruef('Einstellungen ' + t); await p.click(k('zurueck')); await p.waitForSelector(k('einst-' + t)); }
    await p.click(k('tab-training')); await p.click(k('plan-erstellen')); await p.click(k('pw-tage-5')); await pruef('Plan erstellen');
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-studien')); await p.waitForSelector(k('studie-27433992')); await p.click(k('studie-mehr-27433992')); await pruef('Studien');
    ok(!funde.length, breite + ' px ' + (schema === 'dark' ? 'dunkel' : 'hell') + ': alles passt' + (funde.length ? ' – ' + funde.join(' | ') : ''));
    ok(!fehler.length, breite + ' px: keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.6: alle Übungen, Gruppen am PC, Reserve-Knöpfe am Handy, Supersatz mit frei gewählter Übung, Dips mit Zusatzgewicht ausgeblendet
  {
    const { ctx, p } = await neueSeite(b, 360, 'light');
    await p.click(k('tab-uebungen')); await p.waitForSelector(k('ue-liste'));
    const anfang = await p.locator('[data-k^="uebung-"]').count();
    for (let i = 0; i < 15 && await p.$(k('ue-mehr')); i++) { await p.locator(k('ue-mehr')).scrollIntoViewIfNeeded(); await p.waitForTimeout(150); }
    const alle = await p.locator('[data-k^="uebung-"]').count();
    ok(anfang >= 50 && anfang <= 80 && alle >= 50 && alle < 80 && !(await p.$(k('ue-mehr'))), 'Übungen: ' + alle + ' bekannte Übungen sichtbar (ab 3.28 kompakt, Spezielles als Varianten)');
    ok(await p.locator('[data-k="uebung-lh-curls"]').count() === 1 && await p.locator('[data-k="uebung-kh-curls"]').count() === 0 && /Bizepscurl/.test(await p.textContent('[data-k="uebung-lh-curls"]')), 'Bizepscurl einmal in der Liste, Kurzhantel als Variante');
    ok(await p.locator('[data-k^="uebung-warrior"]').count() === 0 && /Weitere Übungen zeigen \(\d+\)/.test(await p.textContent(k('selten-zeigen'))), 'Yoga-Übungen ausgeblendet, Knopf „Seltene Übungen zeigen“');
    await p.fill(k('suche'), 'Krieger'); ok(await p.locator('[data-k^="uebung-warrior"]').count() >= 1, 'Suche findet auch seltene Übungen'); await p.fill(k('suche'), '');
    await p.click(k('gruppe-Arme')); await p.click(k('selten-zeigen')); ok(await p.locator('[data-k="uebung-drag-curl"]').count() === 1 && /ausblenden/.test(await p.textContent(k('selten-zeigen'))), 'Seltene Übungen lassen sich einblenden');
    await p.click(k('selten-zeigen')); await p.click(k('gruppe-Alle'));
    await p.fill(k('suche'), 'Zusatzgewicht'); ok(!(await p.$(k('uebung-weighted-dips'))), 'Dips mit Zusatzgewicht ausgeblendet');
    await p.click(k('tab-training')); await vs(p, 'start-push'); await p.waitForSelector(k('ok-0-0'));
    await satz(p, 0, 0, '60', '8');
    ok(await p.evaluate(() => [...document.querySelectorAll('[data-k^="rir-0-0-"]')].every((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().height >= 44)), 'Reserve-Knöpfe passen auf 360 px (Versagen klein darunter)');
    await p.click(k('rir-0-0-0'));
    const namen = await p.evaluate(() => window.__kb.S.aktiv.uebungen.map((x) => x.u));
    await oeffne(p, 0); await p.click(k('ue-menue-0')); await menue(p, 'ss'); await p.click(k('ue-supersatz-3'));
    ok(await p.evaluate((n) => { const a = window.__kb.S.aktiv.uebungen; return a[1].u === n[3] && !!a[0].ss && a[0].ss === a[1].ss; }, namen), 'Supersatz mit frei gewählter Übung, sie rückt direkt dahinter');
    await ctx.close();
  }
  // Freunde (ab 3.7) mit nachgebautem Firestore samt Regeln: gym/<uid> nur für die Person selbst und ihre Freund:innen
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await p.evaluate(() => {
      const K = window.__kb, heute = new Date(), d = heute.getFullYear() + '-' + String(heute.getMonth() + 1).padStart(2, '0') + '-' + String(heute.getDate()).padStart(2, '0');
      const DB = window.__fsDB = { 'freundschaften/ichUid12345_leaUid123456': { von: 'ichUid12345', an: 'leaUid123456', t: 1 }, 'freundschaften/tomUid1234567_ichUid12345': { von: 'tomUid1234567', an: 'ichUid12345', t: 1 },
        'gym/leaUid123456': { name: 'Lea', woche: 3, saetze: 54, serie: 4, letztes: { d, n: 'Push' }, rek: [{ u: 'Bankdrücken', w: '60 kg × 8' }], zus: [{ u: 'ichUid12345', d, n: 'Beine' }, { u: 'tomUid1234567', d, n: 'Beine' }], t: Date.now() }, 'profile/tomUid1234567': { name: 'Tom', level: 1, xp: 0, t: 1 },
        'gym/fremdUid1234': { name: 'Fremd', woche: 9, t: 1 } };
      window.__regeln = true;
      const nein = () => { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; };
      const freund = (a, b) => !!(DB['freundschaften/' + a + '_' + b] || DB['freundschaften/' + b + '_' + a]);
      const darf = (pfad, schreiben) => { const [c, id] = pfad.split('/'); const ich = K.S.nutzer && K.S.nutzer.uid;
        if (c === 'gym') { if (!window.__regeln) nein(); if (id === ich) return; if (schreiben || !freund(ich, id)) nein(); } };
      K.FB.db = {};
      K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), collection: (db, n) => ({ n }), where: (f, op, v) => ({ f, v }), query: (c, w) => ({ c, w }),
        getDocs: async (q) => ({ docs: Object.entries(DB).filter(([k, v]) => k.startsWith(q.c.n + '/') && v[q.w.f] === q.w.v).map(([, v]) => ({ data: () => v })) }),
        getDoc: async (r) => { darf(r.pfad, false); return { exists: () => !!DB[r.pfad], data: () => DB[r.pfad] }; },
        setDoc: async (r, v) => { darf(r.pfad, true); DB[r.pfad] = JSON.parse(JSON.stringify(v)); }, deleteDoc: async (r) => { darf(r.pfad, true); delete DB[r.pfad]; } }; window.__wolke(K.FB.fs);
      K.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian Chudzik' }; K.S.freunde = null;
      K.zeige('feed');
    });
    await p.waitForSelector(k('freund-leaUid123456'));
    ok(!!(await p.$(k('freund-tomUid1234567'))) && !(await p.$(k('freund-fremdUid1234'))), 'Freunde-Leiste: Lea und Tom, Fremde nicht sichtbar (3.26)');
    await p.click(k('freund-leaUid123456')); await p.waitForSelector(k('freund-woche'));
    const lea = await p.textContent('main');
    ok(/Lea/.test(lea) && /3\s*Trainings/.test(await p.textContent(k('freund-woche'))) && /54\s*Sätze/.test(await p.textContent(k('freund-saetze'))) && /4\s*Wochenserie/.test(await p.textContent(k('freund-serie'))) && /Push, heute/.test(lea) && /Bankdrücken\s*60 kg × 8/.test(lea), 'Profil von Lea: Trainings, Sätze, Serie, zuletzt, Rekord (3.26)');
    const alt = await p.evaluate(async () => { const K = window.__kb, g = window.__fsDB['gym/leaUid123456'], t = g.t; g.t = 1; await K.freundeLaden(); const x = K.S.freunde.liste.find((f) => f.uid === 'leaUid123456'); g.t = t; await K.freundeLaden(); return [x.woche, x.saetze, x.serie]; });
    ok(String(alt) === '0,0,0', 'Wochenstand aus einer früheren Woche zählt nicht als diese Woche (3.178)');
    ok(/Zusammen trainiert: 1 Mal/.test(lea), 'Zusammen trainiert zählt auch, wenn nur Lea mich eingetragen hat (3.17)');
    await p.click(k('zurueck')); await p.click(k('freund-tomUid1234567')); await p.waitForSelector(k('freund-woche'));
    ok(/Tom/.test(await p.textContent('main')) && /Noch nicht im Kraftbuch aktiv/.test(await p.textContent('main')), 'Profil von Tom ohne Kraftbuch mit Namen aus dem Klausurtrainer');
    await p.click(k('zurueck'));
    await p.waitForFunction(() => !!window.__fsDB['gym/ichUid12345']);
    ok(await p.evaluate(() => { const g = window.__fsDB['gym/ichUid12345']; return g.name === 'Fabian' && Number.isInteger(g.woche) && Object.keys(g).every((x) => ['name', 'woche', 'saetze', 'serie', 'letztes', 'rek', 'zus', 't', 'ava'].includes(x)); }), 'Eigener Wochenstand liegt in gym/<uid>, nur erlaubte Felder');
    await p.click(k('tab-profil')); ok(/Fabian/.test(await p.textContent('main')) && !!(await p.$(k('profil-menue'))) && !(await p.$(k('profil-studien'))), 'Profil: Name, Studien und Einstellungen (3.26)');
    // Profilbild und Name ändern (3.26)
    await p.click(k('profil-bearbeiten')); await p.setInputFiles(k('profil-datei'), path.join(WURZEL, 'icon-192.png')); await p.waitForSelector(k('zuschnitt') + ' img');
    { const r = await p.locator(k('zuschnitt')).boundingBox(); await p.$eval(k('zuschnitt-zoom'), (el) => { el.value = '2'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2 + 40, r.y + r.height / 2, { steps: 4 }); await p.mouse.up(); }
    ok(await p.evaluate(() => { const Z = window.__kb.S.dialog.zu; return Z.z === 2 && Z.x > 30; }), 'Profilbild: Zuschneiden mit Vergrößern und Verschieben (3.28)');
    await p.click(k('zuschnitt-ok')); await p.waitForSelector(k('profil-bild') + ' img');
    await p.fill(k('profil-name'), 'Fabi'); await p.click(k('profil-fertig'));
    ok(await p.evaluate(() => { const E = window.__kb.S.db.einst; return E.profilName === 'Fabi' && /^data:image\/jpeg/.test(E.profilBild); }) && !!(await p.$(k('tab-profil') + ' img')) && /Fabi/.test(await p.textContent('main')), 'Profilbild und Name gespeichert, Bild im Reiter');
    await p.waitForFunction(() => (window.__fsDB['gym/ichUid12345'] || {}).name === 'Fabi');
    ok(true, 'Wochenstand mit neuem Namen');
    await p.evaluate(() => { const E = window.__kb.S.db.einst; delete E.profilName; delete E.profilBild; window.__kb.render(); });
    // Freund als Trainingspartner auswählen (3.11.1)
    await p.click(k('tab-training')); await vs(p, 'start-push'); await satz(p, 0, 0, '40', '8');
    await p.click(k('beenden')); await p.click(k('mit')); await p.waitForSelector(k('mit-freund-leaUid123456'));
    ok((await layout(p)).length === 0, 'Freunde-Auswahl passt in die Breite ' + JSON.stringify(await layout(p)));
    await p.click(k('mit-freund-leaUid123456'));
    ok(await p.evaluate(() => JSON.stringify(window.__kb.S.aktiv.mit)) === '[{"n":"Lea","uid":"leaUid123456"}]' && await p.getAttribute(k('mit-freund-leaUid123456'), 'aria-pressed') === 'true', 'Freundin Lea als Trainingspartnerin ausgewählt (mit Kennung)');
    await p.click(k('mit-zu')); await p.click(k('beenden-ja')); await p.click(k('fertig-zu'));
    await p.evaluate(() => { window.__kb.S.freunde = null; window.__kb.zeige('freund', { id: 'leaUid123456' }); }); await p.waitForSelector(k('zusammen-leaUid123456'));
    ok(/Zusammen trainiert: 1 Mal/.test(await p.textContent(k('zusammen-leaUid123456'))), 'Profil von Lea: „Zusammen trainiert: 1 Mal“ (derselbe Tag zählt einmal, auch wenn beide sich eintragen)');
    await p.waitForFunction(() => ((window.__fsDB['gym/ichUid12345'] || {}).zus || []).some((z) => z.u === 'leaUid123456'));
    ok(true, 'Eigener Wochenstand enthält das gemeinsame Training mit Lea (zus)');
    await p.evaluate(() => { location.hash = '#freund-neuUid1234567'; window.__kb.einladungAusAdresse(); });
    await p.waitForFunction(() => !!window.__fsDB['freundschaften/ichUid12345_neuUid1234567']);
    ok(!/#freund-/.test(await p.evaluate(() => location.hash)), 'Einladungslink verbindet und verschwindet aus der Adresse');
    await p.evaluate(() => window.__kb.zeige('freund', { id: 'leaUid123456' })); await p.click(k('freund-menue')); await p.click(k('entfernen-leaUid123456'));
    await p.waitForFunction(() => !window.__fsDB['freundschaften/ichUid12345_leaUid123456']);
    ok(!(await p.$(k('freund-leaUid123456'))), 'Freund entfernen (über das Menü im Profil) löscht die Freundschaft');
    ok((await layout(p)).length === 0, '390 px: Freunde passen in die Breite ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => { window.__kb.S.nutzer = null; window.__kb.zeige('feed'); });
    ok(!!(await p.$(k('feed-zu-mehr'))) && !fehler.length, 'Ohne Anmeldung: Anmelden-Knopf, keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.15: Feed mit Workout-Posts und Foto, nachgebautes Firestore samt Regeln (lesen alle Angemeldeten, schreiben nur die Person selbst)
  for (const breite of [360, 390]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, breite === 360 ? 'dark' : 'light');
    await p.evaluate(() => {
      const K = window.__kb, DB = window.__fsDB = {}, jetzt = Date.now(); DB['freundschaften/leaUid123456_ichUid12345'] = { von: 'leaUid123456', an: 'ichUid12345', t: 1 }; // ab 3.237: der Feed zeigt nur Freunde
      for (let i = 0; i < 12; i++) DB['feed/leaUid123456_' + i] = { uid: 'leaUid123456', sicht: ['leaUid123456', 'ichUid12345'], name: 'Lea', t: jetzt - (i + 1) * 3600000, titel: 'Beine ' + i, text: i ? '' : 'Neuer Rekord beim Kreuzheben, mit einem langen Text, der auf schmalen Bildschirmen sauber umbrechen muss.', dauer: 62, saetze: 18, kg: 5400, uebungen: ['Kniebeuge', 'Kreuzheben'], likes: [] };
      const nein = () => { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; };
      K.FB.db = {};
      K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), collection: (db, ...t) => ({ n: t.join('/') }), orderBy: (f, r) => ({ orderBy: f, r }), limit: (n) => ({ limit: n }), startAfter: (d) => ({ startAfter: d }),
        query: (c, ...teile) => ({ c, teile }), where: (f, op, v) => ({ wo: { f, op, v } }), arrayUnion: (u) => ({ dazu: u }), arrayRemove: (u) => ({ weg: u }),
        getDocs: async (q) => { if (!window.__kb.S.nutzer) nein(); if (/kommentare/.test(q.c.n) && window.__kommRegeln === false) nein(); const auf = q.teile.some((x) => x.r === 'asc');
          let l = Object.entries(DB).filter(([x]) => x.startsWith(q.c.n + '/') && !x.slice(q.c.n.length + 1).includes('/')).map(([x, v]) => ({ id: x.slice(q.c.n.length + 1), data: () => v })).sort((x, y) => (auf ? 1 : -1) * (x.data().t - y.data().t));
          const wo = q.teile.find((x) => x.wo); if (wo) { const { f, op, v } = wo.wo; if (q.c.n === 'feed' && !(op === 'array-contains' && f === 'sicht' && v === window.__kb.S.nutzer.uid) && !(op === '==' && f === 'uid' && v === window.__kb.S.nutzer.uid)) nein();
            l = l.filter((x) => (op === 'array-contains' ? (x.data()[f] || []).includes(v) : x.data()[f] === v)); }
          if (q.c.n === 'feed' && !wo) nein(); // ab 3.21: der Feed darf nur nach der eigenen Kennung fragen
          const sa = q.teile.find((x) => x.startAfter), li = q.teile.find((x) => x.limit); if (sa) l = l.slice(l.findIndex((x) => x.id === sa.startAfter.id) + 1); return { docs: l.slice(0, li ? li.limit : 99) }; },
        setDoc: async (r, v) => { const ich = window.__kb.S.nutzer.uid; if (v.uid !== ich || JSON.stringify(v).length > 1000000) nein(); if (/kommentare/.test(r.pfad) && (r.pfad.split('/').length !== 4 || v.text.length > 300)) nein(); DB[r.pfad] = JSON.parse(JSON.stringify(v)); },
        updateDoc: async (r, v) => { const d = DB[r.pfad], ich = window.__kb.S.nutzer.uid; if (Object.keys(v).join() === 'sicht' && d.uid === ich && v.sicht.includes(ich)) { d.sicht = v.sicht; return; } if (Object.keys(v).join() !== 'likes') nein(); const x = v.likes;
          if (x.dazu) { if (x.dazu !== ich) nein(); d.likes = [...new Set([...(d.likes || []), ich])]; } else { if (x.weg !== ich) nein(); d.likes = (d.likes || []).filter((u) => u !== ich); } },
        deleteDoc: async (r) => { const ich = window.__kb.S.nutzer.uid, post = DB[r.pfad.split('/').slice(0, 2).join('/')]; if (DB[r.pfad].uid !== ich && !(/kommentare/.test(r.pfad) && post && post.uid === ich)) nein(); delete DB[r.pfad]; } };
    });
    await p.evaluate(() => { window.__fsDB['feed/fremdUid1234_1'] = { uid: 'fremdUid1234', name: 'Fremd', t: Date.now(), titel: 'Geheim', sicht: ['fremdUid1234'] }; });
    await p.click(k('tab-feed')); await p.waitForSelector(k('feed-anmelden'));
    ok(true, breite + ' px: Feed ohne Anmeldung zeigt den Hinweis auf Mehr');
    await p.evaluate(() => { window.__kb.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian Chudzik' }; window.__kb.render(); });
    await p.waitForSelector(k('post-leaUid123456_0'));
    ok(!(await p.$(k('post-fremdUid1234_1'))), 'Feed nur von Freunden: fremder Post unsichtbar (3.21)');
    ok((await p.$$('[data-k^="post-leaUid"]')).length === 10 && /Lea/.test(await p.textContent(k('post-leaUid123456_0'))) && /Neuer Rekord/.test(await p.textContent(k('post-leaUid123456_0'))), 'Feed zeigt die neuesten 10 Posts mit Name und Text');
    await p.click(k('feed-mehr')); await p.waitForSelector(k('post-leaUid123456_11'));
    ok(!(await p.$(k('feed-mehr'))), 'Ältere Posts laden zeigt die restlichen, danach kein Knopf mehr');
    await p.click(k('stark-leaUid123456_0')); await p.waitForFunction(() => (window.__fsDB['feed/leaUid123456_0'].likes || []).includes('ichUid12345'));
    ok(/Stark · 1/.test(await p.textContent(k('stark-leaUid123456_0'))), '„Stark“ für Leas Post gesetzt');
    // Kommentare (3.17)
    await p.evaluate(() => { window.__fsDB['feed/leaUid123456_0/kommentare/leaUid123456_1'] = { uid: 'leaUid123456', name: 'Lea', t: Date.now() - 60000, text: 'Danke fürs Mitkommen!' }; });
    await p.click(k('komm-auf-leaUid123456_0')); await p.waitForSelector(k('komm-leaUid123456_1'));
    await p.fill(k('komm-text-leaUid123456_0'), 'Starke Leistung, nächstes Mal wieder zusammen?'); await p.click(k('komm-senden-leaUid123456_0'));
    await p.waitForFunction(() => Object.keys(window.__fsDB).some((x) => x.startsWith('feed/leaUid123456_0/kommentare/ichUid12345_')));
    ok(/Starke Leistung/.test(await p.textContent(k('kommentare-leaUid123456_0'))) && /Kommentieren · 2/.test(await p.textContent(k('komm-auf-leaUid123456_0'))) && !(await p.$(k('komm-weg-leaUid123456_1'))), breite + ' px: Kommentar geschrieben, fremde Kommentare unter fremdem Post nicht löschbar');
    ok((await p.$$('[data-k^="post-leaUid"]')).length === 12, 'Kommentare erscheinen nicht als eigene Posts');
    { const id = await p.evaluate(() => Object.keys(window.__fsDB).find((x) => x.startsWith('feed/leaUid123456_0/kommentare/ichUid12345_')).split('/').pop());
      await p.evaluate(() => document.querySelector('[data-k="komm-leaUid123456_1"]').dispatchEvent(new Event('lang')));
      ok(!!(await p.$(k('melden'))) && !!(await p.$(k('blockieren'))) && !(await p.$('[data-k^="komm-loeschen-"]')), 'Fremder Kommentar: Melden und Blockieren statt Löschen (3.147)'); await p.click(k('aktion-abbrechen'));
      await p.evaluate((x) => document.querySelector('[data-k="komm-' + x + '"]').dispatchEvent(new Event('lang')), id); await p.click(k('komm-loeschen-' + id));
      await p.waitForFunction((x) => !window.__fsDB['feed/leaUid123456_0/kommentare/' + x], id);
      ok(!!(await p.$(k('kommentare-leaUid123456_0'))) && !(await p.$(k('komm-' + id))), 'Eigener Kommentar gelöscht, Blatt bleibt offen (3.26)');
      if (process.env.FEED_BILD) await p.screenshot({ path: process.env.FEED_BILD + '-komm-' + breite + '.png' });
      await p.fill(k('komm-text-leaUid123456_0'), 'Starke Leistung, nächstes Mal wieder zusammen?'); await p.click(k('komm-senden-leaUid123456_0'));
      await p.waitForFunction(() => Object.keys(window.__fsDB).some((x) => x.startsWith('feed/leaUid123456_0/kommentare/ichUid12345_'))); }
    // 3.25: Safari meldet kein focusout, wenn das Feld beim Neuzeichnen verschwindet. Neue Posts müssen trotzdem erscheinen.
    await p.focus(k('komm-text-leaUid123456_0'));
    await p.waitForTimeout(500); const leise = await p.evaluate(async () => { const K = window.__kb, stopp = (e) => e.stopImmediatePropagation(); window.addEventListener('focusout', stopp, true);
      window.__fsDB['feed/leaUid123456_neu'] = { uid: 'leaUid123456', sicht: ['leaUid123456', 'ichUid12345'], name: 'Lea', t: Date.now(), titel: 'Ganz neu', likes: [] };
      K.S.feed.t = 0; await K.feedLaden(); const waehrend = !!document.querySelector('[data-k="post-leaUid123456_neu"]');
      const feld = document.querySelector('[data-k="komm-text-leaUid123456_0"]'); feld.parentNode.removeChild(feld); await new Promise((r) => setTimeout(r, 900));
      window.removeEventListener('focusout', stopp, true); const danach = !!document.querySelector('[data-k="post-leaUid123456_neu"]'); delete window.__fsDB['feed/leaUid123456_neu']; K.S.feed.t = 0; await K.feedLaden(); return { waehrend, danach, wartet: !!K.S.renderWartet }; });
    ok(!leise.waehrend && leise.danach && !leise.wartet, breite + ' px: Neuer Post erscheint auch ohne focusout (iPhone), Tippen wird nicht gestört ' + JSON.stringify(leise));
    ok(!!(await p.$(k('rangliste'))) && !!(await p.$(k('kopf-einladen'))) && !(await p.$(k('freunde-leiste'))), breite + ' px: Freunde als Liste, Einladen oben rechts (ab 3.279)');
    ok((await layout(p)).length === 0, breite + ' px: Kommentare passen in die Breite ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => { window.__kommRegeln = false; window.__kb.S.komm = {}; window.__kb.S.dialog = null; window.__kb.render(); }); await p.click(k('komm-auf-leaUid123456_1')); await p.waitForSelector(k('komm-regeln'));
    ok(true, 'Ohne veröffentlichte Regel: Hinweis „Kommentare werden gerade eingerichtet“'); await p.evaluate(() => { window.__kommRegeln = true; window.__kb.S.dialog = null; window.__kb.render(); });
    // Eigenes Training beenden und mit Foto posten
    await p.click(k('tab-training')); await vs(p, 'start-push'); await satz(p, 0, 0, '40', '8'); await beenden(p);
    await p.click(k('fertig-posten')); await p.waitForSelector(k('posten-foto'));
    ok((await layout(p)).length === 0, breite + ' px: Posten-Blatt passt in die Breite ' + JSON.stringify(await layout(p)));
    await p.setInputFiles(k('posten-datei'), path.join(WURZEL, 'icon-192.png')); await p.waitForSelector(k('posten-vorschau'));
    await p.fill(k('posten-text'), 'Guter Push-Tag');
    await p.click(k('posten-los')); await p.waitForFunction(() => Object.keys(window.__fsDB).some((x) => x.startsWith('feed/ichUid12345_')));
    const mein = await p.evaluate(() => Object.entries(window.__fsDB).find(([x]) => x.startsWith('feed/ichUid12345_')));
    ok(mein[1].text === 'Guter Push-Tag' && mein[1].name === 'Fabian' && /^data:image\/jpeg;base64,/.test(mein[1].bild) && mein[1].saetze === 1 && Object.keys(mein[1]).every((x) => ['uid', 'name', 't', 'titel', 'text', 'dauer', 'saetze', 'kg', 'uebungen', 'bild', 'tr', 'likes', 'sicht'].includes(x)) && mein[1].sicht[0] === 'ichUid12345', 'Post mit Foto liegt in feed/<uid>_<training>, nur erlaubte Felder');
    const pid = mein[0].split('/')[1]; await p.waitForSelector(k('post-' + pid) + ' img.post-bild');
    ok(await p.evaluate(() => window.__kb.S.ansicht) === 'feed' && await p.evaluate((x) => document.querySelector('[data-k="post-' + x + '"]') === document.querySelector('[data-k^="post-"]'), pid), 'Nach dem Posten steht der eigene Post mit Foto oben im Feed');
    await p.waitForTimeout(300);
    ok((await layout(p)).length === 0, breite + ' px: Feed passt in die Breite ' + JSON.stringify(await layout(p)));
    if (process.env.FEED_BILD) await p.screenshot({ path: process.env.FEED_BILD + '-' + breite + '.png', fullPage: false });
    if (process.env.FEED_BILD) { await p.click(k('tab-profil')); await p.waitForTimeout(200); await p.screenshot({ path: process.env.FEED_BILD + '-profil-' + breite + '.png' }); await p.click(k('tab-feed')); }
    if (process.env.FEED_BILD && breite === 390) { // ab 3.28: Ansichten auf PC und Tablet zum Anschauen
      for (const [bb, hh] of [[1280, 860], [820, 1180]]) { await p.setViewportSize({ width: bb, height: hh });
        for (const t of ['profil', 'fortschritt', 'feed', 'training']) { await p.click(k('tab-' + t)); await p.waitForTimeout(250); await p.screenshot({ path: process.env.FEED_BILD + '-gross-' + t + '-' + bb + '.png' }); } }
      await p.setViewportSize({ width: 390, height: 844 }); await p.click(k('tab-feed')); }
    // Großes Foto: wird unter die Grenze verkleinert
    const gross = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const g = c.getContext('2d'); for (let i = 0; i < 4000; i++) { g.fillStyle = 'hsl(' + (i * 37 % 360) + ',80%,' + (i * 13 % 90) + '%)'; g.fillRect(Math.random() * 4000, Math.random() * 3000, 60, 60); }
      const blob = await new Promise((r) => c.toBlob(r, 'image/png')); const d = await window.__kb.bildVerkleinern(blob); const i = new Image(); i.src = d; await i.decode(); return { n: d.length, w: i.naturalWidth, h: i.naturalHeight }; });
    ok(gross.n <= 400000 && Math.max(gross.w, gross.h) <= 1080, 'Großes Foto (4000 × 3000) wird auf ' + gross.w + ' × ' + gross.h + ' und ' + Math.round(gross.n / 1000) + ' KB verkleinert');
    await p.click(k('post-menue-' + pid)); await p.click(k('post-loeschen-' + pid)); await p.click(k('post-loeschen-ja')); await p.waitForFunction((x) => !window.__fsDB['feed/' + x], pid);
    ok(!(await p.$(k('post-' + pid))) && !fehler.length, 'Eigenen Post löschen (zweimal tippen), keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    // ab 3.139: Lauf mit Foto in den Feed, nur mit Feldern der bestehenden Feed-Regel, ohne Puls und Notiz
    await p.evaluate(() => { const K = window.__kb, id = 'lauf-1700000000000'; K.S.db.koerper[id] = { id, t: Date.now(), datum: Date.now(), lauf: { art: 'Dauerlauf', km: 5, sek: 1661, puls: 151, hm: 80, notiz: 'geheim' } }; K.S.laufOffen = id; K.zeige('laufen'); });
    await p.click(k('lauf-posten')); await p.waitForSelector(k('posten-foto'));
    ok((await layout(p)).length === 0, breite + ' px: Posten-Blatt für Läufe passt in die Breite');
    await p.setInputFiles(k('posten-datei'), path.join(WURZEL, 'icon-192.png')); await p.waitForSelector(k('posten-vorschau'));
    await p.click(k('posten-los')); await p.waitForFunction(() => window.__fsDB['feed/ichUid12345_lauf-1700000000000']);
    const lp = await p.evaluate(() => window.__fsDB['feed/ichUid12345_lauf-1700000000000']);
    const erlaubt = fs.readFileSync(path.join(WURZEL, '..', 'firestore.rules'), 'utf8').match(/function feedOk[^]*?hasOnly\(\[([^\]]*)\]/)[1].match(/\w+/g);
    ok(lp.titel === 'Dauerlauf, 5 km' && lp.dauer === 28 && lp.uebungen.join() === '5:32 /km,80 Höhenmeter' && /^data:image\/jpeg/.test(lp.bild) && Object.keys(lp).every((x) => erlaubt.includes(x)) && !/geheim|151/.test(JSON.stringify({ ...lp, bild: '', t: 0 })),
      'Lauf mit Foto im Feed: Strecke, Zeit, Tempo, keine privaten Werte, keine neue Regel nötig ' + JSON.stringify({ ...lp, bild: '' }));
    await p.waitForSelector(k('post-lauf-ichUid12345_lauf-1700000000000'));
    ok((await layout(p)).length === 0 && !fehler.length, breite + ' px: Lauf-Post im Feed, keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    // ab 3.141: erneut posten behält „Stark“ und Foto
    await p.evaluate(() => { const K = window.__kb; window.__fsDB['feed/ichUid12345_lauf-1700000000000'].likes = ['leaUid123456']; K.FB.fs.getDoc = async (r) => ({ exists: () => !!window.__fsDB[r.pfad], data: () => window.__fsDB[r.pfad] }); K.S.dialog = { art: 'posten', id: 'lauf-1700000000000', text: 'Nachtrag' }; K.render(); });
    ok(/schon im Feed/.test(await p.textContent(k('posten-schon'))) && /Neu posten/.test(await p.textContent(k('posten-los'))), 'Posten-Blatt sagt, dass der Beitrag schon im Feed steht');
    await p.click(k('posten-los')); await p.waitForFunction(() => window.__fsDB['feed/ichUid12345_lauf-1700000000000'].text === 'Nachtrag');
    const neu = await p.evaluate(() => window.__fsDB['feed/ichUid12345_lauf-1700000000000']);
    ok((neu.likes || []).join() === 'leaUid123456' && /^data:image/.test(neu.bild), 'Erneut posten behält „Stark“ und Foto');
    await ctx.close();
  }
  // Ab 3.24: ruhigeres Design (Fabian 08.12.2026: „es soll professioneller aussehen“): kein Farbschleier, Reiterleiste am unteren Rand über die
  // ganze Breite, ohne Plan ist „Leeres Training starten“ die Hauptaktion vor der Plan-Karte, KI-Punkt überdeckt die Reiter nicht
  for (const [breite, schema] of [[390, 'light'], [360, 'dark']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema);
    // ab 3.150: Beim ersten Öffnen steht statt Wochenziel und leerem Training die Frage, womit man anfangen will. Danach gilt die Reihenfolge von 3.24.
    const e = await p.evaluate(() => { const q = (x) => document.querySelector('[data-k="' + x + '"]'); const a = { karte: !!q('einstieg'), haupt: q('plan-erstellen').classList.contains('haupt'), nurEiner: document.querySelectorAll('main .knopf.haupt').length === 1, ohne: !!q('start-leer'), woche: !!q('woche'), nichts: !q('vorlagen-auf') && !q('essen-heute') && !q('mobility-auf') }; q('einstieg-daten').click(); a.import = !!q('einstieg-import'); a.link = !!q('einstieg-link'); a.konto = !!q('einstieg-anmelden'); return a; });
    ok(!(await p.$('.ki-punkt')), 'Erstes Öffnen: kein schwebender KI-Knopf (ab 3.278)');
    ok(e.karte && e.haupt && e.nurEiner && e.ohne && !e.woche && e.nichts && e.import && e.link && e.konto && (await layout(p)).length === 0, 'Erstes Öffnen (' + breite + ', ' + schema + '): Einstieg mit Plan als Hauptknopf ' + JSON.stringify(e));
    await p.click(k('einstieg-import')); ok(!!(await p.$(k('import-csv-knopf'))), 'Einstieg: „Von Strong oder Hevy wechseln“ führt zum Import');
    await p.evaluate(() => { const K = window.__kb, t = Date.now() - 864e5; K.S.db.trainings.alt = { id: 'alt', name: 'A', t, start: t, ende: t + 36e5, uebungen: [{ u: 'liegestuetze', saetze: [{ kg: 0, wdh: 8, art: 'n', ok: true }] }] }; K.zeige('training'); });
    ok(!(await p.$(k('einstieg'))) && !!(await p.$(k('woche'))), 'Nach dem ersten Training ist der Einstieg weg');
    const d = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), t = r('.tabs'), leer = document.querySelector('[data-k="start-leer"]'), plan = document.querySelector('[data-k="plan-cta"]');
      return { himmel: getComputedStyle(document.getElementById('himmel')).display, links: t.left, rechts: innerWidth - t.right, unten: innerHeight - t.bottom,
        haupt: leer.classList.contains('haupt'), vorPlan: !!plan && !!(leer.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING) }; });
    ok(d.himmel === 'none' && Math.abs(d.links) < 1 && Math.abs(d.rechts) < 1 && Math.abs(d.unten) < 1  && d.haupt && d.vorPlan && !fehler.length,
      'Design 3.24 (' + breite + ', ' + schema + '): Reiter unten über die ganze Breite, leeres Training als Hauptaktion vor dem Plan ' + JSON.stringify(d) + (fehler.length ? ' ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.23: Essen mit Foto (Fabian: „Essen tracken und fotografieren, gerne das Foto vom Essen in den Feed stellen“), Makros noch nicht
  for (const [breite, schema] of [[390, 'light'], [360, 'dark']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema);
    await p.evaluate(() => window.__kb.zeige('essen'));
    await p.setInputFiles(k('essen-neu-datei'), path.join(WURZEL, 'icon-512.png')); await p.waitForSelector(k('essen-vorschau'));
    ok(!(await p.$(k('essen-posten'))), 'Ohne Anmeldung kein Schalter „Auch im Feed posten“');
    ok((await layout(p)).length === 0, breite + ' px: Blatt „Mahlzeit eintragen“ passt in die Breite ' + JSON.stringify(await layout(p)));
    await p.click(k('essen-art-mittag')); await p.fill(k('essen-notiz'), 'Reis mit Hähnchen und Brokkoli'); await p.click(k('essen-speichern'));
    await p.waitForSelector('img.essen-bild');
    const e1 = await p.evaluate(() => Object.values(window.__kb.S.db.essen)[0]);
    const lsGross = await p.evaluate(() => localStorage.getItem('kb-db').length), idb = await p.evaluate((id) => window.__kb.fotoDaten(id), e1.id);
    ok(e1.art === 'mittag' && e1.foto === true && e1.notiz === 'Reis mit Hähnchen und Brokkoli' && !e1.bild && !e1.makros && lsGross < 60000 && /^data:image\/jpeg;base64,/.test(idb),
      'Mahlzeit gespeichert: Art, Notiz, Foto im Browser (IndexedDB), nicht in localStorage, keine Makros');
    await p.waitForSelector(k('essen-' + e1.id) + ' img.essen-bild');
    ok(/Heute/.test(await p.textContent('main')) && /Mittagessen/.test(await p.textContent(k('essen-' + e1.id))) && /Brokkoli/.test(await p.textContent(k('essen-' + e1.id))), 'Tagebuch zeigt die Mahlzeit unter „Heute“ mit Foto und Notiz');
    await p.click(k('essen-bearbeiten-' + e1.id)); await p.waitForSelector(k('essen-eiweiss'));
    ok(!(await p.$(k('essen-posten-' + e1.id))), 'Ohne Anmeldung kein Knopf „Im Feed posten“');
    await p.click(k('essen-zu'));
    await p.click(k('essen-neu-ohne')); await p.click(k('essen-art-snack')); await p.fill(k('essen-notiz'), 'Apfel'); await p.click(k('essen-speichern'));
    await p.waitForFunction(() => Object.values(window.__kb.S.db.essen).length === 2);
    const e2 = await p.evaluate(() => Object.values(window.__kb.S.db.essen).find((e) => e.notiz === 'Apfel'));
    ok(e2.art === 'snack' && !e2.foto, 'Mahlzeit ohne Foto eintragen');
    await p.waitForTimeout(250);
    ok((await layout(p)).length === 0, breite + ' px: Tagebuch passt in die Breite ' + JSON.stringify(await layout(p)));
    if (process.env.ESSEN_BILD) await p.screenshot({ path: process.env.ESSEN_BILD + '-' + breite + '.png' });
    // Nach dem Neuladen kommt das Foto aus dem Browser
    await p.reload(); await p.waitForSelector(k('essen-' + e1.id) + ' img.essen-bild');
    ok(true, 'Nach dem Neuladen: Foto aus dem Browser');
    // Anmelden: Abgleich legt Einträge und Foto getrennt ab, Posten in den Feed
    await p.evaluate(() => {
      const K = window.__kb, DB = window.__fsDB = {}, ich = 'ichUid12345';
      const nein = () => { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; };
      const FELDER = ['uid', 'name', 't', 'titel', 'text', 'dauer', 'saetze', 'kg', 'uebungen', 'bild', 'tr', 'likes', 'sicht', 'sterne', 'mak', 'mit', 'begl'];
      K.FB.db = {};
      K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), collection: (db, ...t) => ({ n: t.join('/') }), limit: (n) => ({ limit: n }), query: (c, ...teile) => ({ c, teile }), where: (f, op, v) => ({ wo: { f, op, v } }),
        getDoc: async (r) => ({ exists: () => !!DB[r.pfad], data: () => JSON.parse(JSON.stringify(DB[r.pfad])) }),
        getDocs: async (q) => ({ docs: Object.entries(DB).filter(([x, v]) => x.startsWith(q.c.n + '/') && v.uid === ich).map(([x, v]) => ({ id: x.split('/')[1], data: () => v })) }),
        setDoc: async (r, v) => { const t = r.pfad.split('/'); if (t[0] === 'nutzer') { if (t[1] !== ich) nein(); }
          else if (t[0] === 'feed') { if (v.uid !== ich || !Object.keys(v).every((x) => FELDER.includes(x)) || String(v.titel).length > 60 || String(v.tr).length > 40 || (v.bild || '').length > 700000 || !v.sicht.includes(ich)) nein(); } else nein();
          if (JSON.stringify(v).length > 1000000) nein(); DB[r.pfad] = JSON.parse(JSON.stringify(v)); },
        updateDoc: async (r, v) => { Object.assign(DB[r.pfad], v); },
        deleteDoc: async (r) => { delete DB[r.pfad]; } }; window.__wolke(K.FB.fs);
      K.S.freunde = { liste: [{ uid: 'leaUid123456', name: 'Lea' }], t: Date.now() };
      K.S.nutzer = { uid: ich, displayName: 'Fabian Chudzik' }; K.abgleich();
    });
    await p.waitForFunction((id) => window.__fsDB['nutzer/ichUid12345/daten/gym-essen'] && window.__fsDB['nutzer/ichUid12345/daten/gym-foto-' + id], e1.id);
    const online = await p.evaluate((id) => ({ e: window.__fsDB['nutzer/ichUid12345/daten/gym-essen'], f: window.__fsDB['nutzer/ichUid12345/daten/gym-foto-' + id] }), e1.id);
    ok(Object.keys(online.e.essen).length === 2 && !JSON.stringify(online.e).includes('data:image') && /^data:image\/jpeg/.test(online.f.bild), 'Abgleich: Mahlzeiten ohne Foto in gym-essen, Foto in eigenem Dokument (auch wenn vor der Anmeldung fotografiert)');
    await p.click(k('essen-bearbeiten-' + e1.id)); await p.click(k('essen-posten-' + e1.id)); await p.waitForFunction((id) => window.__fsDB['feed/ichUid12345_essen-' + id], e1.id);
    const post = await p.evaluate((id) => window.__fsDB['feed/ichUid12345_essen-' + id], e1.id);
    ok(post.titel === 'Mittagessen' && post.text === 'Reis mit Hähnchen und Brokkoli' && /^data:image\/jpeg/.test(post.bild) && post.tr === 'essen-' + e1.id && post.sicht.includes('leaUid123456') && post.dauer === undefined,
      'Im Feed posten: Post mit Foto, Art und Notiz, sichtbar für Freunde, Felder wie die bestehende Feed-Regel');
    await p.waitForFunction((id) => !document.querySelector('[data-k="essen-posten-' + id + '"]') && /im Feed/.test(document.querySelector('[data-k="essen-' + id + '"]').textContent), e1.id);
    await p.click(k('essen-bearbeiten-' + e1.id)); await p.waitForSelector(k('essen-eiweiss'));
    ok(!(await p.$(k('essen-posten-' + e1.id))), 'Nach dem Posten: Mahlzeit trägt „im Feed“, kein zweiter Post-Knopf');
    await p.click(k('essen-zu'));
    // Neue Mahlzeit gleich beim Speichern posten
    await p.setInputFiles(k('essen-neu-datei'), path.join(WURZEL, 'icon-192.png')); await p.waitForSelector(k('essen-posten'));
    await p.click(k('essen-art-abend')); await p.check(k('essen-posten')); await p.click(k('essen-speichern'));
    await p.waitForFunction(() => Object.keys(window.__fsDB).filter((x) => x.startsWith('feed/ichUid12345_essen-')).length === 2);
    ok(true, 'Schalter „Auch im Feed posten“ postet beim Speichern');
    await p.click(k('tab-feed')); await p.waitForSelector(k('post-ichUid12345_essen-' + e1.id) + ' img.post-bild');
    ok(/Mahlzeit/.test(await p.textContent(k('post-ichUid12345_essen-' + e1.id))) && /Mittagessen/.test(await p.textContent(k('post-ichUid12345_essen-' + e1.id))), 'Feed zeigt die Mahlzeit mit Foto und Kennzeichnung');
    // Vorbereitung für die spätere KI-Schätzung: Makros werden nur angezeigt, wenn sie da sind
    await p.evaluate(() => window.__kb.zeige('essen'));
    ok(!(await p.$('[data-k^="essen-makros-"]')), 'Keine Makros, solange keine geschätzt sind');
    await p.evaluate((id) => window.__kb.essenMakrosSetzen(id, { kcal: 650.4, eiweiss: 45, kohlenhydrate: 70, fett: 18 }), e1.id);
    ok(/650 kcal.*45 g/.test(await p.textContent(k('essen-' + e1.id))), 'Gespeicherte Makros: Kalorien und Eiweiß stehen auf der Zeile');
    await p.click(k('essen-bearbeiten-' + e1.id));
    ok(/Geschätzt: 650 kcal · 45 g Eiweiß/.test(await p.textContent(k('essen-makros-' + e1.id))), 'Die vollen Makros stehen in der Bearbeiten-Ansicht');
    await p.click(k('essen-zu'));
    // ab 3.53: Eiweiß von Hand, Tagesziel 1,6 g/kg (ohne Gewicht 75 kg → 120 g)
    await p.click(k('essen-bearbeiten-' + e2.id)); await p.waitForSelector(k('essen-eiweiss')); await p.click(k('eiweiss-plus-20')); await p.click(k('eiweiss-plus-20'));
    ok((await layout(p)).length === 0, breite + ' px: Eiweißfeld passt ' + JSON.stringify(await layout(p)));
    await p.click(k('essen-speichern')); await p.waitForFunction((id) => (window.__kb.S.db.essen[id].makros || {}).eiweiss === 40, e2.id);
    ok(/85 von 120 g/.test(await p.textContent(k('eiweiss-karte'))) && /40 g/.test(await p.textContent(k('essen-' + e2.id))) && (await layout(p)).length === 0,
      breite + ' px: Eiweiß-Zähler ' + JSON.stringify([await p.textContent(k('eiweiss-karte')), await layout(p)]));
    await p.click(k('essen-bearbeiten-' + e2.id));
    ok(/40 g Eiweiß/.test(await p.textContent(k('essen-makros-' + e2.id))) && !/Geschätzt/.test(await p.textContent(k('essen-makros-' + e2.id))), 'Von Hand eingetragen, nicht als Schätzung markiert');
    await p.click(k('essen-zu'));
    // Anderes Gerät: Foto fehlt im Browser und kommt aus Firestore
    await p.evaluate((id) => new Promise((ok) => { window.__kb.FOTOS.clear(); const r = indexedDB.open('kb-fotos'); r.onsuccess = () => { const tx = r.result.transaction('fotos', 'readwrite'); tx.objectStore('fotos').delete(id); tx.oncomplete = ok; }; }), e1.id);
    await p.evaluate(() => window.__kb.render()); await p.waitForSelector(k('essen-' + e1.id) + ' img.essen-bild');
    ok(true, 'Foto fehlt im Browser: wird aus dem eigenen Dokument geladen');
    // Löschen: Eintrag, Foto online und Post im Feed
    await p.click(k('essen-bearbeiten-' + e1.id)); await p.click(k('essen-loeschen-' + e1.id)); await p.click(k('essen-loeschen-' + e1.id));
    await p.waitForFunction((id) => !window.__fsDB['feed/ichUid12345_essen-' + id] && !window.__fsDB['nutzer/ichUid12345/daten/gym-foto-' + id], e1.id);
    ok(!(await p.$(k('essen-' + e1.id))) && await p.evaluate((id) => window.__kb.S.db.essen[id].weg === true, e1.id), 'Mahlzeit löschen entfernt Eintrag, Foto und Post');
    ok(!fehler.length, breite + ' px: Essen ohne Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.8: Varianten in der Übung wählen statt doppelter Einträge (Fabian: „Scott-Curl und Langhantel-Scott-Curl doppeln sich“)
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await p.click(k('tab-uebungen')); await p.waitForSelector(k('ue-liste')); await p.fill(k('suche'), 'Scott');
    const treffer = await p.evaluate(() => [...document.querySelectorAll('[data-k^="uebung-"]')].map((e) => e.dataset.k));
    ok(treffer.includes('uebung-preacher-curl') && !treffer.some((t) => /barbell-preacher|db-preacher|machine-preacher/.test(t)) && /5 Varianten/.test(await p.textContent(k('uebung-preacher-curl'))),
      'Scott-Curl steht einmal in der Liste, mit 5 Varianten (' + treffer.join(', ') + ')');
    await p.fill(k('suche'), 'Langhantel-Scott');
    ok(await p.locator(k('uebung-preacher-curl')).count() === 1, 'Suche nach einer Variante findet die Übung');
    await p.click(k('uebung-preacher-curl')); await p.selectOption(k('variante-uebung'), 'barbell-preacher-curl');
    ok(/Langhantel/.test(await p.textContent('h1')) && await p.inputValue(k('variante-uebung')) === 'barbell-preacher-curl' && !(await p.$(k('ort-uebung'))), 'In der Übung die Variante als Auswahl wählen, kein Feld Gym/Gerät (ab 3.185)');
    await p.click(k('tab-training')); await vs(p, 'start-push'); await p.waitForSelector(k('ok-0-0'));
    const dazu = async () => { await p.click(k('uebung-dazu')); await p.fill(k('wahl-suche'), 'Scott'); await p.click(k('wahl-preacher-curl')); await p.click(k('wahl-los'));
      return p.evaluate(() => window.__kb.S.aktiv.uebungen.length - 1); };
    const xi = await dazu(); await oeffne(p, xi);
    ok(await p.locator(k('varianten-' + xi) + ' option').count() === 5 && !(await p.$(k('ue-' + xi) + ' ' + k('variante-db-preacher-curl'))), 'Im Training kompakte Auswahl statt Knopfliste (3.17)');
    await p.selectOption(k('varianten-' + xi), 'db-preacher-curl');
    ok(await p.evaluate((i) => window.__kb.S.aktiv.uebungen[i].u, xi) === 'db-preacher-curl' && /Kurzhantel/.test(await p.textContent(k('ue-' + xi))), 'Im Training die Variante wechseln');
    await satz(p, xi, 0, '12', '10'); await beenden(p); await p.click(k('fertig-zu'));
    await p.click(k('tab-training')); await vs(p, 'start-push'); await p.waitForSelector(k('ok-0-0'));
    const xi2 = await dazu();
    ok(await p.evaluate((i) => window.__kb.S.aktiv.uebungen[i].u, xi2) === 'db-preacher-curl', 'Beim nächsten Mal kommt die zuletzt trainierte Variante');
    ok(!fehler.length, 'Varianten: keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.10: KI-Rückmeldung zum Plan (KI-Zentrale nachgestellt)
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light'), anfragen = [];
    await ctx.route('**/.netlify/functions/ki', async (route) => {
      anfragen.push({ body: JSON.parse(route.request().postData() || '{}'), auth: route.request().headers()['authorization'] });
      if (anfragen[anfragen.length - 1].body.was === 'essen') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, essen: true, name: 'Hähnchen mit Reis', kcal: 650, eiweiss: 48, kohlenhydrate: 70, fett: 14, sicher: 'mittel', hinweis: 'Öl ist schwer zu sehen.', zutaten: [{ name: 'Hähnchenbrust, gebraten mit einem sehr langen Namen', g: 150, kcal100: 145, eiweiss100: 30.7, kh100: 0, fett100: 2.4 }, { name: 'Reis', g: 200, kcal100: 117, eiweiss100: 3.3, kh100: 24.8, fett100: 0.3 }] }) });
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, urteil: 'Solider Plan (Pelland u. a. 2026).', gut: ['Jeder Muskel zweimal pro Woche.'],
        aendern: ['Mehr Sätze für den Rücken an Tag 2 (Pelland u. a. 2026).'], studien: [{ nr: 1, name: 'Pelland u. a. 2026', titel: 'Dose Response', autoren: 'Pelland u. a.', jahr: 2026, art: 'Metaanalyse', thema: 'volumen', doi: '10.1/x' }], von: { name: 'GPT-OSS 120B' } }) });
    });
    await p.click(k('tab-training')); await p.click(k('plan-erstellen')); await p.click(k('pw-tage-3')); await p.click(k('plan-mehr'));
    ok(await p.locator(k('ki-plan-anmelden')).count() === 1, 'KI-Rückmeldung: ohne Anmeldung ein Hinweis');
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian', getIdToken: async () => 'test-ausweis' }; K.render(); });
    await p.click(k('ki-plan-fragen')); await p.waitForSelector(k('ki-plan-urteil'));
    const a = anfragen[0];
    ok(a && a.body.was === 'trainingsplan' && a.auth === 'Bearer test-ausweis' && a.body.plan.tage.length === 3 && a.body.plan.tage[0].uebungen.every((x) => x.name && x.saetze >= 1 && x.ziel >= 1)
      && Object.keys(a.body.wochensaetze).includes('Brust') && a.body.optionen.tage === 3 && a.body.sprache === 'de' && await p.getAttribute(k('ki-plan-urteil'), 'translate') === 'no', 'KI-Rückmeldung: Plan mit Tagen, Übungen, Sätzen und Sätzen pro Muskel geht mit Ausweis an die KI-Zentrale');
    ok(/Solider Plan/.test(await p.textContent(k('ki-plan-urteil'))) && /zweimal/.test(await p.textContent(k('ki-plan-gut'))) && /Rücken/.test(await p.textContent(k('ki-plan-aendern')))
      && /Pelland u\. a\. 2026: Dose Response/.test(await p.textContent(k('ki-plan-studien'))) && !/\[S\d/.test(await p.textContent(k('ki-plan'))), 'KI-Rückmeldung: Urteil, Gutes, Vorschläge und Studien');
    await p.click(k('plan-anpassen')); await p.click(k('plan-satz-mehr-0-0'));
    ok(await p.locator(k('ki-plan-urteil')).count() === 0 && await p.locator(k('ki-plan-fragen')).count() === 1, 'Plan geändert: die alte Rückmeldung verschwindet');
    // ab 3.94: Nährwerte einer Mahlzeit aus dem Foto
    await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d'); g.fillStyle = '#c84'; g.fillRect(0, 0, 1200, 900);
      window.__kb.S.dialog = { art: 'essen', zeit: Date.now(), bild: c.toDataURL('image/jpeg', 0.8) }; window.__kb.render(); });
    await p.click(k('essen-ki-los')); await p.waitForSelector(k('essen-ki-ergebnis'));
    const ea = anfragen[anfragen.length - 1];
    ok(ea.body.was === 'essen' && /^data:image\/jpeg;base64,/.test(ea.body.bild) && ea.body.bild.length < 300000 && ea.auth === 'Bearer test-ausweis', 'KI-Makros: Foto geht verkleinert mit Ausweis an die KI');
    ok(await p.inputValue(k('essen-eiweiss')) === '48' && await p.inputValue(k('essen-kcal')) === '650' && await p.inputValue(k('essen-fett')) === '14' && /Hähnchen mit Reis/.test(await p.textContent(k('essen-ki-ergebnis'))) && (await layout(p)).length === 0,
      'KI-Makros: Zahlen stehen in den Feldern ' + JSON.stringify(await layout(p)));
    // ab 3.284: Zutaten mit Gramm, eine Zeile je Zutat, die Summe rechnet sofort mit
    const zz = await p.evaluate(() => [...document.querySelectorAll('[data-k="essen-zutaten"] .zutat')].map((z) => Math.round(z.getBoundingClientRect().height)));
    ok(zz.length === 2 && zz.every((x) => x <= 48) && await p.inputValue(k('zutat-g-1')) === '200' && /234 kcal/.test(await p.textContent(k('zutat-kcal-1'))), 'KI-Makros: Zutatenliste, auch lange Namen in einer Zeile ' + zz);
    await p.fill(k('zutat-g-1'), '100');
    ok(await p.inputValue(k('essen-kcal')) === '335' && await p.inputValue(k('essen-eiweiss')) === '49' && await p.inputValue(k('essen-kh')) === '25' && /117 kcal/.test(await p.textContent(k('zutat-kcal-1'))), 'Menge geändert: Summe rechnet sofort mit ' + await p.inputValue(k('essen-kcal')));
    await p.click(k('essen-portion-2'));
    ok(await p.inputValue(k('zutat-g-1')) === '200' && await p.inputValue(k('essen-kcal')) === '670', 'Portion 2: auch die Gramm verdoppeln sich');
    await p.fill(k('zutat-g-0'), '150');
    ok(await p.inputValue(k('essen-kcal')) === '452' && await p.getAttribute(k('essen-portion-1'), 'aria-pressed') === 'true', 'Danach eine Menge geändert: gilt als eine Portion ' + await p.inputValue(k('essen-kcal')));
    await p.fill(k('zutat-g-0'), '150'); await p.fill(k('zutat-g-1'), '200');
    await p.fill(k('essen-eiweiss'), '48'); await p.fill(k('essen-kh'), '70'); await p.fill(k('essen-fett'), '14');
    await p.fill(k('essen-kcal'), '700'); await p.click(k('essen-speichern'));
    await p.waitForFunction(() => Object.values(window.__kb.S.db.essen).some((e) => e.makros && e.makros.kcal === 700));
    const em = await p.evaluate(() => Object.values(window.__kb.S.db.essen).find((e) => e.makros && e.makros.kcal === 700).makros);
    ok(em.eiweiss === 48 && em.kohlenhydrate === 70 && em.fett === 14 && em.quelle === 'ki' && /Hähnchen/.test(await p.evaluate(() => Object.values(window.__kb.S.db.essen).find((e) => e.makros).notiz || '')), 'KI-Makros: geänderte Zahl wird gespeichert, als Schätzung markiert ' + JSON.stringify(em));
    await p.evaluate(() => window.__kb.zeige('essen')); await p.waitForSelector('[data-k^="essen-summe-"]');
    ok(/700 kcal/.test(await p.textContent(k('eiweiss-karte'))), 'Kalorien heute oben auf der Essensseite (ab 3.105)');
    ok(/700 kcal · 48 g Eiweiß · 70 g Kohlenhydrate · 14 g Fett/.test(await p.textContent('[data-k^="essen-summe-"]')) && (await layout(p)).length === 0, 'Tagessumme im Essens-Tagebuch ' + JSON.stringify(await layout(p)));
    ok(!fehler.length, 'KI-Rückmeldung: keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.17: Wünsche aus Fabians Guide (Suche, Bizepscurl, SZ-Stange, Zurück mit Scrollstelle, Stoppuhr ohne Reserve, Kalender, Muskelkarte, Durchschnittsdauer)
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await p.click(k('tab-uebungen')); await p.waitForSelector(k('ue-liste'));
    const sucht = async (q) => { await p.fill(k('suche'), q); return p.evaluate(() => [...document.querySelectorAll('[data-k="ue-liste"] > .zeile')].map((e) => e.dataset.k.slice(7))); };
    let r = await sucht('plank'); ok(r[0] === 'plank', 'Suche „plank“: Plank steht oben (' + r.slice(0, 3).join(', ') + ')');
    r = await sucht('Preacher Curls'); ok(r[0] === 'preacher-curl', 'Suche „Preacher Curls“ (Mehrzahl) findet den Scott-Curl (' + r.slice(0, 3).join(', ') + ')');
    r = await sucht('bizeps kurzhantel'); ok(r.includes('lh-curls'), 'Suche mit zwei Wörtern in beliebiger Reihenfolge findet den Bizepscurl');
    r = await sucht('Bankdrucken'); ok(r.includes('bankdruecken'), 'Suche ohne Umlaut findet Bankdrücken');
    r = await sucht('Kniebeuhe'); ok(r.some((x) => /kniebeug|squat/.test(x)), 'Suche mit Tippfehler findet Kniebeugen');
    r = await sucht('unterarmstütz'); ok(r.includes('plank'), 'Deutscher Begriff Unterarmstütz findet Plank');
    r = await sucht('curl'); ok(!r.some((x) => /^(kh-curls|kabelcurls|machine-bicep-curl|close-grip-ez-bar-curl|kabelcurl-einarmig)$/.test(x)), 'Bizepscurl-Varianten stehen nicht einzeln in der Liste');
    await p.fill(k('suche'), 'bizepscurl'); await p.click(k('uebung-lh-curls'));
    await p.selectOption(k('variante-uebung'), 'alle'); // ab 3.284: alle Varianten im eigenen Blatt
    const v = await p.evaluate(() => [...document.querySelectorAll('.dialog [data-k^="variante-"]')].map((e) => e.dataset.k.slice(9))); await p.click(k('varianten-zu'));
    ok(['kh-curls', 'kabelcurls', 'machine-bicep-curl', 'close-grip-ez-bar-curl', 'kabelcurl-einarmig', 'ez-bar-curl'].every((x) => v.includes(x)), 'Bizepscurl: alle Varianten zusammen, auch Maschine, SZ eng und Kabel einarmig');
    await p.selectOption(k('variante-uebung'), 'ez-bar-curl');
    ok(await p.evaluate(() => { const K = window.__kb; return K.naechstesGewicht(9, 'sz', 0) >= 10 && K.naechstesGewicht(30, 'sz', 0) === 30 && K.scheibenFuer(20, 'sz').stange === 10; }), 'SZ-Stange: 10 kg statt 20 kg Stange');
    // Zurück: Liste mit Suche und Scrollstelle bleibt
    await p.click(k('zurueck')); await p.fill(k('suche'), ''); await p.click(k('gruppe-Alle'));
    await p.evaluate(() => window.scrollTo(0, 2600)); await p.waitForTimeout(300);
    const y0 = await p.evaluate(() => scrollY), ziel = await p.evaluate(() => { const e = [...document.querySelectorAll('[data-k="ue-liste"] > .zeile')].find((x) => x.getBoundingClientRect().top > 200); return e.dataset.k; });
    await p.click(k(ziel)); await p.waitForSelector('h1'); await p.click(k('zurueck')); await p.waitForTimeout(200);
    ok(Math.abs((await p.evaluate(() => scrollY)) - y0) < 5 && !!(await p.$(k(ziel))), 'Zurück aus der Übung landet an derselben Stelle der Liste (' + y0 + ')');
    // Stoppuhr für Zeitübungen, keine Reserve-Frage
    await p.click(k('tab-training')); if (!(await p.$(k('mob-ham-start')))) { if (await p.$(k('mobility-auf'))) await p.click(k('mobility-auf')); else await p.evaluate(() => { window.__kb.S.dialog = { art: 'karte', was: 'mobility' }; window.__kb.render(); }); } await p.click(k('mob-ham-start')); await p.waitForSelector(k('stoppuhr-0-0'));
    await p.click(k('stoppuhr-0-0')); await p.waitForTimeout(1200); ok(/0:0[1-2]/.test(await p.textContent(k('stoppuhr-zeit'))), 'Stoppuhr läuft');
    await p.click(k('stoppuhr-0-0'));
    ok(await p.evaluate(() => { const s = window.__kb.S.aktiv.uebungen[0].saetze[0]; return s.ok && s.wdh >= 1 && s.wdh <= 3; }) && !(await p.$(k('reserve-0-0'))), 'Stopp trägt die Sekunden ein, hakt ab und fragt nicht nach Reserve');
    await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.zeige('training'); });
    // Durchschnittsdauer, Kalender, Muskelkarte
    await p.evaluate(() => { const K = window.__kb, monat = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime(), s0 = (i) => Math.max(monat + i, Date.now() - i * 3600000); /* im laufenden Monat bleiben, sonst zeigt der Kalender nichts */ for (const [i, min] of [[1, 50], [2, 70]]) { const id = 'dz' + i; K.S.db.trainings[id] = { id, name: 'Push', vorlage: 'start-push', start: s0(i), ende: s0(i) + min * 60000, t: 1, uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }, { kg: 60, wdh: 8, art: 'n', ok: true }] }] }; } K.zeige('training'); });
    ok(/im Schnitt 1 h 00 min/.test(await p.textContent(k('vorlage-start-push'))), 'Vorlage zeigt die durchschnittliche Dauer');
    await p.click(k('tab-fortschritt')); await p.click(k('fs-verlauf')); await p.waitForSelector(k('kalender'));
    const tage = await p.locator('.kal-tag.an').count();
    ok(tage >= 1 && /Trainingstag/.test(await p.textContent(k('kal-zahl'))), 'Kalender markiert Trainingstage (' + tage + ')');
    await p.click(k('kal-zurueck')); await p.click(k('kal-vor'));
    await p.click(k('fs-muskeln'));
    ok(await p.locator('.muskelkarte .muskel-form.stufe-0').count() > 5 && await p.locator('.muskelkarte [data-m="brust"]:not(.stufe-0)').count() === 2, 'Muskelkarte färbt trainierte Muskeln');
    ok((await layout(p)).length === 0, 'Fortschritt mit Kalender und Muskelkarte: Layout ok ' + (await layout(p)).join(', '));
    await p.screenshot({ path: '/tmp/kb-fortschritt.png', fullPage: true });
    // Plan: getauschte Übung bleibt beim Wechsel der Tage
    await p.click(k('tab-training')); await p.click(k('plan-erstellen')); await p.click(k('pw-tage-3'));
    const brust = await p.evaluate(() => window.__kb.S.planEntwurf.plan.tage[0].uebungen.findIndex((x) => /bank|brust/.test(x.u) || x.u === 'kh-schraeg'));
    const vorher = await p.textContent(k('plan-tausch-0-' + brust));
    await p.click(k('plan-tausch-0-' + brust)); await p.fill(k('wahl-suche'), 'Dips'); await p.click('[data-k^="wahl-dips"]');
    const neuName = await p.textContent(k('plan-tausch-0-' + brust));
    await p.click(k('pw-tage-4')); await p.click(k('pw-tage-3'));
    ok(neuName !== vorher && await p.textContent(k('plan-tausch-0-' + brust)) === neuName && !!(await p.$(k('plan-tausch-hinweis'))), 'Plan: Tausch bleibt nach Wechsel von 3 auf 4 und zurück auf 3 Tage (' + vorher + ' → ' + neuName + ')');
    // Studien: Knopf klappt wirklich auf und zu, Frag die Studien, Englisch
    await ctx.route('**/.netlify/functions/ki', (route) => { const b = JSON.parse(route.request().postData() || '{}');
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b.was === 'studienfrage' ? { ok: true, antwort: 'Beides geht, wenn du nah ans Muskelversagen trainierst (Schoenfeld 2017).', studien: [{ nr: 1, name: 'Schoenfeld 2017', titel: 'Original title 27433992', autoren: 'Schoenfeld BJ', jahr: 2017, pmid: '27433992' }] } : { ok: false }) }); });
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-studien')); await p.waitForSelector(k('studie-27433992'));
    ok(!(await p.isVisible(k('studie-text-27433992'))), 'Studie: Text erst nach dem Antippen sichtbar');
    await p.click(k('studie-mehr-27433992')); ok(await p.isVisible(k('studie-text-27433992')), '„Ergebnis und Tipp lesen“ klappt auf');
    // ab 3.278: „Frag die Studien“ als Symbol oben rechts statt schwebendem Punkt, öffnet das Blatt
    ok(!(await p.$('.ki-punkt')), 'Kein schwebender KI-Knopf mehr (ab 3.278)');
    for (const tab of ['tab-fortschritt', 'tab-feed', 'tab-uebungen', 'tab-training']) { await p.click(k(tab)); ok(await p.isVisible(k('fragen')), 'Symbol „Fragen“ oben rechts: ' + tab); }
    await p.click(k('fragen')); await p.waitForSelector(k('dialog-ki'));
    ok(await p.evaluate(() => document.documentElement.classList.contains('gesperrt') && getComputedStyle(document.documentElement).overflow === 'hidden' && getComputedStyle(document.body).position !== 'fixed'
      && Math.abs(document.querySelector('.unten').getBoundingClientRect().bottom - innerHeight) < 2), 'KI offen: Seite dahinter steht fest, Reiterleiste bleibt unten (3.28)');
    ok(await p.locator(k('studien-ki-anmelden')).count() === 1, 'Frag die Studien: ohne Anmeldung ein Hinweis');
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian', getIdToken: async () => 'x' }; K.render(); });
    await p.fill(k('studien-frage'), '8 oder 15 Wiederholungen?'); await p.click(k('studien-fragen')); await p.waitForSelector(k('studien-antwort-0'));
    ok(/Schoenfeld 2017/.test(await p.textContent(k('studien-antwort-0'))) && !/\[S\d/.test(await p.textContent(k('studien-antwort-0'))), 'Frag die Studien: Beleg beim Namen');
    await p.click(k('dialog-zu')); ok(!(await p.$(k('dialog-ki'))), 'KI-Blatt schließt');
    await p.evaluate(() => window.__kb.zeige('studien'));
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = null; K.S.db.einst.sprache = 'en'; const e = K.S.studien.eintraege[0]; e.en = { kurz: 'More sets bring more growth.', ergebnis: 'Fifteen studies.', praxis: 'Add sets slowly.', grenzen: 'Mostly young men.' }; K.render(); });
    ok(/Add sets slowly/.test(await p.textContent(k('studie-27433992'))) && /More sets/.test(await p.textContent(k('studie-27433992'))), 'Englisch: Studie mit englischem Tipp');
    // 3.19: bekannte Namen (Plank bleibt auf Englisch Plank, Preacher Curl auf Deutsch), Freunde im Reiter mit dem Feed
    await p.click(k('tab-uebungen')); await p.fill(k('suche'), 'plank'); await p.waitForTimeout(200);
    const planks = await p.textContent('main');
    ok(/Plank/.test(planks) && !/Workoutk|Resistance Banded/.test(planks), 'Englisch: Plank heißt Plank (nicht „Workoutk“)');
    await p.evaluate(() => { const K = window.__kb; K.S.db.einst.sprache = 'de'; K.render(); });
    // ab 3.136: Suche nach Muskel
    await p.fill(k('suche'), 'hintere schulter'); await p.waitForTimeout(200); ok(/Butterfly|Fliegende|Face|Reverse/i.test(await p.textContent(k('ue-liste'))), 'Suche „hintere Schulter“ findet Übungen nach Muskel');
    await p.fill(k('suche'), 'scott'); await p.waitForTimeout(200);
    ok(/Preacher Curl/.test(await p.textContent('main')) && !/Scott-Curl/.test(await p.textContent('main')), 'Deutsch: Preacher Curl statt Scott-Curl, Suche nach Scott findet ihn');
    await p.click(k('tab-fortschritt')); ok(!(await p.$(k('fs-freunde'))), 'Fortschritt ohne Freunde');
    await p.click(k('tab-feed')); ok(!!(await p.$(k('feed-liste')) || await p.$(k('feed-zu-mehr'))) && !(await p.$(k('fs-freunde'))), 'Reiter Freunde mit Leiste und Feed, ohne „Aktivität“ (3.26)');
    // 3.21: eigenes Training mit Sternen bewerten
    const sterne = await p.evaluate(async () => { const K = window.__kb, S = K.S, t0 = Date.now() - 7200000; S.db.trainings.st1 = { id: 'st1', start: t0, ende: t0 + 3600000, t: t0, name: 'Push', uebungen: [] };
      S.dialog = { art: 'fertig', id: 'st1' }; K.render(); document.querySelector('[data-k="sterne-st1"] [data-k="stern-4"]').click(); await new Promise((r) => setTimeout(r, 50));
      const a = S.db.trainings.st1.sterne; S.dialog = null; K.zeige('verlauf'); await new Promise((r) => setTimeout(r, 50));
      const txt = (document.querySelector('[data-k="sterne-text-st1"]') || {}).textContent; delete S.db.trainings.st1; K.render(); return [a, txt]; });
    ok(sterne[0] === 4 && sterne[1] === '★★★★☆', 'Training mit 4 Sternen bewertet, im Verlauf sichtbar (' + JSON.stringify(sterne) + ')');
    // 3.20: KI als Chat (Frage als Blase, Feld leer), Farbe und Erscheinungsbild, Tastatur bleibt offen, Wiederholungsvorschlag je Satz
    await p.click(k('fragen')); await p.waitForSelector(k('dialog-ki'));
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian', getIdToken: async () => 'x' }; K.S.kiFragen = []; K.render(); });
    ok(!!(await p.$('.ki-leer .ki-chip')), 'KI-Chat: leer mit Vorschlägen');
    await p.fill(k('studien-frage'), 'Wie lange Pause?'); await p.press(k('studien-frage'), 'Enter'); await p.waitForSelector(k('studien-antwort-0'));
    ok(await p.locator('.ki-blase.ich').count() === 1 && await p.inputValue(k('studien-frage')) === '', 'KI-Chat: Frage als Blase, Eingabefeld wieder leer');
    const blatt = await p.evaluate(() => { const d = document.querySelector('[data-k="dialog-ki"]').getBoundingClientRect(), f = document.querySelector('.ki-fuss').getBoundingClientRect(); return { h: d.height / innerHeight, unten: d.bottom - f.bottom }; });
    ok(blatt.h > 0.4 && blatt.h < 0.72 && Math.abs(blatt.unten) < 2, 'KI-Chat: Popout, nicht ganzes Fenster, Eingabe unten im Popout (' + blatt.h.toFixed(2) + ')');
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = null; K.S.dialog = null; K.render(); });
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-einstellungen')); await p.click(k('einst-aussehen')); await p.click(k('farbe-pink')); await p.click(k('modus-dunkel'));
    const aussehen = await p.evaluate(() => [document.documentElement.dataset.farbe, document.documentElement.dataset.modus, getComputedStyle(document.documentElement).getPropertyValue('--papier').trim()]);
    ok(aussehen[0] === 'pink' && aussehen[1] === 'dunkel' && /0F1114/i.test(aussehen[2]), 'Farbe Pink und Dunkel fest eingestellt (' + aussehen.join(', ') + ')');
    await p.click(k('farbe-blau')); await p.click(k('modus-auto'));
    ok(await p.evaluate(() => !document.documentElement.dataset.farbe && !document.documentElement.dataset.modus), 'Farbe und Erscheinungsbild zurück auf Standard');
    const leise = await p.evaluate(async () => { const K = window.__kb, i = document.createElement('input'); document.querySelector('#app main, #app').appendChild(i); i.focus(); K.renderLeise(); const blieb = document.activeElement === i && i.isConnected; i.blur(); await new Promise((r) => setTimeout(r, 300)); return [blieb, !i.isConnected, K.S.renderWartet, K.S.renderNachFinger, K.S.ansicht]; });
    ok(leise[0] && leise[1], 'Tastatur: Hintergrund-Aktualisierung wartet, bis man fertig getippt hat ' + JSON.stringify(leise));
    const vs = await p.evaluate(() => { const K = window.__kb, S = K.S, t0 = Date.now() - 60000;
      S.db.trainings.vt1 = { id: 'vt1', start: t0, ende: t0 + 3600000, t: t0, uebungen: [{ u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 60, wdh: 10, ok: true }, { kg: 60, wdh: 9, ok: true }, { kg: 60, wdh: 12, ok: true }] }] };
      const x = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 60, wdh: 11, ok: true }, {}, {}] }, v0 = K.vorschlag({ ...x, saetze: [{}, {}, {}] }, 0), v1 = K.vorschlag(x, 1), v2 = K.vorschlag(x, 2), e = K.empfehlung(x);
      delete S.db.trainings.vt1; return { v0: [v0.kg, v0.wdh], v1: [v1.kg, v1.wdh], v2: [v2.kg, v2.wdh], q: e && e.quelle }; });
    ok(vs.v0.join() === '60,11' && vs.v1.join() === '60,10' && vs.v2.join() === '60,12' && vs.q === 'Plotkin u. a. 2022', 'Vorschlag je Satz: letztes Mal 10, 9, 12 → heute 11, 10, 12 bei 60 kg (' + JSON.stringify(vs) + ')');
    const sync = await p.evaluate(async () => { const K = window.__kb, S = K.S, altFs = K.FB.fs, altDb = K.FB.db, gelesen = [], D = {};
      K.FB.db = {}; K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), getDoc: async (r) => { gelesen.push(r.pfad.split('gym-')[1]); return { exists: () => !!D[r.pfad], data: () => D[r.pfad] }; }, setDoc: async (r, v) => { D[r.pfad] = JSON.parse(JSON.stringify(v)); } }; window.__wolke(K.FB.fs);
      S.nutzer = { uid: 'syncUid', getIdToken: async () => 'x' }; S.mt = {}; S.sync = 'aus';
      const alt = Date.now() - 400 * 86400000; S.db.trainings.alt1 = { id: 'alt1', start: alt, ende: alt + 1, t: alt, uebungen: [] };
      await K.abgleich(); const erst = gelesen.length; gelesen.length = 0;
      await K.abgleich(); const zweit = gelesen.slice(); gelesen.length = 0;
      const m = Object.keys(D).find((k) => /t-/.test(k) && !k.endsWith(new Date().toISOString().slice(0, 7))); D[m].trainings.fremd = { id: 'fremd', start: alt + 5, ende: alt + 6, t: Date.now(), uebungen: [] }; D[m].t = Date.now(); D['nutzer/syncUid/daten/gym-stamm'].mt[m.split('gym-')[1].slice(2)] = D[m].t;
      await K.abgleich(); const dritt = gelesen.slice(), da = !!S.db.trainings.fremd;
      delete S.db.trainings.alt1; delete S.db.trainings.fremd; K.FB.fs = altFs; K.FB.db = altDb; S.nutzer = null; S.sync = 'aus'; S.offen.clear(); S.mt = {};
      return { erst, zweit, dritt, da }; });
    ok(sync.erst >= 2 && !sync.zweit.some((x) => x.startsWith('t-' + new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 7))) && sync.dritt.length === sync.zweit.length + 1 && sync.da, 'Weniger neu laden: unveränderte Monate werden nicht erneut geholt, geänderte schon (' + JSON.stringify(sync) + ')');
    ok(!fehler.length, '3.17: keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    // ab 3.106: Verlauf lädt nach; ab 3.138 ohne Suchfeld (Fabian)
    await p.evaluate(() => { const S = window.__kb.S, n = Date.now(); for (let i = 0; i < 40; i++) { const st = n - (i + 2) * 864e5; S.db.trainings['vs' + i] = { id: 'vs' + i, t: st, start: st, ende: st + 36e5, name: i % 2 ? 'Oberkörper' : 'Beine', uebungen: [{ u: i % 2 ? 'bankdruecken' : 'kniebeugen', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }] }] }; } window.__kb.zeige('verlauf'); });
    await p.waitForSelector(k('verlauf-zahl'));
    ok(await p.locator('.verlauf-karte').count() <= 31, 'Verlauf lädt erst 30 Trainings (ab 3.106)');
    ok(!(await p.$(k('verlauf-suche'))) && (await layout(p)).length === 0, 'Verlauf ohne Suchfeld (ab 3.138)');
    await p.evaluate(() => { const S = window.__kb.S; for (let i = 0; i < 40; i++) delete S.db.trainings['vs' + i]; });
    await ctx.close();
  }
  {
    const { ctx, p } = await neueSeite(b, 1280, 'light');
    await p.click(k('tab-uebungen')); await p.waitForSelector(k('ue-liste'));
    ok(await p.evaluate(() => [...document.querySelectorAll('.chips button')].every((e) => { const r = e.getBoundingClientRect(); return r.right <= innerWidth && r.left >= 0; })), '1280 px: alle Muskelgruppen ohne Wischen anklickbar');
    await ctx.close();
  }
  // ab 3.32/3.33 (Nachtschicht): Haftnotiz, Kraftrechner, Stagnation
  for (const [breite, schema] of [[360, 'dark'], [390, 'light']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema);
    await p.evaluate(() => { const S = window.__kb.S, T = 864e5, n = Date.now();
      S.db.einst.aus = ['monat']; // in den ersten sieben Tagen eines Monats stünde sonst der Rückblick statt der Sicherungs-Karte da
      for (let i = 0; i < 7; i++) { const st = n - (40 - i * 5) * T; S.db.trainings['ex' + i] = { id: 'ex' + i, t: st, start: st, ende: st + 3600e3, name: 'Push', uebungen: [{ u: 'bankdruecken', saetze: [{ kg: i < 2 ? 60 + i * 5 : 70, wdh: 8, art: 'n', ok: true }] }] }; } });
    await p.evaluate(() => { localStorage.removeItem('kb-neu-gesehen'); window.__kb.render(); }); // wie jemand, der schon länger dabei ist (3.159)
    ok(/0\/3/.test(await p.textContent(k('woche'))) && await p.locator('.tag-punkt').count() === 7, breite + ' px: Wochenzeile mit Ring und sieben Tagen');
    await p.click(k('neu-zeile'));
    ok(!!(await p.$(k('neu-karte'))) && (await layout(p)).length === 0, breite + ' px: Karte „Neu im Kraftbuch“ bei vorhandenen Trainings');
    ok(await p.locator('.neu-liste li').count() === 3, breite + ' px: Neu-Karte zeigt erst 3 Punkte'); ok(!(await p.$(k('neu-alle'))), breite + ' px: mehr gibt es nicht aufzuklappen');
    await p.click(k('neu-ok'));
    ok(!(await p.$(k('neu-karte'))) && await p.evaluate(() => window.__kb.S.db.einst.neuGesehen) === '3.261', breite + ' px: „Verstanden“ blendet die Neuigkeiten dauerhaft aus');
    await p.evaluate(() => window.__kb.zeige('uebung', { id: 'bankdruecken' })); await p.waitForSelector(k('anleitung-auf'));
    ok(!(await p.$(k('anleitung'))) && !!(await p.$(k('clip'))) && await p.getAttribute('h1 + p .muskel-chip, .kopf .muskel-chip', 'class') !== null, breite + ' px: Übung schon trainiert: Bewegung oben, Anleitung eingeklappt, Gruppe im Akzent-Chip (ab 3.185)');
    ok(await p.evaluate(() => { const y = (s) => document.querySelector(s).getBoundingClientRect().top; return y('.rekorde') < y('[data-k="anleitung-auf"]'); }), breite + ' px: Bestwerte stehen vor der Anleitung');
    await p.click(k('anleitung-auf')); await p.waitForSelector(k('anleitung')); ok(await p.locator('[data-k="anleitung"] ol li').count() > 2 && !!(await p.$(k('clip'))) && !!(await p.$(k('muskeln'))) && (await layout(p)).length === 0, breite + ' px: Ein Tipp zeigt Bewegung, ganze Anleitung und Muskeln');
    for (const id of ['schraeg-brustpresse', 'pullover-maschine', 'belt-squat', 'pendulum-squat']) { // ab 3.241: ohne Bild, aber mit Anleitung
      await p.evaluate((id) => window.__kb.zeige('uebung', { id }), id); await p.waitForSelector(k('anleitung'));
      ok(await p.locator('[data-k="anleitung"] ol li').count() >= 4 && (await layout(p)).length === 0, breite + ' px: ' + id + ' hat eine Anleitung'); }
    await p.evaluate(() => window.__kb.zeige('training'));
    ok(!(await p.$(k('erholung-auf'))), breite + ' px: ohne Training in den letzten Tagen keine Erholungs-Karte');
    await hinweis(p);
    ok(/7 Trainings liegen nur auf diesem Handy/.test(await p.textContent(k('sicherung-karte'))) && (await layout(p)).length === 0, breite + ' px: Erinnerung an eine Sicherung ohne Anmeldung');
    const [sich] = await Promise.all([p.waitForEvent('download'), p.click(k('sicherung-datei'))]);
    await p.evaluate(() => { delete window.__kb.S.db.einst.aus; });
    ok(/Sicherung/.test(sich.suggestedFilename()) && !(await p.$(k('sicherung-karte'))), breite + ' px: Sicherung als Datei, Karte weg');
    await p.evaluate(() => { const S = window.__kb.S, n = Date.now(); S.db.trainings.er1 = { id: 'er1', t: n, start: n - 3 * 36e5, ende: n - 2 * 36e5, name: 'Beine', uebungen: [{ u: 'kniebeugen', saetze: [1, 2, 3, 4].map(() => ({ kg: 60, wdh: 8, art: 'n', ok: true })) }] }; window.__kb.render(); });
    await p.click(k('erholung-auf'));
    ok(!!(await p.$(k('erholt-quad'))) && /Tage| h$/.test(await p.textContent(k('erholt-quad'))) && (await layout(p)).length === 0, breite + ' px: Erholung zeigt den vorderen Oberschenkel nach Kniebeugen vor 2 Stunden');
    await p.click(k('karte-zu'));
    await p.evaluate(() => { delete window.__kb.S.db.trainings.er1; window.__kb.render(); });
    await p.click(k('wochenziel'));
    await p.click(k('ziel-4')); await p.click(k('wochenziel-zu'));
    ok(/\/4/.test(await p.textContent(k('woche'))) && await p.evaluate(() => window.__kb.S.db.einst.wochenziel) === 4 && (await layout(p)).length === 0, breite + ' px: Wochenziel änderbar und gespeichert, Startseite passt ' + JSON.stringify(await layout(p)));
    // ab 3.75: fertige Vorlagen
    await p.click(k('vorlagen-bib')); await p.waitForSelector(k('bib-zuhause'));
    ok(!/Unbekannt/.test(await p.textContent(k('bibliothek'))) && (await layout(p)).length === 0, breite + ' px: Fertige Vorlagen ohne unbekannte Übungen ' + JSON.stringify(await layout(p)));
    await p.click(k('bib-zuhause'));
    const bibV = await p.evaluate(() => Object.values(window.__kb.S.db.vorlagen).find((v) => v.name === 'Zuhause mit Kurzhanteln'));
    ok(bibV && bibV.uebungen.length === 6 && bibV.uebungen[0].u === 'goblet' && bibV.uebungen[0].ziel > 0, breite + ' px: Fertige Vorlage übernommen');
    await p.evaluate((id) => { delete window.__kb.S.db.vorlagen[id]; window.__kb.render(); }, bibV.id);
    if (!(await p.$(k('bib-kraft-a')))) await p.click(k('vorlagen-bib'));
    await p.click(k('bib-kraft-a'));
    const bib5 = await p.evaluate(() => Object.values(window.__kb.S.db.vorlagen).find((v) => v.name === 'Kraft 5×5 A'));
    ok(bib5 && bib5.uebungen.every((x) => x.saetze === 5 && x.ziel === 5), breite + ' px: Vorlage Kraft 5×5 mit 5 Wiederholungen ' + JSON.stringify(bib5 && bib5.uebungen));
    await p.evaluate((id) => { delete window.__kb.S.db.vorlagen[id]; window.__kb.S.bibAuf = false; window.__kb.render(); }, bib5.id);
    // ab 3.95: bekannte Programme legen alle Tage an
    await p.click(k('vorlagen-bib')); await p.waitForSelector(k('prog-gzclp'));
    ok((await layout(p)).length === 0, breite + ' px: Programme in der Bibliothek passen ' + JSON.stringify(await layout(p)));
    await p.click(k('prog-gzclp'));
    await p.evaluate(() => { const P = window.__kb.S.db.plan; if (P && !P.weg) window.__kb.zeige('vorlagen'); });
    { const fs = await p.evaluate(() => [...document.querySelectorAll('.kachel.vorlage, .kachel.held[data-k="naechstes"]')].filter((e) => !e.closest('[data-k="mobility"]')).map((e) => (e.className.match(/farbe-(\d)/) || [])[1]));
      const leisten = await p.evaluate(() => [...document.querySelectorAll('.kachel.vorlage, .kachel.held')].filter((e) => !e.closest('[data-k="mobility"]')).map((e) => getComputedStyle(e, '::after').backgroundColor));
      const akzent = await p.evaluate(() => getComputedStyle(document.querySelector('[data-k^="vorlage-bearbeiten-"]')).color);
      ok(fs.length >= 2 && leisten.every((c) => c === akzent), breite + ' px: alle Vorlagen im Akzentton wie „Bearbeiten“ (ab 3.99) ' + JSON.stringify([...new Set(leisten)]) + ' ' + akzent); }
    const gz = await p.evaluate(() => Object.values(window.__kb.S.db.vorlagen).filter((v) => /^GZCLP/.test(v.name)));
    ok(gz.length === 4 && gz.find((v) => v.name === 'GZCLP A1').uebungen.map((x) => x.saetze + 'x' + x.ziel).join() === '5x3,3x10,3x15', breite + ' px: GZCLP legt 4 Vorlagen mit T1 5×3, T2 3×10, T3 3×15 an');
    const gzPlan = await p.evaluate(() => { const P = window.__kb.S.db.plan; return P && !P.weg ? { name: P.name, n: P.tage.length, vorher: P.t } : null; });
    const hatteKeinenPlan = gzPlan && gzPlan.name === 'GZCLP';
    await p.evaluate(() => window.__kb.zeige('training'));
    if (hatteKeinenPlan) { await p.waitForSelector(k('naechstes')); ok(/GZCLP A1/.test(await p.textContent(k('naechstes'))) && gzPlan.n === 4 && (await layout(p)).length === 0, breite + ' px: Ohne eigenen Plan wird GZCLP der Plan, A1 ist als Nächstes dran'); }
    else ok(gz.every((v) => !v.plan), breite + ' px: Mit eigenem Plan bleibt der Plan, GZCLP kommt nur zu den Vorlagen');
    await p.evaluate(([ids, weg]) => { const S = window.__kb.S; for (const id of ids) delete S.db.vorlagen[id]; if (weg) delete S.db.plan; window.__kb.render(); }, [gz.map((v) => v.id), hatteKeinenPlan]);
    // ab 3.71: wenig Zeit
    const voll = await p.evaluate(() => window.__kb.S.db.vorlagen['start-push'].uebungen.reduce((a, x) => a + (x.saetze || 3), 0));
    await p.click(k('kurz-start-push')); await p.waitForSelector(k('kurz-30-start-push'));
    ok((await layout(p)).length === 0, breite + ' px: Auswahl „Wenig Zeit“ passt ' + JSON.stringify(await layout(p)));
    await p.click(k('kurz-30-start-push')); await p.waitForSelector(k('ok-0-0'));
    const kurz = await p.evaluate(() => { const A = window.__kb.S.aktiv; return { kurz: A.kurz, n: A.uebungen.reduce((a, x) => a + x.saetze.length, 0), sek: A.uebungen.reduce((a, x) => a + x.saetze.length * (45 + (x.pause || 90)), 0) }; });
    ok(kurz.kurz === 30 && kurz.n < voll, breite + ' px: 30-Minuten-Fassung mit ' + kurz.n + ' statt ' + voll + ' Sätzen');
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.zeige('training'); });
    // ab 3.54: leichte Woche halbiert die Arbeitssätze, erster Satz etwa 10 Prozent leichter, Plan bleibt unverändert
    const saetzeNormal = await p.evaluate(() => (window.__kb.S.db.vorlagen['start-push'].uebungen[0].saetze || 3));
    await p.evaluate(() => { const E = window.__kb.S.db.einst; E.leicht = { ab: Date.now(), bis: Date.now() + 7 * 864e5 }; window.__kb.render(); });
    ok(/Noch 7 Tage/.test(await p.textContent(k('leicht-karte'))) && (await layout(p)).length === 0, breite + ' px: Karte „Leichte Woche“ auf der Startseite');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('[data-k="leicht-karte"]')).flexDirection) === 'row', breite + ' px: Karte „Leichte Woche“ steht in einer Zeile'); // ab 3.254
    await vs(p, 'start-push'); await p.waitForSelector(k('leicht-band'));
    const leichtKg = Number((await p.getAttribute(k('kg-0-0'), 'placeholder')).replace(',', '.')), leichtN = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.filter((s) => s.art !== 'w').length);
    ok(leichtN === Math.ceil(saetzeNormal / 2) && leichtKg > 0 && leichtKg < 70 && (await layout(p)).length === 0, breite + ' px: Leichte Woche: ' + leichtN + ' statt ' + saetzeNormal + ' Sätze, Vorschlag ' + leichtKg + ' statt 70 kg');
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.zeige('training'); });
    await p.click(k('leicht-ende')); ok(!(await p.$(k('leicht-karte'))) && await p.evaluate(() => window.__kb.S.db.einst.leicht.bis < Date.now()), breite + ' px: Leichte Woche beenden');
    await vs(p, 'start-push'); await p.waitForSelector(k('ok-0-0'));
    ok(!(await p.$(k('notiz-0-zettel'))) && !!(await p.$(k('notiz-0-knopf'))), breite + ' px: Notiz ist zu, das Symbol ist da');
    await p.click(k('beenden')); await p.click(k('tr-notiz-knopf')); await p.fill(k('tr-notiz'), 'Schulter etwas müde');
    ok(await p.evaluate(() => window.__kb.S.aktiv.notiz) === 'Schulter etwas müde' && (await layout(p)).length === 0, breite + ' px: Notiz zum Training im laufenden Training');
    await p.click(k('beenden-nein'));
    // ab 3.180: die Notiz vom letzten Training derselben Vorlage steht oben, bis man sie schließt
    await p.evaluate(() => { const K = window.__kb; K.S.db.trainings['alt-notiz'] = { id: 'alt-notiz', name: 'Push', vorlage: 'start-push', start: Date.now() - 864e5, ende: Date.now() - 864e5 + 36e5, t: 1, notiz: 'Heute nur leicht <b>', uebungen: [] }; K.render(); });
    ok(/Notiz vom .*Heute nur leicht <b>/.test(await p.textContent(k('notiz-alt'))) && (await layout(p)).length === 0, breite + ' px: Notiz vom letzten Mal steht oben');
    await p.click(k('notiz-alt-zu')); ok(!(await p.$(k('notiz-alt'))), breite + ' px: Notiz vom letzten Mal schließbar');
    await p.evaluate(() => { delete window.__kb.S.db.trainings['alt-notiz']; window.__kb.render(); });
    // ab 3.182: feste Notiz der Vorlage steht in jedem Training, geht beim Teilen per Link mit
    await p.evaluate(() => { const K = window.__kb; K.S.db.vorlagen['start-push'].notiz = 'Erst Schultern aufwärmen'; K.S.db.trainings['alt-notiz'] = { id: 'alt-notiz', name: 'Push', vorlage: 'start-push', start: Date.now() - 864e5, ende: Date.now() - 864e5 + 36e5, t: 1, notiz: 'Erst Schultern aufwärmen', uebungen: [] }; K.render(); });
    ok(/Jedes Mal: Erst Schultern aufwärmen/.test(await p.textContent(k('notiz-vorlage'))) && !(await p.$(k('notiz-alt'))) && (await layout(p)).length === 0, breite + ' px: Notiz der Vorlage steht oben, gleiche vom letzten Mal nicht doppelt');
    const geteilt = await p.evaluate(async () => { const K = window.__kb, g = await K.teilLesen(await K.teilenLink(K.teilPaket('v', 'Push', [{ ...K.S.db.vorlagen['start-push'], notiz: 'Zeile 1\nZeile 2 <b>' }]))); return g.tage[0].notiz; });
    ok(geteilt === 'Zeile 1\nZeile 2 <b>', breite + ' px: Notiz der Vorlage geht beim Teilen per Link mit');
    await p.evaluate(() => { const K = window.__kb; delete K.S.db.trainings['alt-notiz']; delete K.S.db.vorlagen['start-push'].notiz; K.zeige('vorlage', { id: 'start-push' }); });
    await p.click(k('v-notiz-knopf')); await p.fill(k('v-notiz'), 'Bank Stufe 2');
    ok(await p.evaluate(() => window.__kb.S.db.vorlagen['start-push'].notiz) === 'Bank Stufe 2' && (await layout(p)).length === 0, breite + ' px: Notiz im Vorlagen-Editor eintragen');
    await p.evaluate(() => { const K = window.__kb; delete K.S.db.vorlagen['start-push'].notiz; K.S.vNotizAuf = null; K.zeige('training'); });
    await p.click(k('notiz-0-knopf')); await p.waitForSelector(k('notiz-0-zettel'));
    await p.fill(k('notiz-0'), 'Bank auf Stufe 3');
    ok((await layout(p)).length === 0 && !/Sitzposition/.test(await p.getAttribute(k('notiz-0'), 'placeholder')), breite + ' px: Haftnotiz offen, passt, kein Sitzpositions-Beispiel ' + JSON.stringify(await layout(p)));
    await p.click(k('notiz-0-zu'));
    await p.click(k('ok-0-0')); await p.waitForSelector(k('timer'));
    ok(!(await p.$(k('timer-naechst'))) && (await layout(p)).length === 0, breite + ' px: Pausenleiste passt, kein „Als Nächstes“ bei derselben Übung');
    await p.evaluate(() => { window.__kb.S.timer = null; window.__kb.S.rirFrage = null; window.__kb.render(); });
    ok(!(await p.$(k('notiz-0-zettel'))) && await p.evaluate(() => !document.querySelector('[data-k="notiz-0-knopf"]') && !!document.querySelector('[data-k="notiz-0-streifen"]')) && await p.evaluate(() => window.__kb.S.db.notizen[window.__kb.S.aktiv.uebungen[0].u].text) === 'Bank auf Stufe 3', breite + ' px: Notiz zugeklappt, bleibt gespeichert, Symbol markiert');
    ok(/Bank auf Stufe 3/.test(await p.textContent('.notiz-streifen')), breite + ' px: vorhandene Notiz steht als Streifen auf der Karte (3.161)');
    // ab 3.249 (Fabian): schlicht, Klebezettel nur auf Wunsch
    const notizBild = () => p.evaluate(() => getComputedStyle(document.querySelector('.notiz-streifen')).backgroundImage);
    ok(await notizBild() === 'none', breite + ' px: Notiz ist schlicht');
    await p.evaluate(() => { const K = window.__kb; K.S.db.einst.notizStil = 'zettel'; K.render(); });
    ok(/gradient/.test(await notizBild()), breite + ' px: Einstellung Klebezettel bringt den gelben Zettel zurück');
    await p.evaluate(() => { const K = window.__kb; delete K.S.db.einst.notizStil; K.render(); });
    await p.click('.notiz-streifen'); await p.waitForSelector(k('notiz-0-zettel')); ok(await p.inputValue(k('notiz-0')) === 'Bank auf Stufe 3' && (await layout(p)).length === 0, breite + ' px: Streifen antippen öffnet den Zettel');
    await p.click(k('notiz-0-zu'));
    await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.zeige('uebung', { id: 'bankdruecken' }); }); await p.click(k('kraftrechner-auf')); await p.click(k('ziel-auf')); await p.click(k('stagnation-auf'));
    const rechner = await p.textContent(k('kraftrechner'));
    await p.fill(k('ziel-kg'), '100'); await p.click(k('ziel-setzen')); await p.waitForSelector(k('ziel-aendern'));
    ok(await p.evaluate(() => window.__kb.S.db.einst.ziele.bankdruecken) === 100 && /Ziel: 100 kg/.test(await p.textContent(k('ziel'))) && /stagniert/.test(await p.textContent(k('ziel-prognose'))) && (await layout(p)).length === 0, breite + ' px: Ziel je Übung gesetzt, bei Stagnation keine Prognose ' + (await p.textContent(k('ziel-prognose'))));
    ok(/Seit 4 Trainings/.test(await p.textContent(k('stagnation-auf'))) && /Leichte Woche/.test(await p.textContent(k('stagnation'))) && /Bank auf Stufe 3/.test(await p.inputValue(k('notiz-uebung'))), breite + ' px: Stagnation erkannt (4 Trainings ohne neues Maximum), Notiz in der Übung');
    ok(/1\s*87,5 kg/.test(rechner.replace(/\s+/g, ' ')) && /8\s*70 kg/.test(rechner.replace(/\s+/g, ' ')) && (await layout(p)).length === 0, breite + ' px: Kraftrechner rechnet aus dem Maximum (70×8 → 87,5 kg) und passt ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => window.__kb.zeige('fortschritt')); await p.waitForSelector(k('rueckblick-auf')); await p.click(k('vergleich-auf'));
    await p.evaluate(() => { const S = window.__kb.S, n = Date.now() - 60000; S.db.trainings.wv1 = { id: 'wv1', t: n, start: n, ende: n + 1000, name: 'X', uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 50, wdh: 10, art: 'n', ok: true }] }] }; window.__kb.render(); });
    ok(/Trainings\s*1(▲|▼|±)/.test(await p.textContent(k('wv-n'))) && /0,5 t/.test(await p.textContent(k('wv-vol'))), breite + ' px: Woche im Vergleich ' + (await p.textContent(k('wochenvergleich'))));
    await p.evaluate(() => { delete window.__kb.S.db.trainings.wv1; window.__kb.render(); });
    await p.click(k('vergleich-zu'));
    await p.click(k('fs-muskeln'));
    ok(await p.locator('[data-k="mv-raster"] .mv-zelle').count() === 14 * 12 && (await p.textContent(k('mv-zuwenig'))).split(',').length === 4 && !/Brust/.test(await p.textContent(k('mv-zuwenig'))) && Number((await p.textContent(k('mv-brust'))).replace(',', '.')) > 0 && (await layout(p)).length === 0, breite + ' px: Muskeln über 12 Wochen ' + JSON.stringify([await p.textContent(k('mv-brust')), await p.textContent(k('mv-zuwenig')), await layout(p)]));
    await p.evaluate(() => { const K = window.__kb, n = Date.now() - 864e5; K.S.db.trainings.bal1 = { id: 'bal1', t: n, start: n, ende: n + 1000, name: 'X', uebungen: [{ u: 'bankdruecken', saetze: [1, 2, 3, 4, 5, 6].map(() => ({ kg: 50, wdh: 10, art: 'n', ok: true })) }] }; K.render(); });
    ok(/Drücken \d+/.test(await p.textContent(k('balance-oben'))) && /Mehr Drücken als Ziehen/.test(await p.textContent(k('balance-oben'))) && (await layout(p)).length === 0, breite + ' px: Balance Drücken/Ziehen ' + (await p.textContent(k('balance'))));
    await p.evaluate(() => { delete window.__kb.S.db.trainings.bal1; window.__kb.render(); });
    // ab 3.242 (Fabian: Knie 3 zu Hüfte 31 hieß „Ausgewogen“): beide Richtungen, ein Satz je Zeile nur einmal, Beinpresse nur Knie
    const bal = await p.evaluate(() => { const K = window.__kb, alt = K.S.db.trainings, n = Date.now() - 864e5, s = (u, z) => ({ u, saetze: Array.from({ length: z }, () => ({ kg: 50, wdh: 10, art: 'n', ok: true })) }), lauf = (ue) => { K.S.db.trainings = { b: { id: 'b', t: n, start: n, ende: n + 1000, name: 'X', uebungen: ue } }; K.render(); return [document.querySelector('[data-k="balance-oben"]')?.textContent, document.querySelector('[data-k="balance-beine"]')?.textContent]; };
      K.S.db.uebungen.eigbb = { id: 'eigbb', t: 1, name: 'Beinbeuger sitzend alt', gruppe: 'Beine', geraet: 'ma' };
      const a = lauf([s('beinstrecker', 3), s('rdl', 22), s('eigbb', 9), s('schraegbank', 6), s('lh-rudern', 6)]), b = lauf([s('beinpresse', 6), s('wide-stance-leg-press', 3), s('high-foot-leg-press', 3), s('beinbeuger', 9)]);
      delete K.S.db.uebungen.eigbb; K.S.db.trainings = alt; K.render(); return [...a, ...b]; });
    ok(/Drücken 66 Ziehen/.test(bal[0]) && /Knie 331 Hüfte/.test(bal[1]) && /Oberschenkelvorderseite kommt zu kurz/.test(bal[1]) && /Knie 129 Hüfte/.test(bal[3]) && /Ausgewogen/.test(bal[3]), breite + ' px: Balance rechnet richtig ' + JSON.stringify(bal));
    await p.click(k('mv-name-brust')); await p.waitForSelector(k('mv-uebungen'));
    ok(/Bankdrücken/.test(await p.textContent(k('mv-uebungen'))) && /trainiert/.test(await p.textContent(k('mv-ue-bankdruecken'))) && (await layout(p)).length === 0, breite + ' px: Übungen für einen Muskel ' + (await p.textContent(k('mv-uebungen'))).slice(0, 120));
    await p.click(k('mv-name-brust'));
    await p.click(k('fs-kraft')); await p.waitForTimeout(300);
    ok(!!(await p.$(k('fs-kraft'))) && (await layout(p)).length === 0, breite + ' px: Reiter Kraft');
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.evaluate(() => { const K = window.__kb, n = Date.now() - 864e5; K.S.db.trainings.bw1 = { id: 'bw1', t: n, start: n, ende: n + 1000, name: 'X', uebungen: [{ u: 'kniebeugen', saetze: [{ kg: 100, wdh: 5, art: 'n', ok: true }] }] }; K.render(); });
    ok(/Kniebeugen/.test(await p.textContent(k('bestwerte'))) && /116,5/.test(await p.textContent(k('best-kniebeugen'))) && /70×8/.test(await p.textContent(k('best-bankdruecken'))) && (await layout(p)).length === 0, breite + ' px: Alle Bestwerte ' + (await p.textContent(k('bestwerte'))).slice(0, 160));
    await p.evaluate(() => { delete window.__kb.S.db.trainings.bw1; window.__kb.render(); });
    await p.evaluate(() => { const K = window.__kb; K.S.dialog = { art: 'wahl', fuer: 'training', gew: [] }; K.render(); }); await p.waitForSelector(k('wahl-zuletzt'));
    await p.click(k('wahl-z-bankdruecken'));
    ok(await p.getAttribute(k('wahl-z-bankdruecken'), 'aria-pressed') === 'true' && /Hinzufügen \(1\)/.test(await p.textContent(k('wahl-los'))) && await p.locator('[data-k^="wahl-z-"]').count() >= 1 && (await layout(p)).length === 0, breite + ' px: Zuletzt benutzt in der Übungswahl ' + await p.locator('[data-k^="wahl-z-"]').count());
    await p.fill(k('wahl-suche'), 'bank'); ok(await p.locator(k('wahl-zuletzt')).count() === 0, breite + ' px: Zuletzt benutzt verschwindet beim Suchen');
    await p.click(k('dialog-zu'));
    await p.evaluate(() => window.__kb.zeige('uebungen')); await p.click(k('gruppe-Gemacht')); await p.waitForTimeout(200);
    const gem = await p.locator('[data-k="ue-liste"] .ue-zeile').allTextContents();
    ok(gem.length >= 1 && gem.every((t) => /× trainiert · zuletzt/.test(t)) && Number(gem[0].match(/(\d+)× trainiert/)[1]) >= Number(gem[gem.length - 1].match(/(\d+)× trainiert/)[1]) && (await layout(p)).length === 0, breite + ' px: Übungen „Gemacht“ nach Häufigkeit ' + gem.slice(0, 2).join(' | '));
    await p.fill(k('suche'), 'bank'); await p.waitForTimeout(100);
    ok((await p.locator('[data-k="ue-liste"] .ue-zeile').allTextContents()).every((t) => /bank/i.test(t)), breite + ' px: Suche im Filter „Gemacht“');
    await p.fill(k('suche'), ''); await p.click(k('gruppe-Alle'));
    await p.evaluate(() => window.__kb.zeige('training')); await p.click(k('heute-anders')); await p.waitForSelector(k('heute'));
    const heuteN = await p.locator('[data-k="heute"] li').count();
    ok(heuteN >= 3 && heuteN <= 5 && /Richtwert/.test(await p.textContent(k('heute'))) && (await layout(p)).length === 0, breite + ' px: Vorschlag für heute ' + heuteN + ' ' + (await p.textContent(k('heute'))).slice(0, 140));
    await p.click(k('heute-start'));
    ok(await p.evaluate(() => window.__kb.S.aktiv && window.__kb.S.aktiv.name === 'Vorschlag für heute' && window.__kb.S.aktiv.uebungen.length >= 3 && window.__kb.S.aktiv.uebungen.every((x) => x.saetze.length >= 2)), breite + ' px: Vorschlag startet ein Training');
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.S.heuteAuf = false; K.zeige('fortschritt'); window.scrollTo(0, 0); });
    await p.click(k('fs-kraft'));
    ok(/88,5 \/ 100 kg/.test(await p.textContent(k('ziel-bankdruecken'))), breite + ' px: Ziele im Fortschritt ' + (await p.textContent(k('ziele'))));
    ok(/Trag unten dein Körpergewicht ein/.test(await p.textContent(k('kraftniveau'))), breite + ' px: Kraftniveau bittet ohne Körpergewicht um einen Eintrag');
    await p.click(k('fs-koerper')); await p.fill(k('gewicht'), '80'); await p.click(k('gewicht-eintragen')); await p.click(k('fs-kraft')); await p.waitForSelector(k('niveau-bankdruecken'));
    const niv = await p.textContent(k('niveau-bankdruecken'));
    await p.click(k('niveau-w')); const nivW = await p.textContent(k('niveau-bankdruecken'));
    ok(/1,11 × Körpergewicht/.test(niv) && /Fortgeschritten/.test(niv) && /Stark/.test(nivW) && (await layout(p)).length === 0, breite + ' px: Kraftniveau (70×8 bei 80 kg = 1,11×, Männer Fortgeschritten, Frauen Stark) ' + JSON.stringify([niv, nivW, await layout(p)]));
    await p.click(k('fs-koerper'));
    await p.click(k('masse-auf')); await p.fill(k('masse-taille'), '84,5'); await p.fill(k('masse-arm'), '36'); await p.click(k('masse-speichern'));
    await p.waitForSelector(k('mass-taille'));
    const masse = await p.evaluate(() => Object.values(window.__kb.S.db.koerper).find((e) => e.masse));
    // ab 3.124: Laufen als Zusatz, erst in den Einstellungen einschalten
    ok(await p.locator(k('laufen-karte')).count() === 0, breite + ' px: Laufen ohne Zusatz unsichtbar');
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'anzeige' })); await p.click(k('laufen-schalter')); await p.evaluate(() => window.__kb.zeige('fortschritt'));
    await p.waitForSelector(k('laufen-karte')); ok(await p.locator(k('tab-laufen')).count() === 1 && (await layout(p)).length === 0, breite + ' px: Laufen-Reiter im Menü ' + JSON.stringify(await layout(p))); await p.click(k('tab-laufen')); await p.evaluate(() => window.__kb.zeige('fortschritt')); await p.click(k('laufen-auf')); await p.click(k('lauf-neu'));
    await p.click(k('lauf-art-Intervalle')); await p.fill(k('lauf-gen-n'), '3'); await p.fill(k('lauf-gen-m'), '400'); await p.fill(k('lauf-gen-z'), '1:40'); await p.fill(k('lauf-gen-p'), '1:30'); await p.click(k('lauf-gen-los'));
    await p.fill(k('lauf-km'), '6,5'); await p.fill(k('lauf-zeit'), '35:00'); await p.fill(k('lauf-puls'), '152'); await p.click(k('lauf-speichern'));
    await p.waitForSelector(k('lauf-runden-liste'));
    const lauf = await p.evaluate(() => Object.values(window.__kb.S.db.koerper).find((e) => e.lauf));
    ok(lauf && lauf.lauf.km === 6.5 && lauf.lauf.sek === 2100 && lauf.lauf.runden.length === 5 && lauf.lauf.runden[0].sek === 100 && lauf.lauf.runden[1].typ === 'pause' && /5:23 \/km/.test(await p.textContent(k('lauf-' + lauf.id))) && (await layout(p)).length === 0, breite + ' px: Intervall-Lauf gespeichert ' + JSON.stringify(lauf && lauf.lauf).slice(0, 160) + ' ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => window.__kb.zeige('fortschritt')); ok(/6,5 km diese Woche/.test(await p.textContent(k('laufen-karte'))), breite + ' px: Laufen-Karte zeigt Wochenkilometer');
    await p.click(k('laufen-oeffnen')); await p.click(k('lauf-weg'));
    ok(await p.evaluate((id) => !!window.__kb.S.db.koerper[id].weg, lauf.id), breite + ' px: Lauf gelöscht');
    await p.click(k('rueckgaengig'));
    ok(await p.evaluate((id) => !window.__kb.S.db.koerper[id].weg && window.__kb.S.db.koerper[id].lauf.runden.length === 5, lauf.id), breite + ' px: Lauf samt Runden zurück');
    await p.click(k('lauf-weg'));
    await p.evaluate(() => { const K = window.__kb; K.S.db.einst.laufen = false; K.zeige('fortschritt', { teil: 'koerper' }); });
    ok(masse && masse.masse.taille === 84.5 && masse.masse.arm === 36 && /84,5/.test(await p.textContent(k('mass-taille'))) && /Geglättet 80/.test(await p.textContent(k('gewicht-trend'))) && (await layout(p)).length === 0, breite + ' px: Körpermaße gespeichert und angezeigt, Gewicht unverändert ' + JSON.stringify(await layout(p)));
    // ab 3.115: Apple Health über Kurzbefehl-Link (#health=…)
    await p.evaluate(() => { location.hash = '#health=kg:81,2;schritte:9500;puls:57;schlaf:7,5;kcal:480;datum:2026-12-01'; });
    await p.waitForSelector(k('health-letzt'));
    const hl = await p.evaluate(() => Object.values(window.__kb.S.db.koerper).filter((e) => e.hl || e.id === 'kg-2026-12-01'));
    ok(hl.length === 2 && hl.some((e) => e.kg === 81.2) && hl.some((e) => e.hl && e.hl.schritte === 9500 && e.hl.puls === 57 && e.hl.schlaf === 7.5 && e.hl.kcal === 480) && !/health/.test(await p.evaluate(() => location.hash)) && /9\.500 Schritte/.test(await p.textContent(k('health-letzt'))) && (await layout(p)).length === 0, breite + ' px: Health-Link übernimmt Gewicht, Schritte, Puls, Schlaf ' + JSON.stringify(hl));
    await p.evaluate(() => { location.hash = '#health=kg:5;schritte:abc;puls:999'; });
    await p.waitForFunction(() => /unlesbar/.test(window.__kb.S.hinweis || ''));
    ok(await p.evaluate(() => Object.values(window.__kb.S.db.koerper).filter((e) => e.hl || (e.kg && e.kg < 20)).length === 1), breite + ' px: unsinnige Health-Werte werden verworfen');
    ok(await p.evaluate(() => { const tr = { start: Date.UTC(2026, 11, 1, 10), ende: Date.UTC(2026, 11, 1, 11), name: 'Push', uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }, { kg: 40, wdh: 8, art: 'w', ok: true }] }] }; const u = new URL(window.__kb.healthBefehl(tr).replace('shortcuts://', 'http://x/')), d = JSON.parse(u.searchParams.get('text')); return u.searchParams.get('name') === 'Kraftbuch Training' && d.minuten === 60 && d.saetze === 1 && d.kg === 480 && d.start === '2026-12-01T10:00:00.000Z'; }), breite + ' px: Training-Rückweg zum Kurzbefehl');
    // ab 3.115: Kurven und Schlaf gegen Leistung
    const hlSaat = await p.evaluate(() => { const K = window.__kb, d2 = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); let n = 0;
      for (const tr of Object.values(K.S.db.trainings)) if (tr.ende) { const id = 'hl-' + d2(new Date(tr.start)); K.S.db.koerper[id] = { id, t: Date.now(), datum: tr.start, hl: { ...((K.S.db.koerper[id] || {}).hl || {}), schlaf: n % 2 ? 8 : 6 } }; n++; }
      for (let i = 1; i <= 3; i++) { const dt = new Date(Date.now() - i * 864e5 * 40); dt.setHours(12); const id = 'hl-' + d2(dt); K.S.db.koerper[id] = { id, t: Date.now(), datum: dt.getTime(), hl: { schritte: 6000 + i * 1000, puls: 55 + i } }; }
      K.zeige('fortschritt', { teil: 'koerper' }); return n; });
    await p.waitForSelector(k('health'));
    ok(await p.locator('[data-k="health"] svg.kurve').count() >= 1 && (await layout(p)).length === 0, breite + ' px: Health-Kurve (Schritte) ' + hlSaat + ' Trainings mit Schlaf');
    await p.click(k('health-f-puls')); await p.waitForSelector('[data-k="health"] svg[aria-label^="Ruhepuls"]');
    ok(hlSaat < 4 ? true : /Schlaf gegen Leistung/.test(await p.textContent(k('health'))) && (await layout(p)).length === 0, breite + ' px: Schlaf gegen Leistung ' + hlSaat + ' ' + (await p.textContent(k('health'))).slice(-260));
    // ab 3.144: Einfügen aus der Zwischenablage, Tausenderpunkt und Einheiten, leere Werte zählen nicht
    await p.evaluate(() => { navigator.clipboard.readText = async () => 'https://x/#health=kg:80,4 kg;schritte:12.345;puls:;datum:2026-12-02'; });
    await p.click(k('health-einfuegen')); await p.waitForFunction(() => /12\.345 Schritte/.test(window.__kb.S.hinweis || ''));
    ok(await p.evaluate(() => { const e = window.__kb.S.db.koerper['hl-2026-12-02']; return e.hl.schritte === 12345 && e.hl.puls === undefined && window.__kb.S.db.koerper['kg-2026-12-02'].kg === 80.4; }), breite + ' px: Health aus der Zwischenablage');
    // ab 3.51: Fortschrittsfotos nur auf dem Gerät, Vergleich Vorher/Jetzt, Löschen mit zweitem Tippen
    const png = { name: 'ich.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAFCAIAAADtz9qMAAAAEElEQVR4nGM4kWIERwxkcACE0htZfIvpKgAAAABJRU5ErkJggg==', 'base64') };
    await p.setInputFiles(k('bild-datei'), png); await p.waitForSelector(k('bild-erstes foto') + ' img');
    await p.evaluate(() => { const kb = window.__kb, S = kb.S, e = Object.values(S.db.koerper).find((x) => x.bild && !x.weg), alt = Date.now() - 30 * 864e5;
      S.db.koerper['bild-alt'] = { id: 'bild-alt', t: Date.now(), datum: alt, bild: true }; kb.FOTOS.set('koerperbild-bild-alt', kb.FOTOS.get('koerperbild-' + e.id)); kb.render(); });
    await p.waitForSelector(k('bild-vorher') + ' img');
    const bildText = await p.textContent(k('bilder'));
    ok(/30 Tage dazwischen/.test(bildText) && /80 kg/.test(await p.textContent(k('bild-jetzt'))) && !(await p.evaluate(() => JSON.stringify(window.__kb.S.db.koerper))).includes('data:') && (await layout(p)).length === 0, breite + ' px: Fortschrittsfotos Vorher/Jetzt, Bild nicht in den Daten ' + JSON.stringify([bildText, await layout(p)]));
    await p.click(k('bild-weg-bild-alt')); ok(await p.evaluate(() => !window.__kb.S.db.koerper['bild-alt'].weg), breite + ' px: Foto erst nach zweitem Tippen gelöscht');
    await p.click(k('bild-weg-bild-alt')); await p.waitForSelector(k('bild-erstes foto'));
    ok(await p.evaluate(() => !!window.__kb.S.db.koerper['bild-alt'].weg), breite + ' px: Foto gelöscht');
    // ab 3.59: Gewichtstempo und Zielgewicht
    await p.evaluate(() => { const K = window.__kb, S = K.S, T = 864e5, n = Date.now(); for (let i = 1; i <= 8; i++) S.db.koerper['gt' + i] = { id: 'gt' + i, t: n, datum: n - i * 3.5 * T, kg: 80 + i * 0.25 }; K.render(); });
    ok(/Tempo: −/.test(await p.textContent(k('gewicht-tempo'))), breite + ' px: Gewichtstempo ' + (await p.textContent(k('gewicht-tempo'))));
    await p.click(k('gewicht-ziel-auf')); await p.fill(k('gewicht-ziel'), '76'); await p.click(k('gewicht-ziel-ok'));
    ok(/Ziel 76 kg: bei diesem Tempo in etwa \d+ Wochen/.test(await p.textContent(k('gewicht-prognose'))) && await p.evaluate(() => window.__kb.S.db.einst.gewichtZiel) === 76 && (await layout(p)).length === 0, breite + ' px: Zielgewicht mit Prognose ' + (await p.textContent(k('gewicht-prognose'))));
    await p.evaluate(() => { const K = window.__kb; for (let i = 1; i <= 8; i++) delete K.S.db.koerper['gt' + i]; K.render(); });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.click(k('fs-ueberblick'));
    await p.click(k('rueckblick-auf')); await p.waitForSelector(k('rb-held'));
    ok(/^\D*\d+\s*Trainings/.test((await p.textContent(k('rb-held'))).replace(/^Seit[^0-9]*\d+\.[^0-9]*/, '')) && !!(await p.$(k('rb-liebling'))) && await p.locator('[data-k="rb-raster"] rect').count() >= 365 && (await layout(p)).length === 0, breite + ' px: Jahresrückblick öffnet sich mit Zahlen und passt ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => window.__kb.zeige('tr', { id: 'ex6' })); await p.waitForSelector(k('tr-teilen'));
    await p.evaluate(() => { window.__kopie = null; navigator.clipboard.writeText = (t) => { window.__kopie = t; return Promise.resolve(); }; });
    await p.click(k('tr-text')); await p.waitForFunction(() => !!window.__kopie);
    ok(/^Push · /.test(await p.evaluate(() => window.__kopie)) && /- Bankdrücken: 70 kg × 8/.test(await p.evaluate(() => window.__kopie)), breite + ' px: Training als Text kopiert ' + JSON.stringify(await p.evaluate(() => window.__kopie)).slice(0, 120));
    await p.click(k('tr-notiz-fertig-knopf')); await p.fill(k('tr-notiz-fertig'), 'Gute Einheit');
    ok(await p.evaluate(() => window.__kb.S.db.trainings.ex6.notiz) === 'Gute Einheit', breite + ' px: Notiz zum Training nachträglich in der Trainingsansicht');
    const [bild] = await Promise.all([p.waitForEvent('download'), p.click(k('tr-teilen'))]);
    const groesse = fs.statSync(await bild.path()).size;
    ok(/kraftbuch-.*\.jpg/.test(bild.suggestedFilename()) && groesse > 20000 && (await layout(p)).length === 0, breite + ' px: Training als Bild (ohne Teilen-Menü als Datei, ' + groesse + ' Bytes)');
    await p.evaluate(() => window.__kb.zeige('profil')); await p.waitForTimeout(100);
    ok(!(await p.$(k('erfolge'))) && (await layout(p)).length === 0, breite + ' px: Profil ohne Erfolge (ab 3.108)');
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'daten' })); await p.waitForSelector(k('export-csv'));
    const [csv] = await Promise.all([p.waitForEvent('download'), p.click(k('export-csv'))]);
    const csvText = fs.readFileSync(await csv.path(), 'utf8');
    ok(/^\ufeffDatum;Uhrzeit;Training/.test(csvText) && /;Bankdrücken;1;Normaler Satz;70;8;;;88,7;\r?$/m.test(csvText) && /\.csv$/.test(csv.suggestedFilename()), breite + ' px: Export als Tabelle (CSV mit Semikolon und Dezimalkomma) ' + csvText.split('\n')[1]);
    // ab 3.64: Sicherung enthält Fortschrittsfotos und Körperwerte, Laden stellt sie wieder her
    const [sd] = await Promise.all([p.waitForEvent('download'), p.click(k('export'))]);
    const sj = JSON.parse(fs.readFileSync(await sd.path(), 'utf8')), bildIds = Object.keys(sj.koerperbilder || {});
    ok(bildIds.length === 1 && /^data:image\/jpeg/.test(sj.koerperbilder[bildIds[0]]) && Object.values(sj.koerper).some((e) => e.masse), breite + ' px: Sicherung mit Foto und Körpermaßen ' + bildIds.join(','));
    await p.evaluate((id) => new Promise((ok) => { const K = window.__kb; delete K.S.db.koerper[id]; K.FOTOS.clear(); Object.keys(K.S.db.koerper).filter((x) => x.startsWith('mass-')).forEach((x) => delete K.S.db.koerper[x]);
      const r = indexedDB.open('kb-fotos'); r.onsuccess = () => { const tx = r.result.transaction('fotos', 'readwrite'); tx.objectStore('fotos').delete('koerperbild-' + id); tx.oncomplete = ok; }; }), bildIds[0]);
    await p.setInputFiles(k('import') + ' input', await sd.path());
    await p.waitForFunction((id) => !!window.__kb.S.db.koerper[id] && Object.keys(window.__kb.S.db.koerper).some((x) => x.startsWith('mass-')), bildIds[0]);
    const zurueck = await p.evaluate((id) => new Promise((ok) => setTimeout(() => { const r = indexedDB.open('kb-fotos'); r.onsuccess = () => { const g = r.result.transaction('fotos').objectStore('fotos').get('koerperbild-' + id); g.onsuccess = () => ok(!!g.result); }; }, 300)), bildIds[0]);
    ok(zurueck, breite + ' px: Sicherung laden stellt Foto und Körpermaße wieder her');
    // ab 3.67: Karten ausblenden
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'anzeige' }));
    await p.click(k('karte-woche'));
    ok(JSON.stringify(await p.evaluate(() => window.__kb.S.db.einst.aus)) === '["woche"]' && (await layout(p)).length === 0, breite + ' px: Karte in den Einstellungen ausgeblendet');
    await p.evaluate(() => window.__kb.zeige('training')); await p.waitForSelector(k('start-leer'));
    ok(!(await p.$(k('woche'))), breite + ' px: ausgeblendete Wochenziel-Karte fehlt auf der Startseite');
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'anzeige' })); await p.waitForSelector(k('karte-woche')); await p.click(k('karte-woche'));
    ok(JSON.stringify(await p.evaluate(() => window.__kb.S.db.einst.aus)) === '[]', breite + ' px: Karte wieder eingeblendet');
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'daten' }));
    await p.evaluate(() => { window.__kopie = null; navigator.clipboard.writeText = (t) => { window.__kopie = t; return Promise.resolve(); }; });
    await p.click(k('ki-text-kopieren')); await p.waitForFunction(() => !!window.__kopie);
    ok(/letzten 4 Wochen/.test(await p.evaluate(() => window.__kopie)) && /Bankdrücken/.test(await p.evaluate(() => window.__kopie)), breite + ' px: Trainings für eine KI kopiert');
    // ab 3.74: Import aus Strong und Hevy
    const strongCsv = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2025-03-01 18:00:00,"Push Day",1h 5m,"Bench Press (Barbell)",W,40,10,0,0,,,\n2025-03-01 18:00:00,"Push Day",1h 5m,"Bench Press (Barbell)",1,80,8,0,0,,,8\n2025-03-01 18:00:00,"Push Day",1h 5m,"Weird Thing",1,5,5,0,0,,,\n2025-03-03 18:00:00,"Legs",45m,"Squat (Barbell)",1,100,5,0,0,,,\n';
    await p.setInputFiles(k('import-csv-datei'), { name: 'strong.csv', mimeType: 'text/csv', buffer: Buffer.from(strongCsv) });
    // ab 3.177: „Weird Thing“ ist unsicher, erst die Rückfrage, dann wird gespeichert
    await p.waitForSelector(k('import-bestaetigen'));
    ok(await p.evaluate(() => !Object.values(window.__kb.S.db.trainings).some((t) => t.importiert)) && (await layout(p)).length === 0, breite + ' px: Import fragt bei unbekannter Übung nach, noch nichts gespeichert');
    await p.click(k('import-bestaetigen'));
    await p.waitForFunction(() => Object.values(window.__kb.S.db.trainings).filter((t) => t.importiert === 'strong').length === 2);
    const imp = await p.evaluate(() => { const S = window.__kb.S, t = Object.values(S.db.trainings).find((x) => x.name === 'Push Day'); return { u: t.uebungen.map((x) => x.u), s: t.uebungen[0].saetze, dauer: (t.ende - t.start) / 60000, eigen: !!S.db.uebungen['eigen-imp-weird-thing'] }; });
    ok(JSON.stringify(imp.u) === '["bankdruecken","eigen-imp-weird-thing"]' && imp.s[0].art === 'w' && imp.s[1].kg === 80 && imp.s[1].rir === 2 && imp.dauer === 65 && imp.eigen && (await layout(p)).length === 0, breite + ' px: Import aus Strong ' + JSON.stringify(imp));
    await p.setInputFiles(k('import-csv-datei'), { name: 'strong.csv', mimeType: 'text/csv', buffer: Buffer.from(strongCsv) }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => Object.values(window.__kb.S.db.trainings).filter((t) => t.importiert === 'strong').length) === 2, breite + ' px: zweimal importieren legt nichts doppelt an');
    await p.evaluate(() => { const S = window.__kb.S; for (const t of Object.values(S.db.trainings)) if (t.importiert) delete S.db.trainings[t.id]; delete S.db.uebungen['eigen-imp-weird-thing']; window.__kb.render(); });
    // ab 3.177: typische Namen aus Strong und Hevy landen nie still bei einer anderen Übung; Rückfrage mit Vorschlag, Suche und Abbrechen
    { const z = await p.evaluate(() => ['Decline Bench Press (Barbell)', 'Front Raise (Dumbbell)', 'Shoulder Press (Machine)', 'Bankdrücken (Kurzhantel)', 'Pull Up (Assisted)', 'JM Press (Barbell)', 'Atlas Stones', 'Low Row (Machine)'].map((n) => window.__kb.importSicher(n)));
      ok(JSON.stringify(z) === JSON.stringify(['decline-bench-press-barbell', 'dumbbell-front-raise', 'machine-shoulder-press', 'kh-bank', 'assisted-pull-ups', null, null, null]), 'Import: genaue Übung oder Rückfrage ' + JSON.stringify(z));
      await p.click(k('import-text-auf')); await p.fill(k('import-text'), 'Zug\n4. Mai 2024\n\nLow Row (Machine)\nSatz 1: 50 kg × 8\n\nAtlas Stones\nSatz 1: 60 kg × 5\n'); await p.click(k('import-text-los'));
      await p.waitForSelector(k('import-frage'));
      ok(await p.locator('.import-zeile').count() === 2 && /Maschinenrudern/.test(await p.textContent(k('import-zeile-0'))) && /eigene Übung/.test(await p.textContent(k('import-zeile-1'))) && (await layout(p)).length === 0, breite + ' px: Rückfrage mit Vorschlag je Übung');
      await p.click(k('import-aendern-1')); await p.fill(k('import-suche'), 'Kreuzheben'); await p.click(k('import-wahl-1-kreuzheben'));
      await p.click(k('import-bestaetigen'));
      const e = await p.evaluate(() => Object.values(window.__kb.S.db.trainings).find((t) => t.name === 'Zug' && t.importiert === 'text').uebungen.map((x) => x.u));
      ok(e.join() === 'chest-supported-machine-row,kreuzheben', 'Rückfrage: Vorschlag und eigene Wahl werden übernommen ' + e.join());
      await p.evaluate(() => { const S = window.__kb.S; for (const [id, t] of Object.entries(S.db.trainings)) if (t.name === 'Zug' && t.importiert === 'text') delete S.db.trainings[id]; S.importTextWert = ''; window.__kb.render(); }); }
    // ab 3.90: neue Strong-Fassung (Spalten mit Einheit, als .txt), Pfund, und Strong-Teilen-Text
    // ab 3.98: Fabians echter Strong-Export (Spalten Workout, Exercise, Set, Workout Duration (s), Duration (s) je Satz)
    const echt = await p.evaluate(() => window.__kb.importLesen('Date,Timezone,Workout,Workout Duration (s),Group,Exercise,Set,Weight (kg),Reps,RPE,Distance (m),Duration (s)\n2025-04-26 20:35:16,Europe/Berlin (+02:00) [device],Abend-Workout,4098,,Chest Press (Machine),W,40,12,,,\n2025-04-26 20:35:16,Europe/Berlin (+02:00) [device],Abend-Workout,4098,,Chest Press (Machine),1,50,9,,,\n2025-04-26 20:35:16,Europe/Berlin (+02:00) [device],Abend-Workout,4098,,Pull Up,1,0,4,,,\n2025-04-26 20:35:16,Europe/Berlin (+02:00) [device],Abend-Workout,4098,,Plank,1,,,,,60\n'));
    const et = echt && echt.trainings[0];
    ok(echt.art === 'strong' && echt.trainings.length === 1 && et.name === 'Abend-Workout' && Math.round((et.ende - et.start) / 60000) === 68 && et.uebungen.map((x) => x.u).join() === 'brustpresse,klimmzuege,plank'
      && et.uebungen[0].saetze[0].art === 'w' && et.uebungen[0].saetze[1].kg === 50 && et.uebungen[2].saetze[0].wdh === 60, 'Strong-Export im neuen Format (Workout, Exercise, Set) ' + JSON.stringify(et && et.uebungen));
    const zuord = await p.evaluate(() => { const c = {}; return ['Bicep Curl (Dumbbell)', 'Bench Press (Dumbbell)', 'Triceps Dip', 'Incline Curl (Dumbbell)', 'Pullover (Machine)'].map((n) => window.__kb.importUebung(n, c)); });
    ok(zuord.join() === 'kh-curls,kh-bank,dips,incline-db-curl,pullover-maschine', 'Strong-Namen mit Gerät richtig zugeordnet (ab 3.177, Pullover-Maschine ab 3.200) ' + zuord.join());
    { const rep = await p.evaluate(() => { const K = window.__kb, S = K.S; S.db.uebungen['eigen-imp-incline-chest-press-machine'] = { id: 'eigen-imp-incline-chest-press-machine', name: 'Incline Chest Press (Machine)', gruppe: 'Ganzkörper', geraet: 'ma', eigen: true, t: 1 };
        S.db.trainings['rep-t'] = { id: 'rep-t', name: 'Alt', start: Date.now() - 864e5, ende: Date.now() - 860e5, t: 1, uebungen: [{ u: 'eigen-imp-incline-chest-press-machine', saetze: [{ kg: 50, wdh: 10, fertig: true }] }] };
        const n = K.importReparatur(), tr = S.db.trainings['rep-t'], r = { n, u: tr.uebungen[0].u, kg: tr.uebungen[0].saetze[0].kg, weg: !!S.db.uebungen['eigen-imp-incline-chest-press-machine'].weg };
        delete S.db.trainings['rep-t']; delete S.db.uebungen['eigen-imp-incline-chest-press-machine']; return r; });
      ok(rep.n === 1 && rep.u === 'brustpresse' && rep.kg === 50 && rep.weg, 'Reparatur: englische Import-Übung samt Sätzen auf deutsche Übung umgezogen (ab 3.110) ' + JSON.stringify(rep)); }
    const neuStrong = await p.evaluate(() => window.__kb.importLesen('Workout #;Date;Workout Name;Duration (sec);Exercise Name;Set Order;Weight (lbs);Reps;RPE;Distance (meters);Seconds;Notes;Workout Notes\n1;2025-05-02 17:30:00;Oberkörper;3900;Bench Press (Barbell);1;176,4;8;8;0;0;;\n1;2025-05-02 17:30:00;Oberkörper;3900;Bench Press (Barbell);Rest Timer;0;0;;0;90;;'));
    ok(neuStrong && neuStrong.art === 'strong' && neuStrong.trainings.length === 1 && neuStrong.trainings[0].uebungen[0].saetze.length === 1 && Math.abs(neuStrong.trainings[0].uebungen[0].saetze[0].kg - 80) < 0.5 && (neuStrong.trainings[0].ende - neuStrong.trainings[0].start) / 60000 === 65, breite + ' px: neue Strong-Fassung mit Pfund und Sekunden ' + JSON.stringify(neuStrong && neuStrong.trainings[0]).slice(0, 200));
    const txtEn = await p.evaluate(() => window.__kb.importLesen('Evening Workout\nMonday, March 3, 2025 at 6:02 PM\n\nSquat (Barbell)\nW1: 60 kg × 5\nSet 1: 100 kg × 5\nSet 2: 100 kg × 5 @ 9\n\nPull Up\nSet 1: 10 reps\n'));
    ok(txtEn && txtEn.art === 'text' && txtEn.trainings[0].uebungen.length === 2 && txtEn.trainings[0].uebungen[0].u === 'kniebeugen' && txtEn.trainings[0].uebungen[0].saetze[0].art === 'w' && txtEn.trainings[0].uebungen[0].saetze[2].rir === 1 && txtEn.trainings[0].uebungen[1].saetze[0].wdh === 10 && new Date(txtEn.trainings[0].start).getHours() === 18, breite + ' px: Strong-Text (Englisch) gelesen ' + JSON.stringify(txtEn && txtEn.trainings[0].uebungen));
    await p.click(k('import-text-auf')); await p.fill(k('import-text'), 'Push\nDonnerstag, 4. Dezember 2025 um 18:02\n\nBankdrücken (Langhantel)\nSatz 1: 80 kg × 8\nSatz 2: 80 kg × 7\n');
    await p.click(k('import-text-los')); await p.waitForFunction(() => Object.values(window.__kb.S.db.trainings).some((t) => t.importiert === 'text'));
    const txtDe = await p.evaluate(() => Object.values(window.__kb.S.db.trainings).find((t) => t.importiert === 'text'));
    ok(txtDe.name === 'Push' && txtDe.uebungen[0].u === 'bankdruecken' && txtDe.uebungen[0].saetze.map((x) => x.wdh).join() === '8,7' && new Date(txtDe.start).getDate() === 4 && (await layout(p)).length === 0, breite + ' px: Strong-Text (Deutsch) eingefügt ' + JSON.stringify(txtDe.uebungen));
    await p.evaluate(() => { const S = window.__kb.S; for (const t of Object.values(S.db.trainings)) if (t.importiert) delete S.db.trainings[t.id]; window.__kb.render(); });
    // ab 3.55: Trainingszeiten als .ics
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'plan' }));
    await p.click(k('kal-tag-2')); await p.click(k('kal-tag-1')); await p.fill(k('kal-zeit'), '07:30'); await p.dispatchEvent(k('kal-zeit'), 'change');
    const [ics] = await Promise.all([p.waitForEvent('download'), p.click(k('kal-speichern'))]);
    const icsText = fs.readFileSync(await ics.path(), 'utf8');
    ok((icsText.match(/BEGIN:VEVENT/g) || []).length === 3 && /DTSTART:\d{8}T073000/.test(icsText) && /RRULE:FREQ=WEEKLY/.test(icsText) && /TRIGGER:-PT30M/.test(icsText) && JSON.stringify(await p.evaluate(() => window.__kb.S.db.einst.kalender.tage)) === '[0,4,1]' && (await layout(p)).length === 0,
      breite + ' px: Trainingszeiten als Kalenderdatei (Mo, Di, Fr um 7:30) ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => { window.__kb.S.db.plan = { id: 'pl', t: Date.now(), name: 'PPL', tage: ['start-push', 'start-pull', 'start-beine'] }; });
    const [ics2] = await Promise.all([p.waitForEvent('download'), p.click(k('kal-speichern'))]);
    const ics2Text = fs.readFileSync(await ics2.path(), 'utf8');
    ok(/SUMMARY:Training: Push/.test(ics2Text) && /SUMMARY:Training: Beine/.test(ics2Text) && /DESCRIPTION:Geplant im Kraftbuch: Bankdrücken/.test(ics2Text), breite + ' px: Kalendertermine tragen die Plantage ' + (ics2Text.match(/SUMMARY:.*/g) || []).join(' | '));
    await p.evaluate(() => { window.__kb.S.db.plan = null; });
    const rang = await p.evaluate(() => { const S = window.__kb.S; S.nutzer = { uid: 'ich1' }; S.freunde = { liste: [{ uid: 'f1', name: 'Lea', woche: 2, saetze: 30, t: Date.now() }, { uid: 'f2', name: 'Tom', woche: 5, saetze: 80, t: Date.now() - 20 * 864e5 }], t: Date.now() };
      const el = window.__kb.wochenRangliste(); document.body.append(el); const r = [...el.querySelectorAll('.rang-zeile')].map((z) => z.textContent); el.remove(); S.nutzer = null; S.freunde = null; return r; });
    ok(/^1.*Lea.*30/.test(rang[0]) && rang.some((z) => /Tom.*0/.test(z)) && rang.length === 3, breite + ' px: Wochen-Rangliste (alter Stand zählt 0) ' + JSON.stringify(rang));
    // ab 3.60: Monatsrückblick (Uhr auf den 3. des Monats gestellt, Trainings im Vormonat)
    const monat = await p.evaluate(() => { const K = window.__kb, S = K.S, d = new Date(); d.setDate(3); d.setHours(10); const echt = Date.now, t0 = d.getTime(); Date.now = () => t0;
      const v = new Date(d.getFullYear(), d.getMonth() - 1, 10).getTime();
      for (let i = 0; i < 3; i++) S.db.trainings['mo' + i] = { id: 'mo' + i, t: v, start: v + i * 864e5, ende: v + i * 864e5 + 3600e3, name: 'X', uebungen: [{ u: 'kniebeugen', saetze: Array.from({ length: 12 }, () => ({ kg: 100, wdh: 10, art: 'n', ok: true })) }] };
      S.db.einst.monatGesehen = null; K.zeige('training'); const z = document.querySelector('[data-k="hinweis-zeile"]'); if (z) z.click(); const el = document.querySelector('[data-k="monat-karte"]'), txt = el ? el.textContent : '';
      Date.now = echt; for (let i = 0; i < 3; i++) delete S.db.trainings['mo' + i]; S.dialog = null; return txt; });
    ok(/Dein /.test(monat) && /\d+\s*Trainings/.test(monat) && /Tonnen/.test(monat) && /Kniebeugen/.test(monat), breite + ' px: Monatsrückblick ' + monat);
    await p.evaluate(() => window.__kb.render());
    // ab 3.108: „Satz sagen“ entfernt (Fabian will es nicht)
    await vs(p, 'start-push'); await p.waitForSelector(k('ok-0-0'));
    ok(!(await p.$(k('sprach-knopf'))), breite + ' px: Kein Knopf „Satz sagen“ im Training (ab 3.108)');
    // ab 3.115: Live-Summe im Kopf des Trainings
    ok(!/Sätze? ·|\d Sätze?$/.test(await p.textContent('.training-info p')), breite + ' px: Live-Summe erst nach dem ersten Satz');
    await p.evaluate(() => { const K = window.__kb, s = K.S.aktiv.uebungen[0].saetze[0]; s.kg = 80; s.wdh = 5; s.ok = true; s.art = null; K.render(); });
    const live = await p.textContent('.training-info p');
    ok(/1 Satz · 400 kg/.test(live), breite + ' px: Live-Summe im Training ' + live);
    // ab 3.135: bestes Gewicht je Wiederholungszahl auf der Übungsseite
    const jw = await p.evaluate(async () => { const K = window.__kb, S = K.S, alt = JSON.stringify(S.aktiv), t0 = Date.now() - 864e5; S.db.trainings.jw1 = { id: 'jw1', start: t0, ende: t0 + 3600000, t: t0, name: 'x', uebungen: [{ u: 'kh-rudern', saetze: [{ ok: true, kg: 30, wdh: 5 }, { ok: true, kg: 25, wdh: 8 }] }] };
      S.aktiv = null; K.zeige('uebung', { id: 'kh-rudern' }); await new Promise((r) => setTimeout(r, 50)); const k = document.querySelector('[data-k="je-wdh-auf"]'); if (k) k.click(); const r = (document.querySelector('[data-k="je-wdh-8"]') || {}).textContent;
      delete S.db.trainings.jw1; S.jeWdhAuf = false; S.aktiv = JSON.parse(alt); K.zeige('training'); return r; });
    ok(/25 × 8/.test(jw || ''), breite + ' px: Bestes Gewicht je Wiederholungszahl ' + jw);
    // ab 3.133: Anzeige-Merker landen nicht im gespeicherten Training
    const sauber = await p.evaluate(async () => { const K = window.__kb, alt = JSON.stringify(K.S.aktiv); const A = K.S.aktiv, id = A.id; A.letzter = [0, 0]; A.uebungen[0].offen = true; A.uebungen[0].saetze[0] = { ok: true, kg: 40, wdh: 8 }; K.render();
      document.querySelector('[data-k="beenden"]').click(); document.querySelector('[data-k="beenden-ja"]').click(); await new Promise((r) => setTimeout(r, 100));
      const tr = K.S.db.trainings[id], r = !!tr && !('letzter' in tr) && !tr.uebungen.some((x) => 'offen' in x); delete K.S.db.trainings[id]; K.S.dialog = null; K.S.planAend = null; K.S.aktiv = JSON.parse(alt); K.S.timer = null; K.render(); return r; });
    ok(sauber, breite + ' px: Anzeige-Merker nicht im Verlauf gespeichert');
    // ab 3.132: „Als Nächstes“ folgt dem zuletzt abgehakten Satz (nicht dem übersprungenen Aufwärmsatz davor)
    const nx = await p.evaluate(() => { const K = window.__kb, A = K.S.aktiv, alt = JSON.stringify(A); for (const s of A.uebungen[1].saetze) { s.ok = true; s.kg = 40; s.wdh = 8; } A.letzter = [1, A.uebungen[1].saetze.length - 1]; K.S.timer = { ende: Date.now() + 60000, dauer: 60000 }; K.render();
      const t = (document.querySelector('[data-k="timer-naechst"]') || {}).textContent || ''; const n = K.uebung(A.uebungen[2].u).name; K.S.aktiv = JSON.parse(alt); K.S.timer = null; K.render(); return [t, n]; });
    ok(nx[0].includes(nx[1]), breite + ' px: „Als Nächstes“ nennt die nächste Übung nach der laufenden ' + JSON.stringify(nx));
    // ab 3.132: fertige Übung klappt ein, sobald bei einer anderen abgehakt wird
    const zu = await p.evaluate(async () => { const K = window.__kb, A = K.S.aktiv, alt = JSON.stringify(A.uebungen), frisch = A.letzter;
      A.uebungen[0].saetze.forEach((s) => { s.ok = true; s.kg = 40; s.wdh = 8; }); K.S.rirFrage = null; A.letzter = [1, 0]; K.render(); const zeile = !!document.querySelector('[data-k="auf-0"]');
      if (zeile) document.querySelector('[data-k="auf-0"]').click(); const offen = !!document.querySelector('[data-k="ok-0-0"]'); A.uebungen = JSON.parse(alt); A.letzter = frisch; K.render(); return [zeile, offen]; });
    ok(zu[0] && zu[1], breite + ' px: Fertige Übung klappt ein und wieder auf ' + JSON.stringify(zu));
    // ab 3.131: Stoppuhr meldet die Zielzeit (Plank)
    const zielDa = await p.evaluate(async () => { const K = window.__kb; K.S.aktiv.uebungen.push({ u: 'plank', ziel: 20, bis: 45, offen: true, saetze: [{ ok: false }] }); const xi = K.S.aktiv.uebungen.length - 1; K.render();
      document.querySelector('[data-k="stoppuhr-' + xi + '-0"]').click(); K.S.aktiv.stoppuhr.start -= 46000; await new Promise((r) => setTimeout(r, 600));
      const da = document.querySelector('[data-k="stoppuhr-' + xi + '-0"]').classList.contains('ziel-da'); K.S.aktiv.uebungen.pop(); K.S.aktiv.stoppuhr = null; K.render(); return da; });
    ok(zielDa, breite + ' px: Stoppuhr meldet die Zielzeit');
    // ab 3.130: Leiste über der Zahlentastatur („Weiter“, „Satz fertig“)
    if (breite < 800) {
      const tast = await p.evaluate(async () => { const K = window.__kb, z = () => new Promise((r) => setTimeout(r, 100)), feld = document.querySelector('[data-k="kg-0-1"]'); feld.focus(); await z();
        document.querySelector('[data-k="tast-weiter"]').click(); const a = document.activeElement.dataset.k; document.querySelector('[data-k="tast-fertig"]').click(); await z(); return [a, K.S.aktiv.uebungen[0].saetze[1].ok]; });
      ok(tast[0] === 'wdh-0-1', breite + ' px: Tastaturleiste „Weiter“ springt von kg zu Wiederholungen ' + JSON.stringify(tast));
      // ab 3.140: Scheiben pro Seite direkt über der Tastatur
      const platten = await p.evaluate(async () => { const K = window.__kb, A = K.S.aktiv, u = A.uebungen[0].u; A.uebungen[0].u = 'bankdruecken'; A.uebungen[0].saetze.push({ ok: false }); K.render(); const si = A.uebungen[0].saetze.length - 1, f = document.querySelector('[data-k="kg-0-' + si + '"]'); f.focus(); f.value = '80'; f.dispatchEvent(new Event('input', { bubbles: true }));
        const t = document.querySelector('[data-k="tast-platten"]').textContent; f.value = ''; f.blur(); A.uebungen[0].saetze.pop(); A.uebungen[0].u = u; K.render(); return t; });
      ok(/^Pro Seite: (25 \+ 5|20 \+ 10) kg$/.test(platten), breite + ' px: Scheiben pro Seite beim Eintragen ' + JSON.stringify(platten));
    }
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.S.timer = null; K.S.rirFrage = null; K.zeige('training'); });
    // ab 3.115: beendetes Training bearbeiten (kg ändern, Satz löschen mit Rückgängig, Satz dazu, Datum, Übung dazu)
    {
      const v = Date.now() - 3 * 864e5;
      await p.evaluate((v) => { const K = window.__kb; K.S.db.trainings['edit1'] = { id: 'edit1', t: v, start: v, ende: v + 3600e3, name: 'Editprobe', uebungen: [{ u: 'bankdruecken', ziel: 8, bis: 10, pause: null, saetze: [{ kg: 80, wdh: 8, art: 'n', ok: true }, { kg: 80, wdh: 7, art: 'n', ok: true }] }] }; K.zeige('tr', { id: 'edit1' }); }, v);
      await p.waitForSelector(k('tr-edit')); await p.click(k('tr-edit')); await p.waitForSelector(k('edit-kg-0-0'));
      await p.fill(k('edit-kg-0-0'), '82,5'); await p.fill(k('edit-wdh-0-1'), '9');
      let t = await p.evaluate(() => window.__kb.S.db.trainings.edit1);
      ok(t.uebungen[0].saetze[0].kg === 82.5 && t.uebungen[0].saetze[1].wdh === 9 && t.t > v, breite + ' px: Training bearbeiten: kg und Wdh geändert und sofort gespeichert');
      await p.fill(k('edit-wdh-0-1'), '0');
      ok((await p.getAttribute(k('edit-wdh-0-1'), 'aria-invalid')) === 'true' && (await p.evaluate(() => window.__kb.S.db.trainings.edit1.uebungen[0].saetze[1].wdh)) === 9, breite + ' px: Training bearbeiten: ungültige Eingabe wird nicht gespeichert');
      await p.fill(k('edit-wdh-0-1'), '9');
      await p.click(k('edit-satz-dazu-0')); await p.click(k('edit-satz-weg-0-0'));
      t = await p.evaluate(() => window.__kb.S.db.trainings.edit1);
      ok(t.uebungen[0].saetze.length === 2 && t.uebungen[0].saetze[0].kg === 80, breite + ' px: Training bearbeiten: Satz dazu und gelöscht');
      const rueck = await p.evaluate(() => { const K = window.__kb; if (K.S.rueck) K.rueckgaengig(); return K.S.db.trainings.edit1.uebungen[0].saetze.length; });
      ok(rueck === 3, breite + ' px: Training bearbeiten: Rückgängig bringt den Satz zurück (' + rueck + ')');
      await p.fill(k('edit-datum'), new Date(v - 40 * 864e5).toISOString().slice(0, 10)); await p.waitForSelector(k('edit-datum'));
      t = await p.evaluate(() => window.__kb.S.db.trainings.edit1);
      ok(Math.abs(t.start - (v - 40 * 864e5)) < 2 * 864e5 && t.ende - t.start === 3600e3, breite + ' px: Training bearbeiten: Datum geändert, Dauer bleibt');
      await p.evaluate(() => { const K = window.__kb; K.S.dialog = { art: 'wahl', fuer: 'tr-edit', gew: [] }; K.render(); });
      await p.evaluate(() => window.__kb.trEditUebungenDazu(['kniebeugen']));
      ok((await p.evaluate(() => window.__kb.S.db.trainings.edit1.uebungen.length)) === 2, breite + ' px: Training bearbeiten: Übung dazu');
      const vorN = await p.evaluate(() => Object.keys(window.__kb.S.db.trainings).length);
      await p.evaluate(() => { const K = window.__kb; K.zeige('verlauf'); });
      await p.waitForSelector(k('tr-nachtragen')); await p.click(k('tr-nachtragen'));
      await p.evaluate(() => { const K = window.__kb; K.S.dialog = null; K.S.trEdit = null; K.render(); });
      await p.evaluate(() => window.__kb.trNachtragen(['bankdruecken', 'kniebeugen']));
      await p.waitForSelector(k('edit-name')); await p.fill(k('edit-name'), 'Beine nachgetragen');
      const nach = await p.evaluate(() => Object.values(window.__kb.S.db.trainings).find((t) => t.nachgetragen));
      ok(nach && nach.name === 'Beine nachgetragen' && nach.uebungen.length === 2 && nach.uebungen[0].saetze.every((s) => s.ok && s.wdh > 0) && nach.start < Date.now(), breite + ' px: Training nachtragen legt ein bearbeitbares Training für gestern an');
      await p.evaluate((id) => { const K = window.__kb; delete K.S.db.trainings[id]; K.S.trEdit = null; K.S.stapel = []; K.zeige('training'); K.zeige('tr', { id: 'edit1' }); K.S.trEdit = 'edit1'; K.render(); }, nach.id);
      ok(!(await layout(p)).length, breite + ' px: Training bearbeiten: Layout ' + JSON.stringify(await layout(p)));
      await p.evaluate(() => { const K = window.__kb; K.S.dialog = null; K.S.hinweis = null; delete K.S.db.trainings.edit1; K.S.trEdit = null; K.zeige('training'); });
    }
    // ab 3.115: Favoriten
    {
      await p.evaluate(() => { const K = window.__kb; K.S.db.einst.fav = {}; K.zeige('uebung', { id: 'bankdruecken' }); });
      await p.waitForSelector(k('fav-bankdruecken')); await p.click(k('fav-bankdruecken'));
      ok(await p.evaluate(() => !!window.__kb.S.db.einst.fav.bankdruecken) && (await p.getAttribute(k('fav-bankdruecken'), 'aria-pressed')) === 'true', breite + ' px: Favorit gesetzt');
      await p.evaluate(() => { const K = window.__kb; K.zeige('uebungen'); });
      await p.waitForSelector(k('gruppe-Favoriten')); await p.click(k('gruppe-Favoriten'));
      const fl = await p.locator('.ue-zeile').count();
      ok(fl === 1 && /Bankdrücken/.test(await p.textContent('.ue-zeile')), breite + ' px: Filter Favoriten zeigt nur Favoriten (' + fl + ')');
      ok(!(await layout(p)).length, breite + ' px: Favoriten Layout ' + JSON.stringify(await layout(p)));
      await p.evaluate(() => { const K = window.__kb; K.S.db.einst.fav = {}; K.S.para = {}; K.zeige('training'); });
    }
    // ab 3.117: Vorlage duplizieren
    {
      const n0 = await p.evaluate(() => Object.values(window.__kb.S.db.vorlagen).filter((v) => !v.weg).length);
      await p.evaluate(() => { const K = window.__kb; K.zeige('vorlage', { id: 'start-push' }); });
      await p.waitForSelector(k('v-duplizieren')); await p.click(k('v-duplizieren'));
      const n1 = await p.evaluate(() => { const V = Object.values(window.__kb.S.db.vorlagen).filter((v) => !v.weg); return [V.length, V.some((v) => /\(Kopie\)/.test(v.name))]; });
      ok(n1[0] === n0 + 1 && n1[1], breite + ' px: Vorlage dupliziert');
      await p.evaluate(() => { const K = window.__kb; for (const v of Object.values(K.S.db.vorlagen)) if (/\(Kopie\)/.test(v.name)) delete K.S.db.vorlagen[v.id]; K.S.hinweis = null; K.zeige('training'); });
    }
    // ab 3.119: Plus-/Minus-Knöpfe am Gewicht
    {
      await p.evaluate(() => { window.__kb.S.db.einst.plusMinus = true; });
      await vs(p, 'start-push'); await p.waitForSelector(k('plus-0-0'));
      await p.fill(k('kg-0-0'), '60'); await p.evaluate(() => window.__kb.render()); await p.click(k('plus-0-0')); await p.click(k('plus-0-0')); await p.click(k('minus-0-0'));
      const w = await p.inputValue(k('kg-0-0'));
      ok(w === '62,5', breite + ' px: Plus/Minus ändert das Gewicht (' + w + ')');
      ok(!(await layout(p)).length, breite + ' px: Plus/Minus Layout ' + JSON.stringify(await layout(p)));
      await p.evaluate(() => { const K = window.__kb; K.S.db.einst.plusMinus = false; K.S.aktiv = null; K.S.timer = null; K.S.rirFrage = null; K.zeige('training'); });
    }
    // ab 3.120: Vorlagen-Ordner
    {
      await p.evaluate(() => { const K = window.__kb; K.S.db.vorlagen['start-pull'].ordner = 'Mein Split'; K.zeige('training'); });
      await p.waitForSelector(k('ordner-kopf-Mein Split'));
      const vor = await p.locator('[data-k="ordner-Mein Split"] .kachel').count();
      await p.click(k('ordner-kopf-Mein Split'));
      const nach = await p.locator('[data-k="ordner-Mein Split"] .kachel').count();
      ok(vor === 1 && nach === 0 && (await p.locator(k('vorlagen-ordner') + ' > .raster .kachel').count()) >= 1, breite + ' px: Vorlagen-Ordner gruppiert und klappt zu (' + vor + '/' + nach + ')');
      await p.evaluate(() => { window.__kb.zeige('vorlage', { id: 'start-pull' }); }); await p.waitForSelector(k('vorlage-ordner'));
      ok((await p.inputValue(k('vorlage-ordner'))) === 'Mein Split', breite + ' px: Ordnerfeld in der Vorlage');
      ok(!(await layout(p)).length, breite + ' px: Ordner Layout ' + JSON.stringify(await layout(p)));
      await p.evaluate(() => { const K = window.__kb; delete K.S.db.vorlagen['start-pull'].ordner; K.S.ordnerZu = {}; K.zeige('training'); });
    }
    ok(!fehler.length, breite + ' px Nachtschicht: keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // ab 3.150: das erste Mal mit einer Übung (Startgewicht, größere Schritte, kein Satz ohne Gewicht)
  for (const [breite, schema] of [[390, 'light'], [320, 'dark'], [1280, 'light']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema), platz = (x) => p.getAttribute(k(x), 'placeholder');
    await vs(p, 'start-push');
    const stange = await platz('kg-0-0') === '20' && /leeren Stange/.test(await p.textContent(k('erstes-mal-0'))); await oeffne(p, 2); const hantel = /je Hantel/.test(await p.textContent(k('erstes-mal-2'))); await oeffne(p, 4); // ab 3.285 nacheinander: nur eine Übung ist offen
    ok(stange && hantel && !(await platz('kg-4-0')) && !(await layout(p)).length, breite + ' px: Erstes Mal: leere Stange, leichte Hanteln, am Kabel keine Zahl');
    await oeffne(p, 4); await p.click(k('ok-4-0'));
    ok(await p.evaluate(() => !window.__kb.S.aktiv.uebungen[4].saetze[0].ok && document.activeElement.dataset.k === 'kg-4-0') && /Gewicht/.test(await p.textContent(k('hinweis'))), breite + ' px: Haken ohne Gewicht: Satz bleibt offen, das Feld ist bereit');
    await oeffne(p, 0); await p.click(k('ok-0-0')); await p.click(k('rir-0-0-4'));
    ok(await platz('kg-0-1') === '25' && !(await p.$(k('erstes-mal-0'))), breite + ' px: Erstes Mal mit viel Luft: 20 → 25 kg');
    await oeffne(p, 1); await p.fill(k('kg-1-0'), '40'); await p.fill(k('wdh-1-0'), '3'); await p.click(k('ok-1-0')); await p.click(k('rir-1-0-0'));
    ok(await platz('kg-1-1') === '32,5', breite + ' px: Erstes Mal viel zu schwer (40 kg × 3): ' + await platz('kg-1-1') + ' kg');
    const w = await p.evaluate(() => { const K = window.__kb, t = Date.now() - 864e5, tr = (u, kg, ort) => ({ id: 'v' + u + (ort || ''), name: 'A', t, start: t, ende: t + 36e5, uebungen: [{ u, ort, saetze: [{ kg, wdh: 8, art: 'n', ok: true }] }] }), r = (u) => K.startGewicht({ u, ziel: 8 }, null);
      K.S.aktiv = null; K.S.db.trainings = { a: tr('bankdruecken', 80) }; const kh = r('kh-bank'), selbst = r('bankdruecken');
      K.S.db.trainings = { a: tr('kh-bank', 60) }; const lh = r('bankdruecken');
      K.S.db.trainings = { a: tr('beinpresse', 100, 'Altes Gym') }; const presse = r('beinpresse'), frei = r('liegestuetze');
      K.S.db.trainings = { a: tr('bankdruecken', null) }; const leer = r('bankdruecken'); K.S.db.trainings = { a: tr('beinpresse', 0) }; const nullKg = r('beinpresse'); return { kh, selbst, lh, presse, frei, leer, nullKg }; });
    ok(w.kh.kg === 22.5 && w.selbst === null && w.lh.kg <= 60 && w.lh.kg >= 40 && w.presse.kg === null && w.frei === null && w.leer.kg === 20 && w.nullKg === null, breite + ' px: Startgewicht aus der Variante, nie bei Maschinen und Körpergewicht ' + JSON.stringify(w));
    ok(!fehler.length, breite + ' px: Erstes Mal ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.151: Assistenzmaschine, das Gewicht ist eine Hilfe (weniger ist besser)
  for (const [breite, schema] of [[390, 'light'], [320, 'dark'], [834, 'light'], [1280, 'dark']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema);
    const w = await p.evaluate(() => {
      const K = window.__kb, u = 'assisted-pull-ups', tag = 864e5;
      const tr = (id, alter, kg, wdh) => ({ id, name: 'A', t: 1, start: Date.now() - alter * tag, ende: Date.now() - alter * tag + 36e5, uebungen: [{ u, ziel: 8, bis: 12, saetze: [0, 1, 2].map(() => ({ kg, wdh, ok: true, art: 'n' })) }] });
      K.S.db.trainings = { a: tr('a', 9, 45, 12), b: tr('b', 2, 40, 12) };
      K.S.db.vorlagen.hilfe = { id: 'hilfe', name: 'Hilfe', t: 1, uebungen: [{ u, saetze: 3, ziel: 8, bis: 12 }] };
      K.zeige('training'); return true;
    });
    await vs(p, 'hilfe');
    const platz = (x) => p.getAttribute(k(x), 'placeholder');
    ok(w && await platz('kg-0-0') === '37,5' && /Hilfe/.test(await p.textContent('.satz.kopfzeile')), breite + ' px: Hilfe: alle Sätze geschafft → weniger Hilfe (' + await platz('kg-0-0') + ')');
    await satz(p, 0, 0, '45', '12');
    ok(!(await p.$(k('rekord-0-0'))), breite + ' px: Hilfe: mehr Hilfe ist kein Rekord');
    await satz(p, 0, 1, '35', '8');
    ok(/weniger Hilfe/.test((await p.textContent(k('satz-0-1')))) && !(await layout(p)).length, breite + ' px: Hilfe: weniger Hilfe ist ein Rekord ' + JSON.stringify(await layout(p)));
    await satz(p, 0, 2, '50', '3'); await p.evaluate(() => { const K = window.__kb; K.S.aktiv.uebungen[0].saetze.push({ kg: null, wdh: null, ok: false, art: 'n' }); K.S.aktiv.uebungen[0].saetze[2].rir = 0; K.render(); });
    ok(+(await platz('kg-0-3')).replace(',', '.') > 50, breite + ' px: Hilfe: viel zu schwer → mehr Hilfe (' + await platz('kg-0-3') + ')');
    await beenden(p);
    await p.evaluate(() => { const K = window.__kb; K.S.dialog = null; K.zeige('uebung', { id: 'assisted-pull-ups' }); });
    const seite = await p.textContent('#app');
    ok(/Wenigste Hilfe35 kg/.test(seite) && /Weniger ist besser/.test(seite) && !/Geschätztes Maximum|Kraftrechner|Höchstgewicht/.test(seite) && await p.locator('svg.kurve').count() >= 1 && !(await layout(p)).length, breite + ' px: Hilfe: Übungsseite zeigt wenigste Hilfe und Kurve ' + JSON.stringify(await layout(p)));
    if (process.env.BILDER) await p.screenshot({ path: process.env.BILDER + '/hilfe-' + breite + '.png', fullPage: true });
    await p.evaluate(() => window.__kb.zeige('fortschritt', { teil: 'kraft' }));
    ok(/35 kg Hilfe, [-−]10 kg/.test(await p.textContent(k('kraft-assisted-pull-ups'))), breite + ' px: Hilfe: Fortschritt zählt weniger Hilfe als besser');
    ok(!fehler.length, breite + ' px: Hilfe ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.149: Neu laden auf jeder Ansicht zeigt wieder etwas (bis 3.148 blieb die Übungsseite danach leer)
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light'), leer = [];
    // mit Verlauf zur Übung, sonst trat der Fehler nicht auf
    await p.evaluate(() => { const K = window.__kb, t = Date.now() - 864e5; K.S.db.trainings.neuladen = { id: 'neuladen', name: 'A', t, start: t, ende: t + 36e5, uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }] }] }; localStorage.setItem('kb-db', JSON.stringify(K.S.db)); });
    for (const [a, para] of [['uebung', { id: 'bankdruecken' }], ['fortschritt', { teil: 'koerper' }], ['fortschritt', { teil: 'muskeln' }], ['verlauf'], ['essen'], ['profil'], ['mehr'], ['laufen'], ['recht'], ['training']]) {
      await p.evaluate(([x, y]) => window.__kb.zeige(x, y || {}), [a, para]); await p.waitForTimeout(350);
      await p.reload();
      await p.waitForSelector('.tabs', { timeout: 3000 }).catch(() => leer.push(a));
    }
    ok(!leer.length && !fehler.length, 'Neu laden auf jeder Ansicht: ' + leer.join(', ') + ' ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.159: laufende Pause übersteht Neuladen; wer neu anfängt, bekommt nach dem ersten Training keine „Neu“-Karte
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await vs(p, 'start-push'); await p.waitForSelector(k('ok-0-0'));
    await satz(p, 0, 0, '60', '8');
    ok(!!(await p.$(k('timer'))), 'Pausenleiste läuft');
    await p.reload(); await p.waitForSelector(k('timer'));
    ok(!!(await p.$(k('timer'))) && !!(await p.$(k('ok-0-0'))) && !(await p.$('.tabs')), 'Pause läuft nach dem Neuladen weiter, das Training ist wieder offen (3.159, 3.272)');
    await beenden(p); await p.click(k('fertig-zu'));
    ok(!(await p.$(k('neu-karte'))), 'Nach dem allerersten Training keine Karte „Neu im Kraftbuch“ (3.159)');
    ok(!fehler.length, 'keine Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.154: Sanfter Anfang. Neue ohne Verlauf machen 2 Wochen höchstens 2 Sätze, der Plan selbst bleibt voll
  for (const breite of [390, 820, 1280]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, breite === 390 ? 'light' : 'dark');
    const bild = async (n) => { ok(!(await layout(p)).length, breite + ' px sanft ' + n + ': ' + (await layout(p)).join(', ')); if (process.env.BILDER) await p.screenshot({ path: process.env.BILDER + '/sanft-' + n + '-' + breite + '.png' }); };
    await p.evaluate(() => window.__kb.zeige('plan')); await p.waitForSelector(k('plan-sanft'));
    ok(await p.isChecked(k('plan-sanft')), breite + ' px: Plan erstellen bietet ohne Verlauf „Sanft anfangen“ an'); await bild('plan');
    await p.click(k('plan-uebernehmen'));
    const voll = await p.evaluate(() => { const K = window.__kb, P = K.S.db.plan; return { sanft: P.sanft, s: K.S.db.vorlagen[P.tage[0]].uebungen.map((x) => x.saetze) }; });
    ok(voll.sanft && voll.s.some((n) => n > 2) && /sanfter Anfang/.test(await p.textContent(k('naechstes'))), breite + ' px: Plan bleibt voll, Startseite sagt „sanfter Anfang“'); await bild('start');
    await p.click(k('naechstes-start')); await p.waitForSelector(k('sanft-band'));
    const saetze = () => p.evaluate(() => window.__kb.S.aktiv.uebungen.map((x) => x.saetze.filter((s) => s.art !== 'w').length));
    ok((await saetze()).every((n) => n <= 2), breite + ' px: im Training höchstens 2 Arbeitssätze'); await bild('training');
    await p.click(k('sanft-band-aus'));
    ok(String(await saetze()) === String(voll.s) && !(await p.$(k('sanft-band'))) && !(await p.evaluate(() => window.__kb.S.db.plan.sanft)), breite + ' px: „Alle Sätze“ holt die vollen Sätze zurück');
    // wieder an: ein sanftes Training beenden bietet keine Kürzung des Plans an
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.S.db.plan.sanft = true; K.zeige('training'); });
    await p.click(k('naechstes-start')); await satz(p, 0, 0, '40', '8'); await satz(p, 0, 1, '40', '8'); await beenden(p);
    ok(await p.evaluate(() => !(window.__kb.S.planAend && window.__kb.S.planAend.liste.some((a) => a.typ === 'saetze'))), breite + ' px: sanftes Training will den Plan nicht kürzen');
    await p.click(k('fertig-zu')); await p.click(k('plan-ansehen')); await p.waitForSelector(k('mp-sanft')); await bild('meinplan');
    // nach 2 Wochen ist es vorbei
    await p.evaluate(() => { const K = window.__kb, tr = Object.values(K.S.db.trainings)[0]; tr.start -= 15 * 864e5; tr.ende -= 15 * 864e5; K.zeige('training'); });
    ok(!/sanfter Anfang/.test(await p.textContent(k('naechstes'))), breite + ' px: nach 2 Wochen wieder normal');
    await p.click(k('naechstes-start'));
    ok(!(await p.$(k('sanft-band'))) && (await saetze()).some((n) => n > 2), breite + ' px: nach 2 Wochen volle Sätze');
    // wer schon trainiert hat, wird nicht gefragt
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.zeige('plan'); });
    ok(!(await p.$(k('plan-sanft'))), breite + ' px: mit Verlauf kein „Sanft anfangen“');
    ok(!fehler.length, breite + ' px: sanfter Anfang ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.155: Zählregel. Gewicht einer Hantel, Wiederholungen je Seite, beides zählt beim bewegten Gewicht; ältere abschaltbar ebenso
  for (const breite of [360, 390, 820, 1280]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, breite === 390 ? 'light' : 'dark');
    const bild = async (n) => { ok(!(await layout(p)).length, breite + ' px zählen ' + n + ': ' + (await layout(p)).join(', ')); if (process.env.BILDER) await p.screenshot({ path: process.env.BILDER + '/zaehl-' + n + '-' + breite + '.png' }); };
    await p.evaluate(() => { const K = window.__kb; K.S.db.vorlagen.zaehl = { id: 'zaehl', name: 'Zählen', t: 1, uebungen: ['ausfall', 'kh-bank', 'kh-rudern', 'goblet', 'bankdruecken'].map((u) => ({ u, saetze: 1, ziel: 8 })) }; K.zeige('training'); });
    await vs(p, 'zaehl'); await p.waitForSelector(k('ok-0-0'));
    const regel = async (i) => { await oeffne(p, i); return (await p.$(k('zaehl-' + i))) ? p.textContent(k('zaehl-' + i)) : ''; };
    ok((await regel(0)) === 'Gewicht je Hantel · Wiederholungen je Seite' && (await regel(1)) === 'Gewicht je Hantel' && (await regel(2)) === 'Wiederholungen je Seite' && !(await regel(3)) && !(await regel(4)), breite + ' px: Regel steht an den richtigen Übungen');
    await bild('training');
    for (let i = 0; i < 5; i++) await satz(p, i, 0, '10', '8');
    await beenden(p);
    // Ausfallschritte 2 Hanteln × 2 Beine = 320, Bankdrücken 2 Hanteln = 160, Rudern 2 Seiten = 160, Goblet und Stange = 80
    const moved = () => p.evaluate(() => { const K = window.__kb, tr = Object.values(K.S.db.trainings)[0]; K.zeige('tr', { id: tr.id }); return tr.je; });
    ok((await moved()) === 1 && /800 kg bewegt/.test(await p.textContent('main')), breite + ' px: bewegtes Gewicht zählt beide Hanteln und Seiten');
    await p.evaluate(() => { delete Object.values(window.__kb.S.db.trainings)[0].je; }); await moved();
    ok(/800 kg bewegt/.test(await p.textContent('main')), breite + ' px: ältere Trainings zählen gleich (ab 3.171)');
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'training' })); await p.waitForSelector(k('alt-je')); await bild('einstellung');
    await p.click(k('alt-je')); await moved();
    ok(/400 kg bewegt/.test(await p.textContent('main')), breite + ' px: abgeschaltet zählen ältere wie eingetragen');
    ok(await p.evaluate(() => Object.values(window.__kb.S.db.trainings)[0].uebungen.every((x) => x.saetze.every((s) => s.kg === 10 && s.wdh === 8))), breite + ' px: gespeicherte Sätze unverändert');
    await p.evaluate(() => window.__kb.zeige('uebung', { id: 'ausfall' })); await p.click(k('anleitung-auf')); await p.waitForSelector(k('zaehl-uebung')); await bild('uebung');
    ok(!fehler.length, breite + ' px: Zählregel ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.188: Übungen in der Vorlage eingeklappt, nur die angetippte zeigt alles
  for (const [breite, schema, sprache] of [[320, 'dark', 'de'], [390, 'light', 'de'], [390, 'dark', 'en'], [834, 'light', 'de'], [1280, 'dark', 'de']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema), wo = breite + ' px ' + sprache;
    const bild = async (n) => { ok(!(await layout(p)).length, wo + ' Vorlage ' + n + ': ' + (await layout(p)).join(', ')); if (process.env.BILDER) await p.screenshot({ path: process.env.BILDER + '/vorlage-' + breite + '-' + sprache + '-' + n + '.png' }); };
    await p.evaluate((sp) => { const K = window.__kb; K.S.db.einst.sprache = sp; document.documentElement.lang = sp;
      K.S.db.vorlagen.sieben = { id: 'sieben', name: 'Ganzkörper', t: 1, uebungen: ['bankdruecken', 'kniebeugen', 'kh-rudern', 'schulterdruecken', 'beinbeuger', 'facepull', 'kabelcurls'].map((u) => ({ u, saetze: 3, ziel: 8, bis: 12, pause: null })) };
      Object.assign(K.S.db.vorlagen.sieben.uebungen[1], { aw: 2, pausen: [180] }); Object.assign(K.S.db.vorlagen.sieben.uebungen[5], { ss: 'x' }); Object.assign(K.S.db.vorlagen.sieben.uebungen[6], { ss: 'x' });
      K.zeige('vorlage', { id: 'sieben' }); }, sprache);
    const offen = () => p.locator('.vorlage-karte.offen').count(), namen = () => p.evaluate(() => window.__kb.S.db.vorlagen.sieben.uebungen.map((x) => x.u));
    const hoehe = await p.evaluate(() => [...document.querySelectorAll('.vorlage-karte')].reduce((n, k) => n + k.offsetHeight, 0));
    ok(await offen() === 0 && !(await p.$(k('v-ziel-0'))) && hoehe < 7 * 110, wo + ': sieben Übungen eingeklappt, zusammen ' + hoehe + ' px');
    ok(/3 × 8–12/.test(await p.textContent(k('v-kurz-0'))) && (sprache === 'en' ? /Warm-up 2/ : /Pause je Satz · Aufwärmen 2/).test(await p.textContent(k('v-kurz-1'))), wo + ': die Zeile zeigt Sätze, Pause und Aufwärmen ' + await p.textContent(k('v-kurz-1')));
    await bild('zu');
    await p.click(k('v-auf-3')); await p.click(k('v-saetze-plus-3'));
    ok(await offen() === 1 && await p.textContent(k('v-saetze-3')) === '4', wo + ': angetippt zeigt Sätze, Pause, Aufwärmen');
    await bild('offen');
    const vor = (await p.locator(k('v-auf-5')).boundingBox()).y;
    await p.click(k('v-auf-5'));
    const nach = (await p.locator(k('v-auf-5')).boundingBox()).y, unten = await p.evaluate(() => document.querySelector('.vorlage-karte.offen').getBoundingClientRect().bottom <= document.querySelector('.unten').getBoundingClientRect().top + 1);
    ok(await offen() === 1 && !!(await p.$(k('v-ziel-5'))) && nach <= vor + 2 && unten, wo + ': nur eine offen, sie ist ganz zu sehen (' + Math.round(vor) + ' → ' + Math.round(nach) + ')');
    await p.click(k('v-hoch-5'));
    ok((await namen())[4] === 'facepull' && !!(await p.$(k('v-ziel-4'))), wo + ': beim Verschieben bleibt die offene Übung offen');
    await p.click(k('v-weg-0'));
    ok((await namen()).length === 6 && !!(await p.$(k('v-ziel-3'))), wo + ': Entfernen einer anderen lässt die offene offen');
    await p.focus(k('griff-vorlage-0')); await p.keyboard.press('ArrowDown');
    ok((await namen())[1] === 'kniebeugen' && !!(await p.$(k('v-ziel-3'))), wo + ': Verschieben am Griff geht eingeklappt');
    await p.click(k('v-auf-3')); ok(await offen() === 0, wo + ': zweites Antippen klappt zu');
    if (await p.$(k('v-uebung-dazu'))) { await p.click(k('v-uebung-dazu')); await p.click(k('wahl-dips')); await p.click(k('wahl-los')); } else { await p.fill(k('sam-suche'), 'Dips'); await p.click(k('sam-dips')); await p.click(k('v-auf-6')); } // ab 3.207: am großen Bildschirm aus der Sammlung
    ok(await offen() === 1 && !!(await p.$(k('v-ziel-6'))), wo + ': neu hinzugefügte Übung ist offen');
    // offene Tastatur: wenig Höhe, Feld antippen
    if (breite < 800) { await p.setViewportSize({ width: breite, height: 420 }); await p.click(k('v-ziel-6')); await p.waitForTimeout(400);
      const f = await p.locator(k('v-ziel-6')).boundingBox(); ok(f && f.y >= 0 && f.y + f.height <= 420, wo + ': Feld bei offener Tastatur sichtbar ' + JSON.stringify(f)); await bild('tastatur'); }
    ok(!fehler.length, wo + ': Vorlage ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.157: Vorlage und Plan per Link teilen (ohne Datenbank, Daten im Link, Vorschau, nichts überschreiben)
  for (const breite of [360, 390, 820, 1280]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, breite === 390 ? 'light' : 'dark');
    const bild = async (n) => { ok(!(await layout(p)).length, breite + ' px teilen ' + n + ': ' + (await layout(p)).join(', ')); if (process.env.BILDER) await p.screenshot({ path: process.env.BILDER + '/teilen-' + breite + '-' + n + '.png' }); };
    await p.evaluate(() => { const K = window.__kb, S = K.S; S.db.uebungen['eigen-x'] = { id: 'eigen-x', name: 'Mein Zug', gruppe: 'Rücken', geraet: 'ka', eigen: true, t: 1 };
      S.db.vorlagen.tl = { id: 'tl', name: 'Oberkörper', t: 1, uebungen: [{ u: 'bankdruecken', saetze: 4, ziel: 6, bis: 10, ss: 'a', pause: 120, pausen: [null, 180], wpausen: [60] }, { u: 'eigen-x', saetze: 3, ziel: 10, ss: 'a' }] }; K.zeige('vorlage', { id: 'tl' }); });
    await p.click(k('v-teilen')); await p.waitForSelector(k('teil-kopieren')); await bild('senden');
    const link = await p.evaluate(() => window.__kb.S.dialog.link);
    ok(/#teilen=z\.[A-Za-z0-9_-]+$/.test(link), breite + ' px: Link mit gepackten Daten');
    // Empfänger mit leerem Speicher
    const b2 = await neueSeite(b, breite, 'light'), q = b2.p;
    await q.evaluate((l) => { location.hash = l.slice(l.indexOf('#')); }, link); await q.waitForSelector(k('geteilt-nehmen'));
    ok(/Oberkörper/.test(await q.textContent('.dialog')) && /4 × 6–10/.test(await q.textContent('.dialog')) && /Mein Zug/.test(await q.textContent('.dialog')), breite + ' px: Vorschau zeigt Übungen und Sätze');
    ok(await q.evaluate(() => !location.hash.includes('teilen') && !window.__kb.S.db.vorlagen.tl && Object.keys(window.__kb.S.db.vorlagen).length === 3), breite + ' px: vor dem Bestätigen ist nichts übernommen');
    if (process.env.BILDER) await q.screenshot({ path: process.env.BILDER + '/teilen-' + breite + '-vorschau.png' });
    ok(!(await layout(q)).length, breite + ' px Vorschau: ' + (await layout(q)).join(', '));
    await q.click(k('geteilt-nehmen'));
    const neu = await q.evaluate(() => { const S = window.__kb.S, v = Object.values(S.db.vorlagen).find((x) => x.name === 'Oberkörper'), e = Object.values(S.db.uebungen); return v && { n: Object.keys(S.db.vorlagen).length, id: v.id, ss: v.uebungen[0].ss && v.uebungen[0].ss === v.uebungen[1].ss, pause: v.uebungen[0].pause, satzpausen: JSON.stringify([v.uebungen[0].pausen, v.uebungen[0].wpausen]), eigen: e.length === 1 && v.uebungen[1].u === e[0].id && e[0].id !== 'eigen-x' }; });
    ok(neu && neu.n === 4 && neu.id !== 'tl' && neu.ss && neu.pause === 120 && neu.satzpausen === '[[null,180],[60]]' && neu.eigen, breite + ' px: Vorlage samt eigener Übung neu angelegt ' + JSON.stringify(neu));
    // Plan: ohne eigenen Plan wird er der Plan, mit Plan kommen die Tage als Ordner dazu
    const planLink = await p.evaluate(async () => { const K = window.__kb, V = K.S.db.vorlagen; return K.teilenLink(K.teilPaket('p', 'Zwei Tage', [V.tl, V['start-pull']])); });
    for (const runde of [1, 2]) {
      await q.evaluate((l) => { window.__kb.zeige('training'); location.hash = l.slice(l.indexOf('#')); }, planLink); await q.waitForSelector(k('geteilt-nehmen'));
      await q.click(k('geteilt-nehmen'));
      const s = await q.evaluate(() => { const S = window.__kb.S, l = Object.values(S.db.vorlagen); return { plan: S.db.plan && S.db.plan.name, id: S.db.plan.id, tage: S.db.plan.tage.length, ordner: l.filter((x) => x.ordner === 'Zwei Tage').length, ue: Object.keys(S.db.uebungen).length, n: l.length }; });
      ok(s.plan === 'Zwei Tage' && s.tage === 2 && s.ue === 1 && (runde === 1 ? s.ordner === 0 && s.n === 6 : s.ordner === 2 && s.n === 8), breite + ' px: Plan übernehmen Runde ' + runde + ' ' + JSON.stringify(s));
    }
    await q.evaluate(() => window.__kb.zeige('meinplan')); await q.click(k('mp-teilen')); await q.waitForSelector(k('teil-kopieren'));
    // Fremde Links: prüfen, begrenzen, nie als HTML
    const boese = await p.evaluate(async () => { const K = window.__kb, L = (x) => K.teilenLink(x).then(K.teilLesen);
      const a = await L({ k: 'v', n: '<img src=x onerror=alert(1)>\u202e' + 'x'.repeat(200), t: [{ n: 'T', u: [['__proto__', 3], ['constructor'], ['bankdruecken', 9999, -1, 'a', 1e9, '__proto__', 7], ['q', 3]] }], e: { q: ['<b>fett</b>', '__proto__', 'constructor'] } });
      const riesig = await L({ k: 'v', n: 'x'.repeat(200000), t: [{ u: [['bankdruecken']] }] });
      return { a: a && { name: a.name, fehlt: a.fehlt, x: a.tage[0].uebungen[0], e: a.eigene.get('q') }, riesig, kaputt: await K.teilLesen('#teilen=z.abc'), leer: await L({ t: [] }) }; });
    ok(boese.a && boese.a.name.length === 40 && !/\u202e/.test(boese.a.name) && boese.a.fehlt === 2 && JSON.stringify(boese.a.x) === '{"u":"bankdruecken","saetze":3}' && boese.a.e.gruppe === 'Ganzkörper' && boese.a.e.geraet === 'so' && !boese.riesig && !boese.kaputt && !boese.leer, breite + ' px: fremde Links werden geprüft ' + JSON.stringify(boese));
    await q.evaluate(async () => { const K = window.__kb; const l = await K.teilenLink({ k: 'v', n: '<img src=x>', t: [{ u: [['bankdruecken']] }] }); location.hash = l.slice(l.indexOf('#')); }); await q.waitForSelector(k('geteilt-nehmen'));
    ok(!(await q.$('.dialog img[src="x"]')) && /<img src=x>/.test(await q.textContent('.dialog')), breite + ' px: Namen erscheinen nur als Text');
    await q.click(k('geteilt-zu'));
    ok(!fehler.length && !b2.fehler.length, breite + ' px: Teilen ohne Fehler ' + fehler.concat(b2.fehler).join(' | '));
    await b2.ctx.close(); await ctx.close();
  }
  // Vergessenes Beenden (ab 3.160): liegt der letzte Haken lange zurück, endet das Training dort
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    for (const bisJetzt of [false, true]) {
      await p.evaluate(() => window.__kb.zeige('training'));
      await vs(p, 'start-push'); await p.waitForSelector(k('ok-0-0'));
      await satz(p, 0, 0, '40', '8');
      // 50 Minuten trainiert, letzter Haken vor 5 Stunden
      await p.evaluate(() => { const A = window.__kb.S.aktiv, x = A.uebungen[0].saetze[0]; A.start = Date.now() - 5 * 36e5 - 50 * 6e4; if (x.am) x.am = Date.now() - 5 * 36e5; });
      await p.click(k('beenden'));
      const hinweis = await p.textContent('.dialog');
      ok(/letzter Satz/.test(hinweis) && /50 min/.test(hinweis), 'Beenden sagt, wann der letzte Satz war: ' + hinweis);
      ok(!(await layout(p)).length, 'Beenden-Dialog passt: ' + (await layout(p)).join(', '));
      await p.click(k(bisJetzt ? 'beenden-jetzt' : 'beenden-ja')); await p.waitForSelector(k('fertig-zu'));
      const min = await p.evaluate(() => { const t = Object.values(window.__kb.S.db.trainings).sort((a, b) => b.t - a.t)[0]; return { min: Math.round((t.ende - t.start) / 6e4), am: JSON.stringify(t).includes('"am"') }; });
      ok(min.min === (bisJetzt ? 350 : 50) && !min.am, (bisJetzt ? 'Bis jetzt zählen: ' : 'Dauer endet beim letzten Satz: ') + JSON.stringify(min));
      await p.click(k('fertig-zu'));
    }
    await p.evaluate(() => window.__kb.zeige('training'));
    await vs(p, 'start-push'); await p.waitForSelector(k('ok-0-0')); await satz(p, 0, 0, '40', '8');
    await p.click(k('beenden'));
    ok(!(await p.$(k('beenden-jetzt'))) && !/letzter Satz/.test(await p.textContent('.dialog')), 'Direkt nach dem Satz kein Hinweis');
    ok(!fehler.length, 'Vergessenes Beenden ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // Deutsche Übungsnamen (ab 3.162): neue, frühere und englische Namen finden dieselbe Übung, nichts Gespeichertes hängt am Namen
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await p.click(k('tab-uebungen')); await p.waitForSelector(k('ue-liste'));
    for (const [q, id] of [['Einbeiniges rumänisches Kreuzheben mit Kettlebell', 'rdl'], ['Einarmiges einbeiniges Kettlebell-Romanian Deadlift', 'rdl'],
      ['one arm single leg kettlebell romanian deadlift', 'rdl'], ['Stirndrücken', 'stirndruecken'], ['Skull Crusher', 'stirndruecken'], ['Multipresse Bankdrücken', 'bankdruecken'], ['Shrug', 'shrug']]) {
      await p.fill(k('suche'), q);
      const treffer = await p.evaluate(() => [...document.querySelectorAll('[data-k^="uebung-"]')].slice(0, 6).map((e) => e.dataset.k.slice(7)));
      ok(treffer.some((t) => t === id || t.endsWith(id)), 'Suche „' + q + '“ findet ' + id + ': ' + treffer.join(', '));
    }
    const namen = await p.evaluate(() => { const c = {}; return ['Einarmiges einbeiniges Kettlebell-Romanian Deadlift', 'Einbeiniges rumänisches Kreuzheben, einarmig mit Kettlebell', 'Kurzhantel Preacher Curl', 'Kurzhantel-Preacher-Curl', 'Skullcrusher mit SZ-Stange auf der Schrägbank', 'Langhantel Box-Kniebeuge', 'Kniebeugen'].map((n) => window.__kb.importUebung(n, c)); });
    ok(namen.join() === 'one-arm-single-leg-kettlebell-romanian-deadlift,one-arm-single-leg-kettlebell-romanian-deadlift,db-preacher-curl,db-preacher-curl,sz-schraeg-skull,barbell-box-squat,kniebeugen', 'Import mit früherem und neuem Namen trifft genau die Übung: ' + namen.join());
    const halb = await p.evaluate(() => ['one-arm-single-leg-kettlebell-romanian-deadlift', 'barbell-box-squat', 'smith-machine-bench-press', 'db-preacher-curl'].map((id) => window.__kb.uebung(id).name));
    ok(!halb.some((n) => /Romanian|Deadlift|Box-Kniebeuge Langhantel|^Multipresse|^Kurzhantel Preacher/.test(n)), 'Keine halb englischen Namen: ' + halb.join(' | '));
    ok(!fehler.length, 'Übungsnamen ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.164: schwer und leicht getrennt vergleichen; ganz neuer Bereich rechnet das Gewicht um
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    const start = (ziel, bis) => p.evaluate(([ziel, bis]) => { const K = window.__kb; K.S.aktiv = null; K.S.db.einst.aufwaermAuto = false; const id = 'v' + ziel;
      K.S.db.vorlagen[id] = { id, name: id, t: Date.now(), uebungen: [{ u: 'bankdruecken', saetze: 1, ziel, bis }] }; K.zeige('vorlage', { id }); K.zeige('training'); }, [ziel, bis]);
    await p.evaluate(() => { const K = window.__kb, tag = (id, vor, ziel, bis, kg, wdh) => { const t = Date.now() - vor * 864e5; K.S.db.trainings[id] = { id, name: id, t, start: t, ende: t + 36e5, uebungen: [{ u: 'bankdruecken', ziel, bis, saetze: [{ kg, wdh, art: 'n', ok: true }] }] }; };
      tag('leicht12', 5, 10, 15, 60, 12); tag('schwer', 2, 5, 8, 100, 5); });
    const zeile = async (ziel, bis) => { await start(ziel, bis); await p.click(k('vorlage-start-v' + ziel)); await p.waitForSelector(k('ok-0-0'));
      return { vorher: (await p.textContent(k('vorher-0-0'))).trim(), kg: await p.getAttribute(k('kg-0-0'), 'placeholder') }; };
    const l = await zeile(10, 15), s = await zeile(5, 8), n = await zeile(20, 25);
    ok(l.vorher === '60 × 12' && l.kg === '60' && s.vorher === '100 × 5', '„Zuletzt“ aus dem passenden Wiederholungsbereich (3.164): ' + JSON.stringify([l, s]));
    ok(n.vorher === '100 × 5' && Number(n.kg.replace(',', '.')) > 40 && Number(n.kg.replace(',', '.')) < 75, 'Neuer Bereich: Gewicht umgerechnet statt 100 kg (3.164): ' + JSON.stringify(n));
    ok(!fehler.length, 'Bereiche ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.165: Stange der Multipresse eigens und frei (auch je Gym), krumme Gewichte, Pfund, gespeicherte Trainings unverändert, Aufwärm-Tipp
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await p.evaluate(() => { const K = window.__kb, t = Date.now() - 864e5; K.S.db.einst.aufwaermAuto = false;
      K.S.db.vorlagen.sm = { id: 'sm', name: 'sm', t, uebungen: [{ u: 'smith-machine-squat', saetze: 1, ziel: 8, bis: 12 }] };
      K.S.db.trainings.alt = { id: 'alt', name: 'alt', t, start: t, ende: t + 36e5, uebungen: [{ u: 'smith-machine-squat', ziel: 8, bis: 12, saetze: [{ kg: 40, wdh: 8, art: 'n', ok: true }] }] }; });
    const alt = await p.evaluate(() => JSON.stringify(window.__kb.S.db.trainings.alt));
    ok(await p.evaluate(() => { const K = window.__kb; return K.scheibenFuer(60, 'sm', 'smith-machine-squat').stange === 20; }), 'Multipresse ohne Angabe rechnet wie die Langhantel');
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'gewichte' })); await p.fill(k('sm-stange'), '11,5'); await p.press(k('sm-stange'), 'Tab');
    const krumm = await p.evaluate(() => { const K = window.__kb, u = 'smith-machine-squat', s = K.scheibenFuer(41.5, 'sm', u);
      return { sm: K.S.db.einst.smStange, lh: K.scheibenFuer(60, 'lh').stange, seite: s.seite.join(), rest: s.rest, naechst: K.naechstesGewicht(40, 'sm', 1, u), rund: K.scheibenFuer(40, 'sm', u).rest }; });
    ok(krumm.sm === 11.5 && krumm.lh === 20 && krumm.seite === '15' && krumm.rest === 0 && krumm.naechst === 41.5 && krumm.rund > 0, 'Krumme Stange 11,5 kg: Scheiben und nächstes Gewicht (3.165): ' + JSON.stringify(krumm));
    await p.fill(k('sm-stange'), '500'); await p.press(k('sm-stange'), 'Tab');
    ok(await p.evaluate(() => window.__kb.S.db.einst.smStange) === 11.5, 'Unsinniges Stangengewicht wird nicht gespeichert');
    // Gym je Übung: eigene Stange nur dort, 0 kg erlaubt
    await p.evaluate(() => { const K = window.__kb; K.S.db.einst.ort = { 'smith-machine-squat': 'Studio B' }; K.zeige('training'); });
    await vs(p, 'sm'); await p.waitForSelector(k('ok-0-0'));
    ok(/Aufwärmen/.test(await p.textContent(k('aufwaerm-tipp'))), 'Aufwärmsätze werden an der ersten großen Übung erklärt (3.165)');
    await p.click(k('ue-menue-0')); await menue(p, 'gewicht'); await p.fill(k('sm-stange'), '7'); await p.press(k('sm-stange'), 'Tab');
    const orte = await p.evaluate(() => ({ e: window.__kb.S.db.einst.smOrte, standard: window.__kb.S.db.einst.smStange }));
    ok(orte.e['Studio B'] === 7 && orte.standard === 11.5, 'Stange je Gym gespeichert (3.165): ' + JSON.stringify(orte));
    ok(/Stange 7 kg\): 10, 2,5/.test(await p.textContent(k('scheiben'))), 'Menü zeigt Scheiben für die Multipresse: ' + await p.textContent(k('scheiben')));
    await p.click(k('ue-aufwaermen'));
    ok(!(await p.$(k('aufwaerm-tipp'))), 'Aufwärm-Tipp verschwindet, sobald es einen Aufwärmsatz gibt');
    // Pfund: 45-lb-Stange, Pfund-Scheiben, 5-lb-Schritte; eigene Stange in lb
    const lb = await p.evaluate(() => { const K = window.__kb, u = 'smith-machine-squat', lbKg = (x) => Math.round(x * 45.359237) / 100; K.S.db.einst.lb = { bankdruecken: true, [u]: true };
      const a = K.scheibenFuer(lbKg(225), 'lh', 'bankdruecken'); K.S.db.einst.smOrte['Studio B'] = lbKg(15); const b = K.scheibenFuer(lbKg(135), 'sm', u);
      return { a: [a.stange, a.seite.join(), a.rest, a.einheit], b: [b.stange, b.seite.join(), b.rest], n: Math.round(K.naechstesGewicht(lbKg(135), 'sm', 1, u) / 0.45359237) }; });
    ok(JSON.stringify(lb) === '{"a":[45,"45,45",0,"lb"],"b":[15,"45,10,5",0],"n":140}', 'Pfund: Scheibenrechnung stimmt (3.165): ' + JSON.stringify(lb));
    await p.click(k('ue-menue-0')); await menue(p, 'gewicht');
    ok(await p.inputValue(k('sm-stange')) === '15' && /lb/.test(await p.textContent(k('scheiben'))), 'Menü in Pfund: Stange und Scheiben in lb');
    await p.click(k('ue-zu'));
    ok(await p.evaluate(() => JSON.stringify(window.__kb.S.db.trainings.alt)) === alt, 'Gespeicherte Trainings bleiben unverändert');
    ok(!fehler.length, 'Stangen ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.167: schwer und leicht auch in Rückmeldung und Kurve getrennt; Pfund in Kraftrechner, Tipp und Rückmeldung
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    const bau = (liste, u) => p.evaluate(([liste, u]) => { const K = window.__kb; K.S.db.trainings = {}; liste.forEach(([vor, ziel, bis, kg, wdh], i) => { const t = Date.now() - vor * 864e5, id = 't' + i;
      K.S.db.trainings[id] = { id, name: id, t, start: t, ende: t + 36e5, uebungen: [{ u, ziel, bis, saetze: [{ kg, wdh, art: 'n', ok: true }] }] }; }); }, [liste, u]);
    const rm = () => p.evaluate(() => { const K = window.__kb, tr = Object.values(K.S.db.trainings).sort((a, b) => b.start - a.start)[0]; return K.trainingRueckmeldung(tr)[0]; });
    // schwer steigt, leicht steigt, abwechselnd; letzter Tag leicht
    const gut = []; for (let i = 0; i < 6; i++) gut.push([40 - i * 6, 5, 8, 100 + i * 2.5, 5], [37 - i * 6, 10, 15, 60 + i * 2.5, 12]);
    await bau(gut, 'bankdruecken'); let r = await rm();
    ok(r.diff > 0 && !r.stillstand && r.bereich === '10–15 Wdh', 'Leichter Tag nach schwerem ist kein Rückschritt (3.167): ' + JSON.stringify(r));
    ok(await p.evaluate(() => window.__kb.stagnation('bankdruecken') === null), 'Kein Stillstand auf der Übungsseite, wenn beide Bereiche steigen');
    // echter Stillstand schwer, leicht steigt
    const steht = []; for (let i = 0; i < 7; i++) steht.push([45 - i * 6, 10, 15, 60 + i * 2.5, 12], [42 - i * 6, 5, 8, 100, 5]);
    await bau(steht, 'bankdruecken'); r = await rm(); const s = await p.evaluate(() => window.__kb.stagnation('bankdruecken'));
    ok(r.stillstand && s && s.bereich === '5–8 Wdh' && !s.alle, 'Echter Stillstand wird je Bereich erkannt: ' + JSON.stringify([r.stillstand, s]));
    await p.evaluate(() => window.__kb.zeige('uebung', { id: 'bankdruecken' }));
    ok(await p.locator(k('kurve-legende') + ' li').count() === 2 && await p.locator('.kurve path.linie').count() === 2, 'Kurve: je Bereich eine Linie mit Legende');
    // erstes Mal in einem neuen Bereich
    await bau([[9, 5, 8, 100, 5], [2, 10, 15, 60, 12]], 'bankdruecken'); r = await rm();
    ok(r.diff == null && r.neuerBereich, 'Neuer Bereich statt Rückschritt: ' + JSON.stringify(r));
    // immer gleich: eine Linie, keine Legende, Stillstand wie bisher
    const gleich = []; for (let i = 0; i < 7; i++) gleich.push([45 - i * 6, 8, 12, 80, 10]);
    await bau(gleich, 'bankdruecken'); r = await rm(); await p.evaluate(() => { const K = window.__kb; K.zeige('start'); K.zeige('uebung', { id: 'bankdruecken' }); });
    ok(r.stillstand && r.bereich === null && r.diff === 0 && await p.locator(k('kurve-legende')).count() === 0 && await p.locator('.kurve path.linie').count() === 1, 'Ein Bereich: wie bisher: ' + JSON.stringify(r));
    // Pfund
    const vorher = await p.evaluate(() => { const K = window.__kb; K.S.db.einst.lb = { bankdruecken: true }; return JSON.stringify(K.S.db.trainings); });
    await bau([[9, 8, 12, 61.23, 10], [2, 8, 12, 63.5, 10]], 'bankdruecken'); r = await rm();
    const lbDaten = await p.evaluate(() => JSON.stringify(window.__kb.S.db.trainings));
    await p.evaluate(() => window.__kb.render()); await p.click(k('kraftrechner-auf')); // die Übungsseite ist noch offen
    const rechner = await p.textContent(k('kraftrechner')), seite = await p.textContent('main');
    ok(r.einheit === 'lb' && r.diff === 6.5 && / lb/.test(r.naechstes) && !/ kg/.test(r.naechstes), 'Rückmeldung und Tipp in Pfund: ' + JSON.stringify(r));
    ok(/ lb/.test(rechner) && !/ kg/.test(rechner) && !/\d kg/.test(seite), 'Kraftrechner und Übungsseite in Pfund: ' + rechner.slice(0, 200));
    ok(await p.evaluate(() => JSON.stringify(window.__kb.S.db.trainings)) === lbDaten && vorher.length > 2, 'Gespeicherte Trainings bleiben in kg unverändert');
    ok(!fehler.length, 'Rückmeldung und Kurve ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.170: eigene Übungen beim Tabellen-Import, voller Speicher, Essensfotos in der Sicherung
  { const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    // ab 3.204: ein //-Kommentar mitten in der Zeile hatte Dips und Liegestütze aus den eigenen Übungen genommen
    await p.waitForFunction(() => window.__kb.uebung('dips').name_en);
    ok(await p.evaluate(() => ['dips', 'liegestuetze'].every((id) => { const u = window.__kb.uebung(id); return !u.katalog && u.gruppe === 'Brust'; }) && window.__kb.uebung('liegestuetze').name === 'Liegestütze'), 'Dips und Liegestütze sind eigene Übungen der App');
    const r = await p.evaluate(() => { const K = window.__kb;
      const csv = 'Datum;Uhrzeit;Training;Dauer (min);Übung;Satz;Art;Gewicht (kg);Wiederholungen;Reserve\n2026-01-05;18:00;Zug;60;Nackenzug am Seil XY;1;Normal;22,5;10;';
      const l = K.importLesen(csv), id = l.trainings[0].uebungen[0].u; return { id, name: K.uebung(id).name }; });
    ok(/^eigen-imp-/.test(r.id) && r.name === 'Nackenzug am Seil XY', 'Eigene Übung bleibt beim Import der eigenen Tabelle erhalten ' + r.name);
    await p.evaluate(() => { const K = window.__kb; window.__alt = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'kb-db') throw new Error('voll'); return window.__alt.call(this, k, v); };
      K.S.db.einst.laufen = true; K.zeige('mehr', { teil: 'anzeige' }); });
    await p.click(k('laufen-schalter')); await p.evaluate(() => window.__kb.zeige('training'));
    ok(!!(await p.$(k('speicher-voll'))) && (await layout(p)).length === 0, 'Voller Speicher: Warnung auf der Startseite');
    await p.evaluate(() => { Storage.prototype.setItem = window.__alt; const K = window.__kb; K.S.db.essen.e1 = { id: 'e1', t: Date.now(), zeit: Date.now(), art: 'mittag', foto: true }; K.FOTOS.set('e1', 'data:image/jpeg;base64,AAAA'); K.zeige('mehr', { teil: 'daten' }); });
    const [d] = await Promise.all([p.waitForEvent('download'), p.click(k('export'))]);
    const datei = JSON.parse(fs.readFileSync(await d.path(), 'utf8'));
    ok(datei.essenbilder && datei.essenbilder.e1 === 'data:image/jpeg;base64,AAAA', 'Sicherung enthält die Essensfotos');
    ok(!fehler.length, 'Neue Funde ohne Fehler ' + fehler.join(' | ')); await ctx.close(); }
  // ab 3.172: Zurück aus einer Unterseite der Einstellungen führt zur Übersicht (Fabian), auch in der iPhone-Home-App, wo iOS zusätzlich wischt
  for (const homeApp of [false, true]) {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    if (homeApp) { await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true })); await p.reload(); await p.waitForFunction(() => window.__kb); await p.waitForSelector(k('tab-profil')); }
    const wo = () => p.evaluate(() => window.__kb.S.ansicht + ':' + (window.__kb.S.para.teil || ''));
    for (const weg of homeApp ? ['Knopf', 'Wischen'] : ['Knopf', 'Browser']) {
      await p.evaluate(() => window.__kb.zeige('training')); await p.click(k('tab-profil')); await p.evaluate(() => window.__kb.zeige('mehr')); await p.click(k('einst-daten'));
      if (weg === 'Knopf') await p.click(k('zurueck'));
      else if (weg === 'Browser') await p.evaluate(() => history.back());
      else await p.evaluate(() => { const ev = (n, x, liste) => { const e = new Event(n, { bubbles: true }); Object.defineProperty(e, liste, { value: [{ clientX: x, clientY: 400 }] }); document.body.dispatchEvent(e); };
        ev('touchstart', 5, 'touches'); ev('touchend', 200, 'changedTouches'); setTimeout(() => history.length > 1 && history.state && history.back(), 300); }); // wie das Wischen von iOS: nur mit Eintrag im Verlauf
      await p.waitForTimeout(700);
      ok(await wo() === 'mehr:', (homeApp ? 'Home-App' : 'Browser') + ', ' + weg + ': aus dem Bereich zurück in die Einstellungen ' + await wo());
    }
    ok(!fehler.length, 'Zurück aus den Einstellungen ohne Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  // ab 3.177: Startanimation beim Öffnen (in Tests nur mit __kb_intro)
  { const da = (p) => p.evaluate(() => !!document.querySelector('#intro')), auf = async (o = {}, pfad = '') => {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', ...o.ctx });
      await ctx.addInitScript((a) => { window.__kb_test = window.__kb_intro = true; if (a) localStorage.setItem('kb-aktiv', a); }, o.aktiv || '');
      const p = await ctx.newPage(), fehler = []; p.on('pageerror', (e) => fehler.push(e.message)); await p.goto('http://localhost:' + PORT + '/' + pfad); await p.waitForTimeout(200); return { ctx, p, fehler }; };
    let { ctx, p, fehler } = await auf();
    ok(await da(p), 'Startanimation kommt beim Öffnen');
    await p.waitForTimeout(3600); ok(!await da(p), 'Startanimation geht von selbst');
    ok(await p.evaluate(() => document.querySelector('meta[name=theme-color]').content === '#F5F4F0'), 'Statusleiste wieder wie vorher');
    await p.reload(); await p.waitForTimeout(200); ok(!await da(p), 'nicht beim Neuladen'); ok(!fehler.length, 'Startanimation ohne Fehler ' + fehler.join(' | ')); await ctx.close();
    ({ ctx, p } = await auf()); await p.touchscreen.tap(300, 815); await p.waitForTimeout(450);
    ok(!await da(p) && await p.evaluate(() => window.__kb.S.ansicht === 'training'), 'Antippen überspringt, ohne darunter etwas auszulösen'); await ctx.close();
    for (const [was, o, pfad] of [['Bewegung reduzieren', { ctx: { reducedMotion: 'reduce' } }], ['Link', {}, '#freund-x'], ['laufendem Training', { aktiv: '{"id":"t","start":1,"uebungen":[]}' }]]) {
      ({ ctx, p } = await auf(o, pfad)); ok(!await da(p), 'keine Startanimation bei ' + was); await ctx.close(); } }
  // ab 3.185 (Fabians Training): Aufwärmsätze wie zuletzt, Vorlage übernimmt die Anzahl, fertige Übungen klappen wieder ein, Leisten über der Tastatur
  { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.__kb_test = window.__kb_ios = true; const vv = new EventTarget(); vv.height = 844; vv.offsetTop = 0; vv.scale = 1; window.__vv = vv; Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); });
    const p = await ctx.newPage(), fehler = []; p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto('http://localhost:' + PORT + '/'); await p.waitForSelector(k('start-leer'));
    await p.evaluate(() => { const K = window.__kb, S = K.S, t = Date.now() - 3 * 864e5, s = (kg, wdh, art) => ({ kg, wdh, art, ok: true });
      S.db.einst.reserve = false;
      S.db.trainings.alt = { id: 'alt', t, start: t, ende: t + 3600e3, name: 'B', vorlage: 'vb', uebungen: [{ u: 'rdl', ziel: 6, bis: 10, saetze: [s(60, 12, 'w'), s(100, 10, 'w'), s(130, 8, 'n'), s(130, 7, 'n')] }] };
      S.db.vorlagen.vb = { id: 'vb', name: 'B', t: 1, uebungen: [{ u: 'rdl', saetze: 2, ziel: 6, bis: 10, aw: 2 }, { u: 'kabelrudern', saetze: 3, ziel: 8, bis: 12, aw: 0 }] };
      K.zeige('training'); });
    await vs(p, 'vb');
    const warm = () => p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.filter((s) => s.art === 'w').map((s) => s.kg + 'x' + s.wdh).join(' '));
    ok(await warm() === '60x12 100x10', 'Aufwärmsätze mit Gewicht und Wiederholungen vom letzten Mal (' + await warm() + ')');
    await p.click(k('ue-menue-0')); await p.click(k('ue-aufwaermen')); // dritter Aufwärmsatz im Training -> Angebot für die Vorlage
    for (let i = 0; i < 5; i++) await satz(p, 0, i, null, null);
    await satz(p, 1, 0, '50', '10');
    ok(await p.locator(k('auf-0')).count() === 1, 'Fertige Übung klappt ein');
    await p.click(k('auf-0')); ok(await p.locator(k('ok-0-0')).count() === 1, 'Antippen klappt sie auf');
    await satz(p, 1, 1, '50', '10');
    ok(await p.locator(k('auf-0')).count() === 1, 'Beim nächsten Satz woanders klappt sie wieder ein');
    for (const [hoch, oben] of [[500, 0], [460, 130]]) {
      await p.focus(k('wdh-1-2'));
      await p.evaluate(([h, o]) => { window.__vv.height = h; window.__vv.offsetTop = o; window.__vv.dispatchEvent(new Event('resize')); }, [hoch, oben]); await p.waitForTimeout(450);
      const m = await p.evaluate(() => { const u = document.querySelector('.unten').getBoundingClientRect(), f = document.activeElement.getBoundingClientRect(); return { u: u.bottom, ob: u.top, f: f.bottom }; });
      ok(Math.abs(m.u - hoch - oben) < 2 && m.f <= m.ob, 'Tastatur: Leisten sitzen am unteren Rand des Sichtbaren, das Feld bleibt darüber ' + JSON.stringify(m));
      await p.evaluate(() => { document.activeElement.blur(); window.__vv.height = 844; window.__vv.offsetTop = 0; window.__vv.dispatchEvent(new Event('resize')); }); await p.waitForTimeout(150);
    }
    // ab 3.271 (Fabians Aufnahme): mit offener Tastatur scrollt im Training der Rahmen statt der Seite, Kopf und Leiste stehen still, danach steht alles wieder an derselben Stelle
    { await p.waitForTimeout(1200); const lage = () => p.evaluate(() => { const r = (q) => Math.round(document.querySelector(q).getBoundingClientRect().top), a = document.getElementById('app'), da = document.documentElement.classList.contains('rahmen');
        return { da, kopf: r('.training-kopf'), leiste: Math.round(document.querySelector('.unten').getBoundingClientRect().bottom), feld: r('[data-k=wdh-1-2]'), seite: Math.round(window.scrollY), innen: da ? Math.round(a.scrollTop) : 0, max: document.documentElement.scrollHeight - innerHeight }; }), gleich = (a, b) => Math.abs(a - b) <= 1;
      await p.evaluate(() => window.scrollTo(0, 60)); await p.waitForTimeout(700); const vor = await lage();
      await p.evaluate(() => document.querySelector('[data-k=wdh-1-2]').focus({ preventScroll: true })); const an = await lage();
      ok(!vor.da && vor.seite === 60 && an.da && !an.seite && an.innen === 60 && an.feld === vor.feld, 'Tastatur im Training: Umschalten verschiebt nichts ' + JSON.stringify([vor, an]));
      await p.evaluate(() => { window.__vv.height = 500; window.__vv.dispatchEvent(new Event('resize')); }); await p.waitForTimeout(900); const auf = await lage();
      await p.evaluate(() => document.getElementById('app').scrollBy(0, -50)); await p.waitForTimeout(60); const roll = await lage();
      ok(!auf.kopf && !roll.kopf && auf.leiste === 500 && roll.leiste === 500 && gleich(roll.feld, auf.feld + 50) && !roll.seite, 'Tastatur im Training: Kopf und Leiste stehen beim Scrollen still ' + JSON.stringify([auf, roll]));
      // ab 3.271.1: „Weiter“ holt das nächste Feld ganz über die Leiste, auch wenn das nächste Bild spät kommt (im Simulator lag es unter der Pause)
      const weiter = await p.evaluate(async () => { const warte = (ms) => new Promise((f) => setTimeout(f, ms)), raf = window.requestAnimationFrame, a = document.getElementById('app'), alle = [...document.querySelectorAll('.satz:not(.ok) input.zahl-eingabe')], n = alle[alle.length - 1], u = () => document.querySelector('.unten').getBoundingClientRect().top;
        alle[alle.length - 2].focus({ preventScroll: true }); await warte(900); a.scrollBy(0, n.getBoundingClientRect().top - u() + 20); await warte(60); const vorher = Math.round(n.getBoundingClientRect().bottom - u()), war = a.scrollTop; window.requestAnimationFrame = (f) => setTimeout(() => raf(f), 200);
        document.querySelector('[data-k=tast-weiter]').click(); await warte(1100); window.requestAnimationFrame = raf; const r = { dran: document.activeElement === n, vorher, danach: Math.round(n.getBoundingClientRect().bottom - u()) }; return r; });
      ok(weiter.dran && weiter.vorher > 0 && weiter.danach <= 0, 'Tastatur im Training: „Weiter“ zeigt das nächste Feld über der Leiste ' + JSON.stringify(weiter)); const roll2 = await lage();
      await p.evaluate(() => { document.activeElement.blur(); window.__vv.height = 844; window.__vv.dispatchEvent(new Event('resize')); }); await p.waitForTimeout(1500); const zu = await lage();
      ok(!zu.da && gleich(zu.seite, Math.min(roll2.innen, zu.max)), 'Tastatur im Training: danach normale Seite an derselben Stelle ' + JSON.stringify([roll2, zu]));
      await oeffne(p, 1); await p.evaluate(() => { document.querySelector('[data-k=wdh-1-2]').focus(); document.querySelector('[data-k=ue-menue-1]').click(); }); ok(!(await lage()).da && !!(await p.$('.dialog')), 'Tastatur im Training: ein Fenster beendet den Rahmen');
      await p.evaluate(() => { window.__kb.S.dialog = null; window.__kb.render(); document.activeElement.blur(); }); await p.waitForTimeout(900); }
    // ab 3.189: beim Übungen-Wählen mit offener Tastatur bleibt „Hinzufügen“ über der Tastatur
    await p.click(k('uebung-dazu')); await p.focus(k('wahl-suche'));
    await p.evaluate(() => { window.__vv.height = 500; window.__vv.dispatchEvent(new Event('resize')); }); await p.waitForTimeout(300);
    const unten = await p.evaluate(() => [...document.querySelectorAll('.dialog button')].find((x) => /Hinzufügen/.test(x.textContent)).getBoundingClientRect().bottom);
    ok(unten <= 500, 'Tastatur: „Hinzufügen“ liegt über der Tastatur (' + Math.round(unten) + ')');
    await p.evaluate(() => { document.activeElement.blur(); window.__vv.height = 844; window.__vv.dispatchEvent(new Event('resize')); }); await p.click(k('dialog-zu'));
    // ab 3.262 (Fabian: „eine Lücke zwischen der Tastatur und dem Fenster“): Kommentare und KI sitzen genau auf der Tastatur, das Blatt reicht dahinter bis nach unten, auch wenn iOS die Seite schon selbst hochgeschoben hat
    await p.evaluate(() => { const S = window.__kb.S; S.nutzer = { uid: 'x', displayName: 'Fabian' }; S.feed = { t: Date.now(), posts: [{ id: 'p1', uid: 'x', name: 'Fabian', t: Date.now() }] }; S.komm = { p1: { t: Date.now(), liste: [] } }; });
    for (const [art, feld, leiste] of [['komm', '.komm-feld', '.komm-eingabe'], ['ki', k('studien-frage'), '.ki-fuss']]) for (const [oben, ih] of [[0, 844], [300, 844], [341, 518]]) { // ab 3.267: iOS verkleinert manchmal auch innerHeight
      await p.evaluate((a) => { window.__kb.S.dialog = { art: a, id: 'p1' }; window.__kb.render(); }, art); await p.focus(feld);
      await p.evaluate(([o, i]) => { Object.defineProperty(window, 'innerHeight', { value: i, configurable: true, writable: true }); window.__vv.height = 508; window.__vv.offsetTop = o; window.__vv.dispatchEvent(new Event('resize')); }, [oben, ih]); await p.waitForTimeout(600);
      const m = await p.evaluate((l) => [document.querySelector(l).getBoundingClientRect().bottom, document.querySelector('.dialog').getBoundingClientRect().bottom, document.querySelector('.dialog').getBoundingClientRect().top], leiste);
      ok(Math.abs(m[0] - oben - 508) < 1.5 && m[1] - oben >= 843 && m[2] >= oben, 'Tastatur: ' + art + ' ohne Lücke darüber (Seite ' + oben + ' px geschoben) ' + JSON.stringify(m));
      // ab 3.268: iOS schneidet feste Elemente an der Tastatur ab, dahinter liegt darum eine Fläche in der Seite selbst: von hinter dem Fenster bis unten, ohne die Seite zu verlängern
      const g = await p.evaluate(() => { const c = getComputedStyle(document.body, '::after'), u = parseFloat(c.top) - window.scrollY, d = document.querySelector('.dialog'); return [c.content !== 'none' && c.position, u - parseFloat(c.height), u, c.backgroundColor === getComputedStyle(d).backgroundColor, document.body.offsetHeight - window.scrollY]; });
      ok(g[0] === 'absolute' && g[1] <= oben + 508 && g[1] >= m[2] && g[2] >= Math.min(oben + 844, g[4]) - 1 && g[2] <= Math.max(g[4], oben + 508) + 1 && g[3], 'Tastatur: ' + art + ' hat Fensterfarbe bis hinter die Tastatur ' + JSON.stringify(g));
      const zu = await p.evaluate(async () => { document.activeElement.blur(); await new Promise((f) => setTimeout(f, 30)); return !document.documentElement.classList.contains('tastatur'); });
      ok(zu, 'Tastatur: ' + art + ' fährt beim Schließen gleich mit herunter');
      await p.evaluate(() => { Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true, writable: true }); window.__vv.height = 844; window.__vv.offsetTop = 0; window.__vv.dispatchEvent(new Event('resize')); window.__kb.S.dialog = null; window.__kb.render(); }); await p.waitForTimeout(500);
    }
    // ab 3.267: kurzer Tipp aufs Feld im Fenster gibt den Fokus, während es oben steht (sonst schiebt iOS die Seite hoch); Halten und Wischen nicht
    await p.evaluate(() => { window.__kb.S.dialog = { art: 'komm', id: 'p1' }; window.__kb.render(); });
    const tipp = await p.evaluate(async () => { const f = document.querySelector('.komm-feld'), aus = []; f.addEventListener('focus', () => aus.push((() => { const r = f.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - 254) < 25; })()));
      const ev = (n, y) => { const e = new Event(n, { bubbles: true, cancelable: true }), t = [{ clientX: 100, clientY: y }]; Object.defineProperty(e, 'touches', { value: n === 'touchend' ? [] : t }); Object.defineProperty(e, 'changedTouches', { value: t }); f.dispatchEvent(e); return e.defaultPrevented; };
      ev('touchstart', 800); aus.push(ev('touchend', 760)); ev('touchstart', 800); aus.push(ev('touchend', 801)); await new Promise((r) => setTimeout(r, 60)); aus.push(document.activeElement === f && !f.style.transform); f.blur(); return aus.join(); });
    ok(tipp === 'false,true,true,true', 'Tastatur: Tipp ins Feld ohne Hochschieben (' + tipp + ')'); await p.evaluate(() => { window.__kb.S.dialog = null; window.__kb.render(); });
    await p.evaluate(() => { window.__kb.S.nutzer = null; window.__kb.S.feed = null; window.__kb.S.komm = {}; window.__kb.render(); });
    // ab 3.189: getauschte Übung nimmt ihre Aufwärmsätze mit in die Vorlage
    await oeffne(p, 1); await p.click(k('ue-menue-1')); await p.click(k('ue-tauschen')); await p.fill(k('wahl-suche'), 'Langhantelrudern'); await p.click(k('wahl-lh-rudern')); await p.click(k('tausch-alle')); // ab 3.217: es waren schon Sätze fertig
    await oeffne(p, 1); await p.click(k('ue-menue-1')); await p.click(k('ue-aufwaermen')); await satz(p, 1, 0, '20', '8'); // der neue Aufwärmsatz steht vorn
    await beenden(p); await p.click(k('pa-ansehen')); await p.click(k('pa-ja'));
    ok(await p.evaluate(() => window.__kb.S.db.vorlagen.vb.uebungen[0].aw === 3), 'Übernehmen schreibt die Aufwärmsätze in die Vorlage');
    const getauscht = await p.evaluate(() => window.__kb.S.db.vorlagen.vb.uebungen[1]);
    ok(getauscht.u === 'lh-rudern' && getauscht.aw === 1, 'Getauschte Übung behält ihren Aufwärmsatz (' + JSON.stringify(getauscht) + ')');
    await p.click(k('fertig-zu')); await p.evaluate(() => window.__kb.zeige('training')); await vs(p, 'vb');
    ok((await warm()).split(' ').length === 3 && (await warm()).startsWith('60x12 100x10'), 'Nächstes Training hat drei Aufwärmsätze wie zuletzt (' + await warm() + ')');
    ok(!fehler.length, 'Training mit Aufwärmsätzen ohne Fehler ' + fehler.join(' | ')); await ctx.close(); }
  await b.close(); server.close();
  await nebenher; // die Nebentests liefen schon die ganze Zeit mit
  for (const [i, t] of NEBENTESTS.entries()) { const r = ergebnisse[i]; if (r.status !== 0) console.log(r.text); ok(r.status === 0, t[2] + ' (tests/' + t[0] + '.js, ' + r.sek + ' s)'); }
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Kraftbuch: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
