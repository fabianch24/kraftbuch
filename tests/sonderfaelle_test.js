// Sonderfälle im Training (ab 3.217): Supersatz, Dropsatz, Stoppuhr, Tausch mitten in der Übung, „Nochmal so trainieren“.
// Nur erfundene Daten. Aufruf: node tests/sonderfaelle_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, locale: 'de-DE', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__kb_test = true; });
  const p = await ctx.newPage(), fehler = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
  // Vorgeschichte: Bankdrücken mit Dropsatz (40 × 12), Latziehen, Plank
  await p.evaluate(() => { const K = window.__kb; Object.assign(K.S.db.einst, { kiOk: 1, regelnOk: 1, reserve: true });
    const s = (kg, wdh, art) => ({ kg, wdh, art: art || 'n', ok: true }), t = Date.now() - 3 * 864e5;
    K.S.db.trainings.alt = { id: 'alt', name: 'Alt', t, start: t, ende: t + 36e5, je: 1, uebungen: [{ u: 'bankdruecken', ziel: 8, bis: 12, saetze: [s(60, 10), s(60, 10), s(40, 12, 'd')] },
      { u: 'latziehen', ziel: 8, bis: 12, saetze: [s(50, 10), s(50, 10)] }, { u: 'plank', ziel: 20, bis: 45, saetze: [s(0, 30), s(0, 30)] }] }; });
  const neu = (uebungen) => p.evaluate((uebungen) => { const K = window.__kb; K.S.aktiv = null; K.S.dialog = null; K.S.hinweis = null; K.zeige('training');
    K.starteTraining({ id: null, name: 'Probe', uebungen }); for (const x of K.S.aktiv.uebungen) x.saetze = x.saetze.filter((s) => s.art !== 'w'); K.zeige('training'); }, uebungen);
  const A = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__kb.S.aktiv))), S = (x) => p.evaluate(x);
  const tipp = async (x) => { const m = /^(?:stoppuhr|ok|kg|wdh|ue-menue)-(\d+)(?:-|$)/.exec(x); if (m && await p.$(k('auf-' + m[1]))) await p.click(k('auf-' + m[1])); /* ab 3.275 ist nur die aktuelle Übung offen */ await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.click(k(x)); await p.waitForTimeout(120); };
  const UE = (u, saetze, mehr) => ({ u, saetze, ziel: 8, bis: 12, aw: 0, ...mehr });

  // Dropsatz
  await neu([UE('bankdruecken', 4)]);
  await S(() => { const x = window.__kb.S.aktiv.uebungen[0]; x.saetze[2].art = 'd'; window.__kb.zeige('training'); });
  await tipp('ok-0-0'); await tipp('ok-0-1');
  let a = await A(); ok(await S(() => !window.__kb.S.timer), 'Vor einem Dropsatz läuft keine Pause');
  ok(/Dropsatz/.test(await S(() => window.__kb.S.hinweis || '')), 'Hinweis „gleich weiter mit dem Dropsatz“');
  ok(await p.getAttribute(k('kg-0-2'), 'placeholder') === '40' && await p.getAttribute(k('wdh-0-2'), 'placeholder') === '12', 'Dropsatz schlägt das leichtere Gewicht vom letzten Mal vor: ' + await p.getAttribute(k('kg-0-2'), 'placeholder'));
  await tipp('ok-0-2'); a = await A(); ok(a.uebungen[0].saetze[2].kg === 40, 'Dropsatz mit einem Tipp: 40 kg');
  ok(!(await p.$(k('rir-0-2-1'))), 'Keine Reserve-Frage nach dem Dropsatz');
  ok(+await p.getAttribute(k('kg-0-3'), 'placeholder') >= 60, 'Normaler Satz nach dem Dropsatz nimmt wieder das Arbeitsgewicht: ' + await p.getAttribute(k('kg-0-3'), 'placeholder'));
  // Dropsatz ohne Vorgeschichte: etwa 20 Prozent leichter; Art erst nach dem Haken gewählt stoppt die Pause
  await neu([UE('schulterdruecken', 2)]); await p.fill(k('kg-0-0'), '50'); await p.fill(k('wdh-0-0'), '8'); await tipp('ok-0-0');
  ok(await S(() => !!window.__kb.S.timer), 'Nach einem normalen Satz läuft die Pause');
  await tipp('art-0-1'); await tipp('satzart-d');
  ok(await S(() => !window.__kb.S.timer), 'Satz danach als Dropsatz gewählt: Pause stoppt');
  ok(+(await p.getAttribute(k('kg-0-1'), 'placeholder')).replace(',', '.') === 40, 'Dropsatz ohne Vorgeschichte: 40 kg statt 50: ' + await p.getAttribute(k('kg-0-1'), 'placeholder'));

  // Supersatz: Partner mit weniger Sätzen, Aufwärmsatz, Löschen
  await neu([UE('bankdruecken', 3, { ss: 'a' }), UE('latziehen', 2, { ss: 'a' }), UE('plank', 2)]);
  await S(() => { const x = window.__kb.S.aktiv.uebungen[0]; x.saetze.unshift({ kg: 30, wdh: 8, art: 'w', ok: false }); window.__kb.zeige('training'); });
  await tipp('ok-0-0'); ok(!/Supersatz/.test(await S(() => window.__kb.S.hinweis || '')), 'Nach dem Aufwärmsatz kein Wechsel zum Partner');
  await tipp('ok-0-1'); ok(/Latziehen/.test(await S(() => window.__kb.S.hinweis || '')), 'Arbeitssatz: weiter mit dem Partner');
  await tipp('ok-1-0'); ok(await S(() => !!window.__kb.S.timer), 'Nach der Runde läuft die Pause');
  await tipp('ok-0-2'); await tipp('ok-1-1'); await tipp('ok-0-3');
  a = await A(); ok(!/Supersatz/.test(await S(() => window.__kb.S.hinweis || '')) && await S(() => !!window.__kb.S.timer), 'Partner fertig: kein „Weiter mit“, dafür Pause');
  if (await p.$(k('auf-1'))) await tipp('auf-1'); await tipp('ue-menue-1'); await tipp('ue-weg'); a = await A();
  ok(a.uebungen.length === 2 && !a.uebungen[0].ss && !(await p.$(k('ss-0'))), 'Partner entfernt: Supersatz aufgelöst, keine leere Marke');
  // Zu einem bestehenden Supersatz dazukommen
  await neu([UE('plank', 1), UE('bankdruecken', 2, { ss: 'a' }), UE('latziehen', 2, { ss: 'a' }), UE('kniebeugen', 2)]);
  await tipp('ue-menue-0'); await tipp('menue-ss'); await tipp('ue-supersatz'); a = await A();
  ok(a.uebungen.map((x) => x.u).join() === 'bankdruecken,latziehen,plank,kniebeugen' && a.uebungen.slice(0, 3).every((x) => x.ss === 'a'), 'Dritte Übung schließt hinten an: ' + a.uebungen.map((x) => x.u + ':' + x.ss).join(' '));

  // Stoppuhr wandert mit und endet beim Haken
  await neu([UE('bankdruecken', 2), { u: 'plank', saetze: 2, ziel: 20, bis: 45 }]);
  await tipp('stoppuhr-1-0'); await tipp('ue-menue-0'); await tipp('ue-weg'); a = await A();
  ok(a.stoppuhr && a.stoppuhr.xi === 0 && !!(await p.$(k('stoppuhr-zeit'))), 'Stoppuhr bleibt bei ihrem Satz, wenn die Übung davor wegfällt');
  await p.reload(); await p.waitForFunction(() => window.__kb && window.__kb.zeige); ok(!!(await p.$(k('stoppuhr-zeit'))), 'Stoppuhr übersteht Neuladen');
  await p.waitForTimeout(1100); await tipp('ok-0-0'); a = await A();
  ok(a.uebungen[0].saetze[0].ok && a.uebungen[0].saetze[0].wdh >= 1 && !a.stoppuhr && !!(await p.$(k('stoppuhr-0-1'))), 'Haken bei laufender Stoppuhr nimmt die Zeit, die nächste lässt sich starten');

  // Tauschen mitten in der Übung
  await neu([UE('bankdruecken', 3)]); await tipp('ok-0-0');
  await tipp('ue-menue-0'); await tipp('ue-tauschen'); await p.fill(k('wahl-suche'), 'Brustpresse'); await p.click(k('wahl-brustpresse'));
  await tipp('tausch-rest'); a = await A();
  ok(a.uebungen.length === 2 && a.uebungen[0].u === 'bankdruecken' && a.uebungen[0].saetze.length === 1 && a.uebungen[1].u === 'brustpresse' && a.uebungen[1].saetze.length === 2, 'Fertiger Satz bleibt beim Bankdrücken, zwei Sätze an der Brustpresse');
  await neu([UE('bankdruecken', 3)]); await tipp('ok-0-0');
  await tipp('ue-menue-0'); await tipp('ue-tauschen'); await p.fill(k('wahl-suche'), 'Brustpresse'); await p.click(k('wahl-brustpresse'));
  await tipp('tausch-alle'); a = await A(); ok(a.uebungen.length === 1 && a.uebungen[0].u === 'brustpresse' && a.uebungen[0].saetze.length === 3, '„Alles eintragen“ stellt die ganze Übung um');
  await tipp('ue-menue-0'); await tipp('ue-tauschen'); await S(() => { window.__kb.S.dialog.gruppe = null; }); await p.fill(k('wahl-suche'), 'Plank'); await p.click(k('wahl-plank')); if (await p.$(k('tausch-alle'))) await tipp('tausch-alle');
  a = await A(); ok(a.uebungen[0].ziel === 20 && a.uebungen[0].bis === 45, 'Tausch gegen eine Zeit-Übung nimmt deren Bereich: ' + a.uebungen[0].ziel + '–' + a.uebungen[0].bis);

  // „Nochmal so trainieren“ und „Als Vorlage“: Supersatz, Bereich, Aufwärmsätze getrennt
  await S(() => { const K = window.__kb, s = (kg, wdh, art) => ({ kg, wdh, art: art || 'n', ok: true }), t = Date.now() - 864e5;
    K.S.aktiv = null; K.S.db.trainings.ss = { id: 'ss', name: 'Super', t, start: t, ende: t + 36e5, je: 1, uebungen: [{ u: 'bankdruecken', ss: 'a', ziel: 8, bis: 12, saetze: [s(30, 8, 'w'), s(60, 10), s(60, 10)] }, { u: 'latziehen', ss: 'a', ziel: 8, bis: 12, saetze: [s(50, 10), s(50, 10)] }] }; K.zeige('tr', { id: 'ss' }); });
  await tipp('nochmal'); a = await A();
  const arbeit = (x) => x.saetze.filter((s) => s.art !== 'w').length;
  ok(a.uebungen[0].ss && a.uebungen[0].ss === a.uebungen[1].ss, 'Nochmal: Supersatz bleibt');
  ok(arbeit(a.uebungen[0]) === 2 && a.uebungen[0].saetze.length === 3, 'Nochmal: Aufwärmsatz wird nicht zum Arbeitssatz (' + a.uebungen[0].saetze.map((s) => s.art).join() + ')');
  ok(a.uebungen[0].ziel === 8 && a.uebungen[0].bis === 12, 'Nochmal: Wiederholungsbereich bleibt');

  // ab 3.232: Vorlagen merken sich den Dropsatz, der Plan zählt ihn nicht als „1 Satz mehr“
  await S(() => { const K = window.__kb; K.S.db.vorlagen.dv = { id: 'dv', name: 'Drop', t: Date.now(), uebungen: [{ u: 'bankdruecken', saetze: 2, ziel: 8, bis: 12, aw: 0 }, { u: 'latziehen', saetze: 2, ziel: 8, bis: 12, aw: 0 }] }; });
  const start = () => S(() => { const K = window.__kb; K.S.aktiv = null; K.S.dialog = null; K.S.planAend = null; K.starteTraining(K.S.db.vorlagen.dv); for (const x of K.S.aktiv.uebungen) x.saetze = x.saetze.filter((s) => s.art !== 'w'); K.zeige('training'); });
  const fertig = () => S(() => { const K = window.__kb; for (const x of K.S.aktiv.uebungen) for (const s of x.saetze) Object.assign(s, { kg: s.art === 'd' ? 40 : 60, wdh: 10, ok: true }); K.trainingBeenden(true); return JSON.parse(JSON.stringify(K.S.planAend)); });
  await start(); await S(() => window.__kb.S.aktiv.uebungen[0].saetze.push({ kg: null, wdh: null, art: 'd', ok: false }));
  let pa = await fertig(); const z = pa.liste.filter((l) => l.typ === 'saetze');
  ok(z.length === 1 && /Dropsatz/.test(z[0].text) && z[0].zeigen === '2 + 1 Drop', 'Dropsatz dazu heißt „Dropsatz“, nicht „Sätze 3“: ' + JSON.stringify(z.map((l) => [l.text, l.alt, l.zeigen])));
  await tipp('pa-ansehen'); await tipp('pa-ja');
  let v = await S(() => window.__kb.S.db.vorlagen.dv.uebungen[0]); ok(v.saetze === 3 && String(v.drop) === '2', 'Vorlage merkt sich Satz 3 als Dropsatz: ' + JSON.stringify(v));
  await start(); a = await A(); ok(a.uebungen[0].saetze.map((s) => s.art).join() === 'n,n,d', 'Nächstes Training hat den Dropsatz: ' + a.uebungen[0].saetze.map((s) => s.art).join());
  pa = await fertig(); ok(!pa || !pa.liste.some((l) => l.typ === 'saetze'), 'Unverändert trainiert: kein Vorschlag zu den Sätzen');
  // Editor: neuer Satz kommt vor den Dropsatz, weniger nimmt ihn weg
  await S(() => { const K = window.__kb; K.S.dialog = null; K.zeige('vorlage', { id: 'dv' }); });
  await tipp('v-auf-0'); await tipp('v-saetze-plus-0'); v = await S(() => window.__kb.S.db.vorlagen.dv.uebungen[0]); ok(v.saetze === 4 && String(v.drop) === '3', 'Plus: Dropsatz bleibt am Ende: ' + JSON.stringify(v));
  await tipp('v-saetze-minus-0'); v = await S(() => window.__kb.S.db.vorlagen.dv.uebungen[0]); ok(v.saetze === 3 && !v.drop, 'Minus nimmt den Dropsatz weg: ' + JSON.stringify(v));

  // Variante nach fertigen Sätzen: fragt wie beim Tausch
  await neu([UE('bankdruecken', 3)]); await tipp('ok-0-0');
  await p.selectOption(k('varianten-0'), 'kh-bank'); await p.waitForTimeout(120);
  ok(!!(await p.$(k('tausch-rest'))), 'Variante nach fertigem Satz fragt nach'); if (await p.$(k('tausch-rest'))) await tipp('tausch-rest'); a = await A();
  ok(a.uebungen.length === 2 && a.uebungen[0].u === 'bankdruecken' && a.uebungen[1].u === 'kh-bank', 'Fertiger Satz bleibt bei der alten Übung: ' + a.uebungen.map((x) => x.u).join());

  // ab 3.244: auch wenn alle Sätze fertig sind, wandert beim Variantenwechsel nichts still zur anderen Übung (99 kg bei Kurzhantelflys)
  await neu([UE('bankdruecken', 1)]); await tipp('ok-0-0');
  await p.selectOption(k('varianten-0'), 'kh-bank'); await p.waitForTimeout(120);
  ok(!!(await p.$(k('tausch-rest'))), 'Alles fertig: Variantenwechsel fragt nach'); if (await p.$(k('tausch-rest'))) await tipp('tausch-rest'); a = await A();
  ok(a.uebungen.length === 2 && a.uebungen[0].u === 'bankdruecken' && a.uebungen[0].saetze[0].ok && a.uebungen[1].u === 'kh-bank' && a.uebungen[1].saetze.length === 1 && !a.uebungen[1].saetze[0].ok, 'Fertige Sätze bleiben, neue Übung mit leerem Satz: ' + JSON.stringify(a.uebungen.map((x) => [x.u, x.saetze.length])));
  // ab 3.244: Bestwert nennt sein Training, dort lässt sich die Übung ändern
  await S(() => { const K = window.__kb; K.S.aktiv = null; K.S.db.trainings.falsch = { id: 'falsch', name: 'Falsch', start: Date.now() - 864e5, ende: Date.now() - 86e6, t: 1, uebungen: [{ u: 'incline-dumbbell-fly', saetze: [{ kg: 99, wdh: 12, ok: true, art: 'n' }] }] }; K.zeige('uebung', { id: 'incline-dumbbell-fly' }); });
  ok(!!(await p.$(k('rekord-kg'))), 'Höchstgewicht ist antippbar'); await tipp('rekord-kg'); await tipp('tr-edit'); await tipp('edit-ue-tausch-0'); await S(() => { window.__kb.S.dialog.gruppe = null; }); await p.fill(k('wahl-suche'), 'Butterfly'); await p.click(k('wahl-butterfly'));
  let tx = await S(() => window.__kb.S.db.trainings.falsch.uebungen[0]); ok(tx.u === 'butterfly' && tx.saetze[0].kg === 99, 'Sätze liegen jetzt bei der richtigen Übung: ' + JSON.stringify(tx));
  await S(() => window.__kb.rueckgaengig()); tx = await S(() => window.__kb.S.db.trainings.falsch.uebungen[0]); ok(tx.u === 'incline-dumbbell-fly', 'Rückgängig stellt die alte Übung wieder her');
  await S(() => { delete window.__kb.S.db.trainings.falsch; });

  // Verlauf und Tabelle zeigen den Supersatz, die eigene Tabelle lässt sich wieder laden
  await S(() => { window.__kb.S.aktiv = null; window.__kb.zeige('tr', { id: 'ss' }); });
  ok(/Supersatz mit Latziehen/.test(await p.textContent('body')), 'Verlauf nennt den Supersatz-Partner');
  await S(() => { window.__csv = null; const alt = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then((t) => { window.__csv = t; }); return alt.call(URL, b); }; window.__kb.tabelleSpeichern(); });
  await p.waitForFunction(() => window.__csv);
  const csv = await S(() => window.__csv); ok(/;Supersatz\r/.test(csv) && /"?Super"?;.*;Bankdrücken[^\r]*;1\r/.test(csv), 'Tabelle hat die Spalte Supersatz');
  const zur = await S(() => window.__kb.importLesen(window.__csv).trainings.find((t) => t.name === 'Super').uebungen.map((x) => x.ss || null));
  ok(zur.length === 2 && zur[0] && zur[0] === zur[1], 'Eigene Tabelle bringt den Supersatz zurück: ' + zur);
  const altCsv = await S(() => window.__kb.importLesen(window.__csv.replace(/;(Supersatz|1)?(?=\r|$)/gm, '')).trainings.length);
  ok(altCsv > 0, 'Alte Tabelle ohne die Spalte geht weiter');

  // ab 3.281.1: Haken zurück stoppt die Pause, Plantage heißen auch auf Englisch englisch, „Bearbeiten“ beginnt oben
  await neu([UE('bankdruecken', 2)]); await p.fill(k('kg-0-0'), '50'); await p.fill(k('wdh-0-0'), '8'); await tipp('ok-0-0');
  ok(await S(() => !!window.__kb.S.timer), 'Pause läuft nach dem Haken'); await tipp('ok-0-0');
  ok(await S(() => !window.__kb.S.timer), 'Haken zurück: die Pause dieses Satzes ist weg');
  await S(() => { const K = window.__kb; K.S.hinweis = 'Dein Plan steht.'; K.S.aktiv = null; K.starteTraining({ id: null, name: 'Ganzkörper A', uebungen: [] }); });
  ok(await S(() => window.__kb.S.hinweis !== 'Dein Plan steht.'), 'Meldung „Dein Plan steht“ liegt nicht über dem Training');
  await S(() => { const K = window.__kb; K.S.db.einst.sprache = 'en'; document.documentElement.lang = 'en'; K.zeige('training'); });
  ok(await p.inputValue(k('name')) === 'Full Body A', 'Plantag im Training auf Englisch: ' + await p.inputValue(k('name')));
  await S(() => { const K = window.__kb; K.S.db.einst.sprache = 'de'; document.documentElement.lang = 'de'; K.S.aktiv = null; K.zeige('tr', { id: 'alt' }); });
  await p.click(k('tr-edit')); await p.waitForTimeout(200);
  ok(await S(() => { const t = document.querySelector('[data-k="edit-kopf"]').getBoundingClientRect().top; return t >= -2 && t < 200; }), '„Bearbeiten“ zeigt den Anfang der Bearbeitung');

  ok(!fehler.length, 'keine Programmfehler ' + fehler.slice(0, 2).join(' '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Alle Prüfungen bestanden'); process.exit(schlecht ? 1 : 0);
})();
