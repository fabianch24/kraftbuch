// Eigene Namen bleiben auf Englisch, wie sie sind (ab 3.223): Übungen, Vorlagen, Notizen, Essen, Freunde, Beiträge, auch in zusammengesetzten
// Zeilen und Vorlesetexten. Eingebautes wird weiter übersetzt. Nur erfundene Daten. Aufruf: node tests/eigennamen_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; };
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch(), fehler = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__kb_test = true; }); await ctx.route(/\/firebase\//, (r) => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
  await p.evaluate(() => { const K = window.__kb, S = K.S, n = Date.now();
    S.db.einst.sprache = 'en';
    S.db.uebungen.eigen1 = { id: 'eigen1', t: n, name: 'Testzug am Turm', gruppe: 'Rücken', geraet: 'kabel' };
    S.db.vorlagen.v1 = { id: 'v1', t: n, name: 'Beine und Bauch bei Uwe', ordner: 'Plan am Montag', uebungen: [{ u: 'eigen1', saetze: 3 }, { u: 'bankdruecken', saetze: 3 }] };
    S.db.vorlagen.v2 = { id: 'v2', t: n, name: 'Zug am Turm (Kopie)', uebungen: [{ u: 'eigen1', saetze: 1 }] };
    S.db.trainings.a = { id: 'a', t: n, start: n - 864e5, ende: n - 864e5 + 36e5, name: 'Rücken mit Uwe am Abend', notiz: 'Heute nur am Turm gezogen', mit: [{ n: 'Uwe vom Turm' }], uebungen: [{ u: 'eigen1', saetze: [{ kg: 40, wdh: 8, fertig: true }] }, { u: 'bankdruecken', saetze: [{ kg: 62.5, wdh: 5, fertig: true }] }] };
  });
  // Alle sichtbaren Texte samt Vorlesetexten einer Ansicht, auch translate=no
  const alles = (a, x) => p.evaluate(async ([a, x]) => { window.__kb.zeige(a, x); await new Promise((r) => setTimeout(r, 30));
    return document.body.innerText + '\n' + [...document.querySelectorAll('[aria-label],[title],input')].map((e) => [e.getAttribute('aria-label'), e.title, e.value].join(' ')).join('\n'); }, [a, x || {}]);
  const falsch = /on Turm|from Turm|Legs and Abs|Abs bei|Testzug on|Today nur|Plan on Monday|Workout on Monday|Back mit|Back with|in the Evening mit/;
  let gesehen = '';
  for (const [a, x] of [['training'], ['vorlage', { id: 'v1' }], ['vorlage', { id: 'v2' }], ['verlauf'], ['tr', { id: 'a' }], ['uebung', { id: 'eigen1' }], ['uebungen'], ['fortschritt'], ['fortschritt', { teil: 'kraft' }]]) {
    const t = await alles(a, x); gesehen += t; const f = t.match(new RegExp('.*(' + falsch.source + ').*'));
    ok(!f, a + ' ' + JSON.stringify(x || {}) + (f ? ': ' + f[0] : ''));
  }
  for (const n of ['Testzug am Turm', 'Beine und Bauch bei Uwe', 'Rücken mit Uwe am Abend']) ok(gesehen.includes(n), '„' + n + '“ steht unverändert da');
  ok(gesehen.includes('Bench Press') && !gesehen.includes('Bankdrücken'), 'eingebaute Übung ist englisch');
  // Rückfragen, Teilen, Bilder und Meldungen laufen über enText
  const t = await p.evaluate(async () => { const K = window.__kb; return [K.enText('Mein Trainingsplan „Testzug am Turm“ im Kraftbuch'), K.enText('Beine und Bauch bei Uwe · Vorlage gelöscht.'), K.enText('Zug am Turm (Kopie)')]; });
  ok(t[0].includes('Testzug am Turm') && !t[0].includes('Mein Trainingsplan'), t[0]);
  ok(t[1].includes('Beine und Bauch bei Uwe') && !t[1].includes('gelöscht'), t[1]);
  ok(t[2] === 'Zug am Turm (Copy)', t[2]);
  // ab 3.233: die auf Englisch gespeicherte Tabelle lädt mit denselben Übungen (vorher wurde aus jeder eine zweite, eigene)
  const ids = await p.evaluate(() => { const K = window.__kb, csv = ['Datum;Uhrzeit;Training;Dauer (min);Übung;Satz;Art;Gewicht (kg);Wiederholungen', ...['bankdruecken', 'latziehen', 'seitheben'].map((id) => '2026-01-01;10:00;X;60;' + K.uebung(id).name + ';1;Normaler Satz;40;8')].join('\n');
    return K.importLesen(csv).trainings[0].uebungen.map((x) => x.u).join(); });
  ok(ids === 'bankdruecken,latziehen,seitheben', 'englische Tabelle lädt wieder: ' + ids);
  // ab 3.238: selbst vergebener Trainingsname auch im Eingabefeld englisch; Adduktoren/Unterarme nur mit Sätzen, der Plan zählt sie nicht
  const neu = await p.evaluate(async () => { const K = window.__kb, S = K.S, warte = () => new Promise((r) => setTimeout(r, 30));
    const zeilen = async () => { K.zeige('fortschritt', { teil: 'muskeln' }); await warte(); return ['add', 'unterarm'].map((k) => (document.querySelector('[data-k="muskel-' + k + '"]') || {}).textContent || '').join('|'); };
    const ohne = await zeilen(), kat = (m) => Object.keys(K.planMuskeln({ tage: [] })).includes(m);
    K.starteTraining(null); K.zeige('training'); await warte(); const feld = document.querySelector('[data-k="name"]').value, gespeichert = S.aktiv.name; S.aktiv = null;
    return { ohne, feld, gespeichert, plan: kat('add') || kat('unterarm') }; });
  ok(/workout$/.test(neu.feld) && /^Training am /.test(neu.gespeichert), 'Namensfeld: ' + neu.feld + ' (gespeichert: ' + neu.gespeichert + ')');
  ok(neu.ohne === '|' && !neu.plan, 'ohne Sätze keine Zeilen Adduktoren/Unterarme');
  const mit = await p.evaluate(async () => { const K = window.__kb, S = K.S, n = Date.now();
    const finde = (m) => m === 'Adduktoren' ? 'hip-adduction' : 'dumbbell-wrist-curl';
    S.db.trainings.w = { id: 'w', t: n, start: n - 36e5, ende: n, name: 'X', uebungen: [finde('Adduktoren'), finde('Unterarme')].map((u) => ({ u, saetze: [{ kg: 20, wdh: 10, ok: true }] })) };
    K.zeige('fortschritt', { teil: 'muskeln' }); await new Promise((r) => setTimeout(r, 30));
    return ['add', 'unterarm'].map((k) => (document.querySelector('[data-k="muskel-' + k + '"]') || {}).textContent || ''); });
  ok(/^Adductors\d/.test(mit[0]) && /^Forearms\d/.test(mit[1]), 'mit Sätzen: ' + mit.join(', '));
  ok(!fehler.length, 'keine Programmfehler ' + fehler.join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Alles gut'); process.exit(schlecht ? 1 : 0);
})();
