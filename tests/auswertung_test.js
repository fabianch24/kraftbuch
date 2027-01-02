// Verlauf und Auswertung (ab 3.196, beim Durchspielen gefunden): Rekorde stimmen nach Bearbeiten, Nachtragen und Löschen; ohne Zusatzgewicht und bei
// Zeit-Übungen zählen Wiederholungen bzw. Sekunden statt „0 kg“; Pfund, Wochenvergleich über die Zeitumstellung, Kalender. Nur erfundene Daten.
// Aufruf: node tests/auswertung_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/', b = await chromium.launch(), fehler = [];
  const seite = async (zeit) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.__kb_test = true; }); await ctx.clock.install({ time: new Date(zeit) });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message)); await p.goto(URL_); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
    await p.evaluate(() => { const K = window.__kb; let n = 0; // tr(Zeit, [[Übung, [[kg, wdh, art]]]])
      window.tr = (wann, ues, extra = {}) => { const start = new Date(wann).getTime(), id = 't' + (++n);
        K.S.db.trainings[id] = { id, name: 'Test ' + n, start, ende: start + 3600e3, t: start, je: 1, ...extra, uebungen: ues.map(([u, s]) => ({ u, ziel: 8, bis: 12, saetze: s.map(([kg, wdh, art]) => ({ kg, wdh, art: art || 'n', ok: true })) })) }; return id; }; });
    return p; };
  const p = await seite('2026-12-25T10:00:00+01:00'), text = (s) => p.innerText(s), zeige = (a, o) => p.evaluate(([a, o]) => window.__kb.zeige(a, o), [a, o || {}]);
  const gold = async (id) => { await zeige('tr', { id }); return p.locator('.satzliste .gold').count(); };

  await p.evaluate(() => {
    tr('2026-12-07T18:00', [['bankdruecken', [[60, 10]]], ['chin-ups', [[0, 8], [0, 7]]], ['plank', [[0, 30]]], ['hammercurls', [[12, 10]]]]); // t1
    tr('2026-12-14T18:00', [['bankdruecken', [[62.5, 10], [40, 10, 'w']]], ['chin-ups', [[0, 10]]], ['plank', [[0, 40]]]]); // t2
    tr('2026-12-21T18:00', [['bankdruecken', [[65, 10]]], ['chin-ups', [[0, 12]]], ['plank', [[0, 50]]]]); // t3
    window.__kb.S.db.einst.lb = { hammercurls: true }; window.__kb.sichern();
  });
  ok(await gold('t1') === 0 && await gold('t2') === 1 && await gold('t3') === 1, 'Rekorde auch ohne gemerkte Marke (Import)');
  // Tippfehler nachträglich berichtigen: t2 hatte angeblich 100 kg
  await zeige('tr', { id: 't2' }); await p.click(k('tr-edit')); await p.fill(k('edit-kg-0-0'), '100');
  ok(await gold('t3') === 0, 'Nach Änderung auf 100 kg ist 65 kg kein Rekord mehr');
  await zeige('tr', { id: 't2' }); if (await p.locator(k('tr-edit')).count()) await p.click(k('tr-edit')); await p.fill(k('edit-kg-0-0'), '50');
  ok(await gold('t3') === 1 && await gold('t2') === 0, 'Nach Berichtigung auf 50 kg zählt 65 kg wieder, 50 kg nicht');
  // Nachgetragenes älteres Training nimmt dem späteren den Rekord, Löschen gibt ihn zurück
  await p.evaluate(() => { window.__alt = tr('2026-12-10T18:00', [['bankdruecken', [[70, 10]]]]); window.__kb.sichern(); });
  ok(await gold('t3') === 0, 'Nachgetragene 70 kg: 65 kg ist kein Rekord mehr');
  await zeige('tr', { id: await p.evaluate(() => window.__alt) }); await p.click(k('tr-loeschen')); await p.click(k('loeschen-ja'));
  ok(await gold('t3') === 1, 'Nach dem Löschen ist 65 kg wieder Rekord');
  await zeige('fortschritt', { teil: 'kraft' });
  ok(await p.locator(k('fs-rekorde') + ' li').count() === 1, '„Rekorde in 30 Tagen“ rechnet mit');
  // ohne Zusatzgewicht
  await zeige('uebung', { id: 'chin-ups' }); let t = await text('body');
  ok(/Bester Satz\n12 Wdh\./.test(t) && /Bestes Training\n15 Wdh\./.test(t) && !/0 kg/.test(t), 'Klimmzüge: Wiederholungen statt „0 kg“');
  await p.click(k('kurve-info')); // ab 3.282: Erklärung hinter dem Info-Zeichen
  ok(/meisten Wiederholungen in einem Satz/.test(await text(k('kurve-erklaerung'))), 'Erklärung passt zur Kurve');
  await zeige('uebung', { id: 'plank' }); t = await text('body');
  ok(/Längste Zeit\n50 s/.test(t) && !/0 kg/.test(t), 'Plank: längste Zeit');
  await zeige('uebung', { id: 'bankdruecken' }); await p.click(k('kurve-info')); await p.click(k('mass-vol'));
  ok(/alle Arbeitssätze je Training/.test(await text(k('kurve-erklaerung'))), 'Volumen-Kurve wird erklärt, nicht das Maximum');
  await zeige('fortschritt', { teil: 'kraft' }); t = await text('body');
  ok(/12 Wdh\., \+4 Wdh\./.test(t) && /50 s, \+20 s/.test(t), 'Kraftkurven ohne Gewicht');
  ok(/schwerstes 26,5 lb/.test(t), 'Pfund-Übung in den Bestwerten mit lb');
  // Wiederholungen steigen ohne Gewicht: kein „kein Fortschritt“
  ok(await p.evaluate(() => { [1, 2, 3, 4, 5, 6].forEach((i) => tr('2026-11-' + (10 + i) + 'T18:00', [['dips', [[0, 8 + i]]]])); window.__kb.sichern(); return !window.__kb.stagnation('dips'); }) , 'Steigende Liegestütze sind kein Stillstand');
  // Verlaufsliste: Arbeitssätze, kein „0 kg“
  await p.evaluate(() => { tr('2026-12-24T18:00', [['chin-ups', [[0, 5, 'w'], [0, 9], [0, 11]]]]); window.__kb.sichern(); }); await zeige('verlauf');
  t = await p.locator('.verlauf-karte').first().innerText();
  ok(/2 ×/.test(t) && !/0 kg/.test(t) && /11 Wdh/.test(t), 'Verlauf: zwei Arbeitssätze, bester Satz 11, kein „0 kg“');
  // Abschluss nach dem Training (ab 3.211): echte Sätze „letztes Mal → heute“, Nur-Aufwärmen zählt nicht
  await p.evaluate(() => { const K = window.__kb, v = { id: 'vf', name: 'Fertig', t: 1, uebungen: [{ u: 'kniebeugen', saetze: 1, ziel: 6, bis: 10 }] }; K.S.db.vorlagen.vf = v; K.S.db.einst.aufwaermAuto = false;
    window.__lauf = (kg, wdh, art) => { K.starteTraining(v); K.S.aktiv.uebungen[0].saetze = [{ kg, wdh, art: art || 'n', ok: true }]; K.trainingBeenden(true); };
    window.__lauf(60, 8); window.__lauf(20, 10, 'w'); window.__lauf(62.5, 8); });
  t = await text(k('rueckmeldung'));
  ok(/▲ 60 × 8 → 62,5 × 8/.test(t) && /Nächstes Mal: 62,5 kg/.test(t) && !/Erstes Mal/.test(t), 'Abschluss: Vergleich mit dem letzten Arbeitssatz, nicht mit dem Aufwärmen ' + JSON.stringify(t));
  await p.evaluate(() => window.__lauf(20, 10, 'w'));
  ok(!(await p.$(k('rueck-0'))), 'Abschluss: nur aufgewärmt ergibt keine Vergleichszeile');
  await p.click(k('fertig-zu'));
  // Kalender: am selben Tag erst Krafttraining, dann Mobility
  await p.evaluate(() => { window.__m = tr('2026-12-24T20:00', [['plank', [[0, 30]]]], { mobility: true }); window.__kb.sichern(); }); await zeige('verlauf', { teil: 'verlauf' });
  await p.click(k('kal-2026-12-24')); ok(await p.evaluate(() => !window.__kb.S.db.trainings[window.__kb.S.para.id].mobility), 'Kalender öffnet das Krafttraining');
  // Zeitumstellung: Sonntag 23:30 vor der Vorwoche gehört nicht zur Vorwoche
  const s = await seite('2026-03-30T12:00:00+02:00');
  await s.evaluate(() => { tr('2026-03-22T23:30', [['bankdruecken', [[60, 10]]]]); tr('2026-03-30T08:00', [['bankdruecken', [[60, 10]]]]); window.__kb.sichern(); window.__kb.zeige('fortschritt'); });
  await s.click(k('vergleich-auf'));
  ok(/Trainings\n1\n▲ 1/.test(await s.innerText(k('wochenvergleich'))), 'Vorwoche endet auch bei Zeitumstellung am Montag');

  ok(!fehler.length, 'keine Fehler in der Konsole ' + fehler.join(' | '));
  await b.close(); server.close(); process.exit(schlecht ? 1 : 0);
})();
