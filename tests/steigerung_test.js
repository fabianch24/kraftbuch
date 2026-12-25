// Steigerung über Monate (ab 3.195): einzelne Fälle und erfundene Nutzer, die 12 Wochen lang genau dem Vorschlag der App folgen. Läuft durch die echte
// Logik (starteTraining, vorschlag, trainingBeenden); die Uhr wird vorgestellt. Kraft nach Epley, je Satz knapp eine Wiederholung müder.
// Aufruf: node tests/steigerung_test.js [lang] (nach python3 bauen.py); „lang“ zeigt jedes Training
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website'), LANG = process.argv[2] === 'lang';
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t, info) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t + (b ? '' : ' | ' + JSON.stringify(info))); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
const seite = async (b, fehler) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
  await ctx.route(/\/firebase\//, (r) => r.abort());
  await ctx.addInitScript(() => { window.__kb_test = true; window.__vor = 0; const D = Date; // Uhr vorstellen
    window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + window.__vor); } static now() { return D.now() + window.__vor; } }; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message)); await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForSelector(k('start-leer'));
  // fall(uid, ziel, bis, [[Tage her, [[kg, wdh, rir, art], …], leicht], …]) legt das Vorleben an und fragt den Vorschlag je Satz ab
  await p.evaluate(() => { const K = window.__kb, S = K.S, TAG = 864e5;
    window.vorleben = (u, ziel, bis, liste) => { S.db.trainings = {}; S.aktiv = null; liste.forEach(([her, saetze, leicht], i) => { const t = Date.now() - her * TAG;
      S.db.trainings['x' + i] = { id: 'x' + i, name: 'T', start: t, ende: t + 36e5, t, ...(leicht ? { leicht: true } : {}), uebungen: [{ u, ziel, bis, saetze: saetze.map(([kg, wdh, rir, art]) => ({ kg, wdh, ok: true, art: art || 'n', ...(rir != null ? { rir } : {}) })) }] }; }); };
    window.fall = (u, ziel, bis, liste, heute = [], leicht) => { window.vorleben(u, ziel, bis, liste);
      const x = { u, ziel, bis, saetze: [0, 1, 2].map((i) => heute[i] ? { kg: heute[i][0], wdh: heute[i][1], rir: heute[i][2], art: 'n', ok: true } : { kg: null, wdh: null, art: 'n', ok: false }) };
      S.aktiv = { id: 'neu', start: Date.now(), uebungen: [x], ...(leicht ? { leicht: true } : {}) }; const e = K.empfehlung(x, 'neu'), v = K.vorschlag(x, heute.length); S.aktiv = null;
      return { kg: v.kg, wdh: v.wdh, hoch: v.hoch, runter: v.runter, text: e ? e.text : '', ekg: e ? e.kg : null }; }; });
  return p; };
