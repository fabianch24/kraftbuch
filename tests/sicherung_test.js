// Sicherung als Datei (ab 3.199, beim Durchspielen gefunden): speichern, auf einem leeren und einem benutzten Gerät laden, kaputte und falsche
// Dateien, Gelöschtes zurückholen, voller Speicher. Nur erfundene Daten. Aufruf: node tests/sicherung_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
const BILD = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWmD6QAAAABJRU5ErkJggg==';
(async () => {
  await new Promise((r) => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/', b = await chromium.launch(), fehler = [];
  const geraet = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', serviceWorkers: 'block', acceptDownloads: true });
    await ctx.addInitScript(() => { window.__kb_test = true; });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => fehler.push(e.message)); await p.goto(URL_); await p.waitForFunction(() => window.__kb && window.__kb.zeige); return p; };
  const daten = (p) => p.evaluate(() => window.__kb.zeige('mehr', { teil: 'daten' }));
  const lade = async (p, inhalt) => { await daten(p); await p.evaluate(() => { window.__kb.S.sicherung = null; }); await p.setInputFiles(k('import') + ' input', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(inhalt) });
    await p.waitForSelector(k('sicherung-ergebnis')); await p.waitForTimeout(200); return p.innerText(k('sicherung-ergebnis')); };
  const db = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__kb.S.db)));
  const speichern = async (p) => { await daten(p); const [d] = await Promise.all([p.waitForEvent('download'), p.click(k('export'))]); return fs.readFileSync(await d.path(), 'utf8'); };

  // Gerät A: von allem etwas
  const a = await geraet();
  await a.evaluate(async (BILD) => { const K = window.__kb, S = K.S, t = Date.now(), tag = 864e5;
    Object.assign(S.db.einst, { pause: 180, pauseAuto: false, stange: 15, szStange: 7.5, smStange: 0, farbe: 'gruen', modus: 'hell', sprache: 'de', lb: { latziehen: true }, fav: { bankdruecken: true }, ziele: { bankdruecken: 100 }, aus: ['monat'], laufen: true, khSchritt: 1, schritt: 5, scheiben: [20, 10, 5], wach: false, reserve: false, plusMinus: true, kalender: { tage: [1, 3], zeit: '07:30' }, profilName: 'Testperson', gewichtZiel: 80, altJe: false, wochenziel: 4, t });
    S.db.uebungen['eigen-1'] = { id: 'eigen-1', name: 'Testzug', gruppe: 'Rücken', geraet: 'ka', eigen: true, t };
    S.db.uebungen['eigen-2'] = { id: 'eigen-2', name: 'Doppelt', gruppe: 'Rücken', geraet: 'ka', eigen: true, zu: 'latziehen', t };
    S.db.vorlagen.v1 = { id: 'v1', name: 'Mein Tag', t, notiz: 'Griff eng', uebungen: [{ u: 'eigen-1', saetze: 4, ziel: 8, bis: 12, pause: 100, pausen: [100, 120] }] };
    S.db.vorlagen['start-push'] = { id: 'start-push', weg: true, t };
    for (const [id, vor] of [['a', 3], ['b', 40]]) S.db.trainings[id] = { id, t, start: t - vor * tag, ende: t - vor * tag + 36e5, name: 'Mein Tag', notiz: 'gut', je: 1, uebungen: [{ u: 'bankdruecken', notiz: 'Ellbogen', saetze: [{ kg: 60, wdh: 8, ok: true, art: 'n', rir: 2 }] }] };
    S.db.essen.e1 = { id: 'e1', t, zeit: t - 36e5, art: 'mittag', notiz: 'Reis', foto: true, eiweiss: 30 };
    S.db.koerper['kg-x'] = { id: 'kg-x', t, datum: t - tag, kg: 81.5 }; S.db.koerper['bild-2026-12-01'] = { id: 'bild-2026-12-01', t, datum: Date.parse('2026-12-01'), bild: true };
    S.db.koerper['lauf-1'] = { id: 'lauf-1', t, datum: t - tag, lauf: { km: 5, sek: 1500 } };
    S.db.notizen.bankdruecken = { id: 'bankdruecken', t, text: 'Füße fest' };
    S.db.plan = { id: 'p1', t, seit: t, name: 'Testplan', tage: [{ name: 'Tag A', uebungen: [] }] };
    await new Promise((ok, nein) => { const q = indexedDB.open('kraftbuch-fotos'); q.onsuccess = () => q.result.close(); q.onerror = nein; ok(); });
    K.sichern(); }, BILD);
  // Fotos über die App ablegen
  await a.evaluate((BILD) => window.__kb.sicherungLaden(new File([JSON.stringify({ trainings: {}, koerperbilder: { 'bild-2026-12-01': BILD }, essenbilder: { e1: BILD } })], 'f.json')), BILD);
  await a.waitForTimeout(300);
  const datei = await speichern(a), inhalt = JSON.parse(datei), vorher = await db(a);
  ok(inhalt.essenbilder && inhalt.essenbilder.e1 === BILD && inhalt.koerperbilder['bild-2026-12-01'] === BILD, 'Beide Fotos stehen in der Datei');
  ok(/2 Trainings/.test(await a.innerText(k('sicherung-ergebnis'))), 'Speichern sagt, was in der Datei ist');

  // Leeres Gerät, auf dem schon etwas umgestellt wurde (vorher gingen dann alle Einstellungen verloren)
  const q = await geraet();
  await q.evaluate(() => { const K = window.__kb; K.S.db.einst.modus = 'dunkel'; K.S.db.einst.t = Date.now() + 5000; K.sichern(); });
  const text = await lade(q, datei), nachher = await db(q);
  const anders = [];
  for (const feld of ['uebungen', 'vorlagen', 'trainings', 'koerper', 'essen', 'notizen']) for (const [id, x] of Object.entries(vorher[feld])) if (JSON.stringify(nachher[feld][id]) !== JSON.stringify(x)) anders.push(feld + '/' + id);
  ok(!anders.length, 'Jeder Eintrag ist wie vorher ' + anders.join(' '));
  ok(JSON.stringify(nachher.plan) === JSON.stringify(vorher.plan), 'Plan ist da');
  const eAnders = Object.keys(vorher.einst).filter((x) => !['t', 'modus'].includes(x) && JSON.stringify(vorher.einst[x]) !== JSON.stringify(nachher.einst[x]));
  ok(!eAnders.length && nachher.einst.modus === 'dunkel', 'Alle Einstellungen übernommen, die hier neu gewählte bleibt ' + eAnders.join(' '));
  ok(/Einstellungen übernommen/.test(text) && /2 Trainings/.test(text), 'Ergebnis nennt, was dazukam');
  const fotos = await q.evaluate(async () => { const x = JSON.parse(await new Promise((ok) => { const K = window.__kb; K.fotoDaten('e1').then((d) => ok(JSON.stringify(d))); })); return x; });
  ok(fotos === BILD, 'Essensfoto ist da');
  await q.reload(); await q.waitForFunction(() => window.__kb && window.__kb.zeige);
  const neu = await db(q); ok(Object.keys(neu.trainings).length === 2 && neu.einst.stange === 15 && neu.einst.smStange === 0, 'Nach Neuladen noch da');
  ok(/war schon da/.test(await lade(q, datei)), 'Zweimal laden ändert nichts');

  // Gelöschtes bleibt gelöscht, lässt sich aber zurückholen
  await q.evaluate(() => { const K = window.__kb; K.S.db.trainings.a = { ...K.S.db.trainings.a, weg: true, t: Date.now() + 1000 }; K.sichern(); });
  ok(/gelöscht/.test(await lade(q, datei)) && (await db(q)).trainings.a.weg, 'Gelöschtes Training bleibt gelöscht und wird gemeldet');
  await q.click(k('sicherung-zurueckholen')); ok(!(await db(q)).trainings.a.weg, '„Wiederherstellen“ holt es zurück');

  // Kaputte und falsche Dateien
  for (const [name, x] of [['abgeschnitten', datei.slice(0, 400)], ['Text als Trainings', '{"trainings":"abc"}'], ['null', 'null'], ['fremde Datei', '{"a":1}'], ['CSV', 'Date;Exercise\n1;2'], ['leer', '']]) {
    const vor = JSON.stringify(await db(q)), t = await lade(q, x);
    ok(/Nicht geladen/.test(t) && /nichts geändert/.test(t) && JSON.stringify(await db(q)) === vor, 'Nichts geändert bei: ' + name);
  }
  const t2 = await lade(q, JSON.stringify({ trainings: { z: { id: 'z', t: 1, start: 1 }, y: 5 }, vorlagen: { w: { id: 'w', t: 1 } }, einst: 'x', plan: { tage: 3 } }));
  ok(/3 beschädigte Einträge/.test(t2) && !(await db(q)).trainings.z, 'Kaputte Einträge werden ausgelassen und gezählt');
  for (const v of ['verlauf', 'fortschritt', 'training']) await q.evaluate((v) => window.__kb.zeige(v), v);

  // Alte Sicherung ohne neuere Felder
  const alt = await geraet();
  await lade(alt, JSON.stringify({ v: 1, trainings: { o: { id: 'o', t: 5, start: 1.7e12, ende: 1.7e12 + 1e6, name: 'Alt', uebungen: [{ u: 'kniebeugen', saetze: [{ kg: 50, wdh: 5 }] }] } } }));
  ok((await db(alt)).trainings.o && Object.keys((await db(alt)).vorlagen).length >= 3, 'Alte Sicherung lädt, Vorlagen bleiben');

  // Voller Speicher: nie still
  const voll = await geraet();
  await voll.evaluate(() => { const alt = Storage.prototype.setItem; Storage.prototype.setItem = function (s, w) { if (s === 'kb-db') throw new Error('voll'); return alt.call(this, s, w); }; });
  ok(/Speicher ist voll/.test(await lade(voll, datei)), 'Voller Speicher wird gemeldet');

  ok(!fehler.length, 'Keine Fehler in der Seite ' + fehler.join(' | '));
  await b.close(); server.close(); process.exit(schlecht ? 1 : 0);
})();