// Ein Nutzer: { vorlage: [[Übung, Sätze, von, bis]], kraft: Maximum, zuwachs je Woche, wochen, reserve, leicht: [Wochen] }
const leben = (N) => { const K = window.__kb, S = K.S, TAG = 864e5, basis = Date.now(); let zufall = 7; const rnd = () => { zufall = (zufall * 16807) % 2147483647; return zufall / 2147483647; };
  S.db.trainings = {}; S.aktiv = null; delete S.db.einst.leicht; S.db.vorlagen.sim = { id: 'sim', name: 'Sim', t: 1, uebungen: N.vorlage.map(([u, saetze, ziel, bis]) => ({ u, saetze, ziel, bis })) };
  const rm = { ...N.kraft }, F = { zuviel: [], folge: [], still: [], warm: [], tipp: [] }, log = []; let trainings = 0;
  const last = (u, kg) => (K.uebung(u).geraet === 'kg' ? 75 + kg : /^assisted/.test(u) ? 75 - kg : kg);
  for (let w = 0; w < N.wochen; w++) { for (const tag of [0, 3]) { window.__vor += (basis + (w * 7 + tag) * TAG) - Date.now();
    if (N.leicht && N.leicht.includes(w) && !tag) S.db.einst.leicht = { ab: Date.now(), bis: Date.now() + 7 * TAG - 1 };
    K.starteTraining(S.db.vorlagen.sim); const A = S.aktiv, form = 1 + (rnd() - 0.5) * 0.03; trainings++;
    for (const x of A.uebungen) { let i = 0; const e = K.empfehlung(x, A.id), ort = 'W' + (w + 1) + ' ' + x.u, arbeit = K.arbeitsGewicht(x), warm = x.saetze.filter((s) => s.art === 'w').map((s) => s.kg); let zeile = ort + ': ' + warm.map((g) => 'w' + g + ' ').join('');
      if (warm.length > 1 && arbeit >= 40 && Math.max(...warm) < arbeit * 0.6) F.warm.push(ort + ' ' + warm + ' bei ' + arbeit);
      x.saetze.forEach((s, si) => { if (s.art === 'w') { s.ok = true; return; }
        const v = K.vorschlag(x, si), kg = v.kg == null ? 0 : v.kg, kann = Math.max(1, Math.floor(30 * (rm[x.u] * form / last(x.u, kg) - 1) - i * 0.8)), wdh = Math.min(v.wdh, kann), davor = x.saetze[si - 1];
        if (trainings > 2 && kann < v.wdh - 3) F.zuviel.push(ort + ' ' + kg + ' × ' + v.wdh + ', geht ' + kann);
        if (davor && davor.ok && davor.art !== 'w' && davor.kg === kg && davor.rir != null && v.wdh > davor.wdh + davor.rir) F.folge.push(ort + ' ' + kg + ': ' + davor.wdh + ' → ' + v.wdh);
        if (!i && e && e.kg != null && !A.leicht && e.kg !== kg) F.tipp.push(ort + ' Tipp ' + e.kg + ', Feld ' + kg);
        s.kg = kg; s.wdh = wdh; s.ok = true; if (N.reserve !== false) s.rir = Math.min(4, kann - wdh); zeile += kg + '×' + v.wdh + (wdh < v.wdh ? '→' + wdh : '') + (s.rir != null ? '@' + s.rir : '') + ' '; i++; });
      log.push(zeile + (e ? '| ' + e.text : '')); }
    K.trainingBeenden(true); S.dialog = null; for (const r of K.trainingRueckmeldung(S.db.trainings[A.id])) if (r.stillstand) F.still.push('W' + (w + 1) + ' ' + r.name); }
    for (const u in rm) rm[u] *= 1 + N.zuwachs; }
  window.__vor = 0; delete S.db.einst.leicht; return { ...F, log, trainings, ende: Object.fromEntries(N.vorlage.map(([u]) => [u, K.verlaufUebung(u).map((v) => v.kg)])) }; };
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch(), fehler = [], p = await seite(b, fehler);
  const fall = (...a) => p.evaluate((a) => window.fall(...a), a); let r;
  const d3 = (kg, ...w) => w.map((n) => [kg, n]);

  // Wiederholungen im zweiten Satz
  r = await fall('bankdruecken', 6, 10, [[3, d3(60, 10, 10, 10)]]); ok(r.kg === 62.5 && r.wdh === 6, 'Alle Sätze am oberen Ende: 62,5 kg × 6', r);
  r = await fall('bankdruecken', 6, 10, [[3, d3(60, 10, 10, 10)]], [[62.5, 6, 1]]); ok(r.kg === 62.5 && r.wdh === 6, 'Zweiter Satz nach der Steigerung: wieder 6, nicht 10', r);
  r = await fall('bankdruecken', 6, 10, [[3, d3(60, 8, 8, 7)]], [[60, 9, 1]]); ok(r.wdh === 9, 'Zweiter Satz steigert um eins wie bisher', r);
  r = await fall('bankdruecken', 6, 10, [[3, d3(60, 9, 9, 9)]], [[60, 7, 0]]); ok(r.kg === 60 && r.wdh === 7, 'Schlechter Tag: nie mehr als eben plus Reserve', r);
  r = await fall('bankdruecken', 8, 12, [[3, [[40, 12], [50, 10], [60, 8]]]]); ok(r.kg === 60 && r.wdh === 9, 'Pyramide: 60 kg × 9 statt × 12', r);
  r = await fall('kniebeugen', 5, null, [[3, d3(60, 5, 5, 4)]]); ok(r.kg === 60 && r.wdh === 5, 'Feste Zahl (5): nie 6 vorschlagen', r);
  // ab 3.236 (Fabian): ein Satz oben, die anderen mindestens in der Mitte
  r = await fall('bankdruecken', 6, 10, [[3, d3(60, 10, 9, 8)]]); ok(r.kg === 62.5 && r.wdh === 6 && /\(10, 9, 8\)/.test(r.text), '10, 9, 8 reicht für mehr Gewicht', r);
  r = await fall('bankdruecken', 6, 10, [[3, d3(60, 10, 9, 7)]]); ok(r.kg === 60 && r.wdh === 10 && /mindestens 8/.test(r.text), '10, 9, 7 reicht noch nicht, der Tipp nennt die Regel', r);
  r = await fall('bankdruecken', 6, 10, [[3, d3(60, 9, 9, 9)]]); ok(r.kg === 60 && r.wdh === 10, '9, 9, 9: erst muss ein Satz oben ankommen', r);
  r = await fall('bankdruecken', 6, 10, [[3, [[60, 8], [55, 10], [55, 10]]]]); ok(r.kg === 60, 'Nur mit weniger Gewicht oben: noch nicht steigern', r);
  r = await fall('bankdruecken', 6, 10, [[3, [[60, 10], [55, 8], [55, 8]]]]); ok(r.kg === 60, 'Leichtere Sätze zählen nur am oberen Ende', r);
  r = await fall('kniebeugen', 5, null, [[3, d3(60, 5, 5, 4)]]); ok(r.kg === 60, 'Feste Zahl (5): weiter alle Sätze', r);
  r = await fall('assisted-dips', 8, 12, [[3, d3(30, 12, 11, 10)]]); ok(r.kg === 27.5, 'Assistenzmaschine: 12, 11, 10 heißt weniger Hilfe', r);
  r = await fall('klimmzuege', 5, 8, [[3, d3(0, 8, 7, 7)]]); ok(r.kg === 0 && r.wdh === 8, 'Ohne Gewicht bleibt es bei allen Sätzen', r);
  r = await fall('kh-schulter', 8, 12, [[3, d3(20, 12, 11, 10)]]); ok(r.kg === 20 && /alle Sätze 12/.test(r.text), 'Großer Schritt mit Hanteln (20 → 22,5 kg): erst alle Sätze', r);
  r = await fall('kh-schulter', 8, 12, [[3, [[20, 12, 2], [20, 11, 1], [20, 10, 0]]]]); ok(r.kg === 22.5, 'Mit etwas Reserve im besten Satz geht es auch mit Hanteln früher', r);
  // kleine Hanteln
  r = await fall('seitheben', 10, 15, [[3, [[5, 15, 1], [5, 15, 0], [5, 15, 0]]]]); ok(r.kg === 5 && r.wdh === 16 && /7,5 kg/.test(r.text) && /50 Prozent/.test(r.text), 'Seitheben 5 kg × 15: erst mehr Wiederholungen statt 50 Prozent Sprung', r);
  r = await fall('seitheben', 10, 15, [[3, d3(5, 27, 27, 27)]]); ok(r.kg === 7.5 && r.wdh === 10, 'Bei 27 Wiederholungen kommt der Sprung', r);
  r = await fall('kh-schulter', 8, 12, [[3, d3(20, 12, 12, 12)]]); ok(r.kg === 22.5, '20 kg → 22,5 kg wie bisher', r);
  r = await fall('bankdruecken', 6, 10, [[3, d3(40, 10, 10, 10)]]); ok(r.kg === 42.5, 'Langhantel 40 → 42,5 kg wie bisher', r);
  r = await fall('seitheben', 10, 15, [[3, [[5, 10, 4], [7.5, 1, 0], [5, 10, 3]]]]); ok(r.kg === 5 && r.wdh === 11, 'Fehlversuch 7,5 kg × 1 wird nicht das neue Arbeitsgewicht', r);
  r = await fall('seitheben', 10, 15, [[3, d3(5, 12, 12, 12)]], [[5, 13, 4]]); ok(r.kg === 5 && !r.hoch, 'Viel Luft bei 5 kg: kein Sprung auf 7,5 kg mitten im Training', r);
  r = await fall('seitheben', 10, 15, [[3, [[7.5, 8, 0], [7.5, 8, 0], [7.5, 7, 0]]]]); ok(r.kg === 7.5 && r.wdh === 9, 'Knapp unter dem Bereich mit kleinen Hanteln: dranbleiben statt zurück auf 5 kg', r);
  ok(await p.evaluate(() => { const n = window.__kb.naechstesGewicht; return n(12, 'kh', 1) === 12.5 && n(13, 'kh', -1) === 12.5 && n(22.5, 'kh', 1) === 25 && n(100, 'lh', -1) === 97.5; }), 'Nächstes Gewicht nach 12 kg ist 12,5 kg, nicht 15');
  // ab 3.202: Gewichtsschritt je Übung (Kabelzug mit 5-kg-Platten)
  r = await fall('latziehen', 8, 12, [[3, d3(40, 12, 12, 12)]]); ok(r.kg === 42.5, 'Latziehen ohne Angabe: 40 → 42,5 kg', r);
  await p.evaluate(() => { window.__kb.S.db.einst.schrittJe = { latziehen: 5 }; });
  r = await fall('latziehen', 8, 12, [[3, d3(40, 12, 12, 12)]]); ok(r.kg === 45 && r.wdh === 8 && r.ekg === 45, 'Latziehen mit 5-kg-Schritt: 40 → 45 kg', r);
  r = await fall('kabelrudern', 8, 12, [[3, d3(40, 12, 12, 12)]]); ok(r.kg === 42.5, 'Andere Übung bleibt beim alten Schritt', r);
  ok(await p.evaluate(() => { const K = window.__kb, E = K.S.db.einst; E.schrittJe.latziehen = 7; const a = K.naechstesGewicht(35, 'ka', 1, 'latziehen'), c = K.naechstesGewicht(42, 'ka', -1, 'latziehen');
    E.lb = { latziehen: true }; E.schrittJe.latziehen = Math.round(10 * 45.359237) / 100; const lb = Math.round(K.naechstesGewicht(Math.round(100 * 45.359237) / 100, 'ka', 1, 'latziehen') / 0.45359237);
    delete E.lb; delete E.schrittJe; return a === 42 && c === 35 && lb === 110; }), '7-kg-Platten und 10-lb-Schritt');
  // ohne Gewicht
  r = await fall('klimmzuege', 5, 8, [[3, d3(0, 6, 6, 5)]]); ok(r.kg === 0 && r.wdh === 7, 'Klimmzüge: eine Wiederholung mehr', r);
  r = await fall('liegestuetze', 8, 12, [[3, d3(0, 15, 14, 13)]]); ok(r.wdh === 16, 'Liegestütze über dem Bereich: weiter steigern', r);
  r = await fall('high-plank', 20, 45, [[3, d3(0, 60, 60, 50)]]); ok(r.wdh === 60, 'Halten: nie weniger als letztes Mal', r);
  // weniger Sätze, Drop-Satz, Rückschritt
  r = await fall('bankdruecken', 6, 10, [[6, d3(60, 8, 8, 8)], [3, [[60, 8, 0], [60, 8, 0]]]]); ok(!/weniger/.test(r.text) && r.wdh === 9, 'Nur 2 statt 3 Sätze ist kein Rückschritt', r);
  r = await fall('bankdruecken', 6, 10, [[6, d3(60, 9, 9, 8)], [3, [[60, 7, 0], [60, 7, 0], [60, 6, 0]]]]); ok(/weniger/.test(r.text) && r.kg === 60 && r.wdh === 9, 'Echter Rückschritt: die Wiederholungen von davor, nicht 6', r);
  r = await fall('bankdruecken', 6, 10, [[3, [[60, 10], [60, 10], [60, 10], [40, 8, null, 'd']]]]); ok(r.kg === 62.5, 'Drop-Satz hält die Steigerung nicht auf', r);
  // leichte Woche
  r = await fall('bankdruecken', 6, 10, [[10, d3(60, 8, 8, 8)], [3, d3(55, 10, 10), true]]); ok(r.kg === 60 && r.wdh === 9, 'Nach der leichten Woche geht es bei 60 × 9 weiter', r);
  r = await fall('bankdruecken', 6, 10, [[3, d3(60, 8, 8, 8)]], [[55, 8, 4]], true); ok(!r.hoch && r.kg === 55, 'Leichte Woche: 4 in Reserve heißt nicht schwerer', r);
  r = await fall('bankdruecken', 6, 10, [[3, d3(60, 8, 8, 8)]], [], true); ok(r.wdh === 8 && r.kg < 60, 'Leichte Woche: leichter und nicht mehr Wiederholungen', r);
  // lange Pause
  r = await fall('bankdruecken', 6, 10, [[42, d3(80, 10, 10, 10)]]); ok(r.kg === 72.5 && r.wdh === 6 && /Pause von 6 Wochen/.test(r.text), '6 Wochen Pause: 72,5 statt 82,5 kg', r);
  r = await fall('bankdruecken', 6, 10, [[200, d3(80, 10, 10, 10)]]); ok(r.kg === 65, 'Halbes Jahr Pause: ein Fünftel weniger', r);
  r = await fall('bankdruecken', 6, 10, [[14, d3(80, 10, 10, 10)]]); ok(r.kg === 82.5, '2 Wochen Pause ändern nichts', r);
  r = await fall('klimmzuege', 5, 8, [[42, d3(0, 4, 4, 3)]]); ok(r.wdh === 4, 'Pause ohne Gewicht: nie mehr als zuletzt', r);
  // Stillstand
  const still = (liste) => p.evaluate((l) => { window.vorleben('bankdruecken', 6, 10, l); return window.__kb.trainingRueckmeldung(window.__kb.S.db.trainings['x' + (l.length - 1)])[0].stillstand; }, liste);
  const reihe = (...s) => s.map((x, i) => [(s.length - i) * 3, x]);
  ok(!await still(reihe(d3(40, 8, 8, 8), d3(40, 9, 9, 9), d3(40, 10, 10, 10), d3(42.5, 6, 6, 6), d3(42.5, 7, 7, 7), d3(42.5, 8, 8, 7))), 'Nach Plan gesteigert ist kein Stillstand');
  ok(!await still(reihe(d3(60, 9, 7, 6), d3(60, 9, 7, 6), d3(60, 9, 7, 6), d3(60, 9, 8, 6), d3(60, 9, 8, 7), d3(60, 9, 9, 7))), 'Mehr Wiederholungen in den hinteren Sätzen ist kein Stillstand');
  ok(await still(reihe(...Array(6).fill(d3(60, 8, 7, 7)))), 'Sechsmal dasselbe bleibt Stillstand');
  ok(!await still([[50, d3(60, 9, 9, 9)], [47, d3(60, 9, 9, 9)], [44, d3(60, 9, 9, 9)], [10, d3(55, 6, 6, 6)], [6, d3(55, 8, 8, 8)], [2, d3(60, 6, 6, 6)]]), 'Nach dem Urlaub kein „kein Fortschritt“');
  // Anzeige: Tipp in der leichten Woche nennt kein anderes Gewicht als das Feld
  await p.evaluate(() => { const K = window.__kb; window.fall('bankdruecken', 6, 10, [[3, [[60, 8], [60, 8], [60, 8]]]]); K.S.db.einst.leicht = { ab: Date.now(), bis: Date.now() + 5 * 864e5 }; K.S.empAuf = { bankdruecken: true }; K.starteTraining({ id: null, name: 'T', uebungen: [{ u: 'bankdruecken', saetze: 3, ziel: 6, bis: 10 }] }); });
  r = await p.textContent(k('empfehlung-0')); ok(/Leichte Woche/.test(r) && !/60 kg/.test(r), 'Tipp in der leichten Woche passt zum Feld', r);
  await p.evaluate(() => { const S = window.__kb.S; S.aktiv = null; S.empAuf = {}; delete S.db.einst.leicht; });

  // 12 Wochen, zwei Trainings je Woche
  const nutzer = {
    'Einsteiger': { vorlage: [['kniebeugen', 3, 6, 10], ['bankdruecken', 3, 6, 10], ['seitheben', 3, 10, 15], ['kh-curls', 3, 10, 15]], kraft: { kniebeugen: 60, bankdruecken: 45, seitheben: 8, 'kh-curls': 12 }, zuwachs: 0.025, wochen: 12 },
    'Einsteiger ohne Reserve': { vorlage: [['kniebeugen', 3, 6, 10], ['bankdruecken', 3, 6, 10]], kraft: { kniebeugen: 60, bankdruecken: 45 }, zuwachs: 0.025, wochen: 12, reserve: false },
    'Kleine Hanteln': { vorlage: [['seitheben', 3, 10, 15], ['kh-schulter', 3, 8, 12], ['kh-bank', 3, 8, 12], ['bulgarisch', 3, 8, 12]], kraft: { seitheben: 7.5, 'kh-schulter': 15, 'kh-bank': 20, bulgarisch: 18 }, zuwachs: 0.015, wochen: 12 },
    'Körpergewicht und Hilfe': { vorlage: [['klimmzuege', 3, 5, 8], ['liegestuetze', 3, 8, 12]], kraft: { klimmzuege: 92, liegestuetze: 105 }, zuwachs: 0.012, wochen: 12 },
    'Mit leichter Woche': { vorlage: [['kniebeugen', 3, 6, 10], ['bankdruecken', 3, 6, 10]], kraft: { kniebeugen: 90, bankdruecken: 70 }, zuwachs: 0.01, wochen: 12, leicht: [5] },
  };
  for (const [name, N] of Object.entries(nutzer)) { const e = await p.evaluate(leben, N); if (LANG) console.log(e.log.join('\n'));
    ok(e.trainings === 24, name + ': 24 Trainings', e.trainings); ok(!e.zuviel.length, name + ': kein Vorschlag weit über dem Machbaren', e.zuviel.slice(0, 4)); ok(!e.folge.length, name + ': Folgesätze passen zum Satz davor', e.folge.slice(0, 4));
    ok(!e.warm.length, name + ': Aufwärmsätze wachsen mit', e.warm.slice(0, 4)); ok(!e.tipp.length, name + ': Tipp und Feld nennen dasselbe Gewicht', e.tipp.slice(0, 4));
    if (/Einsteiger/.test(name)) { ok(e.still.length <= 1, name + ': kein falsches „kein Fortschritt“ (früher 11 bis 36 Mal)', e.still); ok(e.ende.kniebeugen.at(-1) > e.ende.kniebeugen[0], name + ': Gewicht steigt', e.ende.kniebeugen); } }
  // selbst geänderte Aufwärmsätze bleiben (Fabian, 3.185)
  r = await p.evaluate(() => { const K = window.__kb; window.vorleben('kniebeugen', 6, 10, [[3, [[20, 10, null, 'w'], [80, 10], [80, 10], [80, 10]]]]); K.starteTraining({ id: null, name: 'T', uebungen: [{ u: 'kniebeugen', saetze: 3, ziel: 6, bis: 10, aw: 1 }] }); const s = K.S.aktiv.uebungen[0].saetze[0]; K.S.aktiv = null; return s; });
  ok(r.art === 'w' && r.kg === 20 && r.wdh === 10, 'Eigener Aufwärmsatz (20 × 10) bleibt, wie er war', r);
  // Englisch: keine deutschen Reste in den neuen Texten
  r = await p.evaluate(() => { const K = window.__kb, S = K.S; S.db.einst.sprache = 'en'; const aus = [], zeig = (u, ziel, bis, l) => { window.vorleben(u, ziel, bis, l); S.empAuf = { [u]: true }; K.starteTraining({ id: null, name: 'T', uebungen: [{ u, saetze: 3, ziel, bis }] }); aus.push(document.querySelector('[data-k="empfehlung-0"]').textContent); S.aktiv = null; };
    const s3 = (kg, w) => [[kg, w], [kg, w], [kg, w]]; zeig('seitheben', 10, 15, [[3, s3(5, 15)]]); zeig('bankdruecken', 6, 10, [[42, s3(80, 9)]]); zeig('assisted-dips', 8, 12, [[42, s3(30, 9)]]); zeig('seitheben', 10, 15, [[42, s3(2.5, 12)]]); zeig('klimmzuege', 5, 8, [[42, s3(0, 6)]]); zeig('bankdruecken', 6, 10, [[3, [[60, 10], [60, 9], [60, 8]]]]); zeig('bankdruecken', 6, 10, [[3, s3(60, 8)]]); zeig('assisted-dips', 8, 12, [[3, s3(30, 9)]]); zeig('kh-schulter', 8, 12, [[3, s3(20, 9)]]);
    S.db.einst.leicht = { ab: Date.now(), bis: Date.now() + 864e5 }; zeig('bankdruecken', 6, 10, [[3, s3(60, 8)]]); delete S.db.einst.leicht; S.empAuf = {}; S.db.einst.sprache = 'de'; return aus; });
  if (LANG) console.log(r.join('\n')); ok(!r.some((t) => /[äöüß]|\b(Pause|Fang|Hilfe|Wochen|Kraft|bleib|Sätze|Schritt|mit|und|bis)\b/i.test(t)), 'Englisch: neue Tipps ganz übersetzt', r);
  ok(!fehler.length, 'Keine Fehler in der Konsole', fehler.slice(0, 3));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Alles in Ordnung'); process.exit(schlecht ? 1 : 0);
})();
