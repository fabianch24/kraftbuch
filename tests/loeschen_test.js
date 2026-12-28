// „Alle Sätze löschen“ einer Übung (ab 3.245): nur diese Übung, Rückgängig, zweites Gerät, alte Sicherung. Nur erfundene Daten.
// Aufruf: node tests/loeschen_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website'), BILDER = process.argv[2];
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
const TAG = 864e5, JETZT = Date.now(), A = 'incline-dumbbell-fly', B = 'db-fly';
const satz = (kg, wdh, art = 'n') => ({ kg, wdh, art, ok: true }), tr = (id, tage, u, saetze, mehr) => ({ id, name: 'Training ' + id, start: JETZT - tage * TAG, ende: JETZT - tage * TAG + 36e5, t: JETZT - tage * TAG, uebungen: [{ u, saetze, ...mehr }] });
const DB = () => ({ v: 1, uebungen: {},
  trainings: { a1: tr('a1', 60, A, [satz(99, 12), satz(99, 10)]), b1: tr('b1', 20, B, [satz(20, 10)]),
    ab: { ...tr('ab', 5, A, [satz(16, 8)]), uebungen: [{ u: A, saetze: [satz(16, 8), satz(18, 8, 'w')], ss: 's' }, { u: B, saetze: [satz(22, 6)], ss: 's' }] } },
  vorlagen: {}, koerper: {}, essen: {}, notizen: {}, plan: null, einst: { t: 3, ort: {} } });
(async () => {
  await new Promise((r) => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/', b = await chromium.launch(), fehler = [];
  // Ein „Gerät“ ist ein eigener Browser-Kontext. Die Cloud liegt hier im Test und wird jedem Gerät als Kopie gegeben.
  const cloud = {};
  const geraet = async (db, groesse = { width: 390, height: 844 }, mehr = {}) => {
    const ctx = await b.newContext({ viewport: groesse, deviceScaleFactor: BILDER ? 2 : 1, hasTouch: true, ...mehr }); await ctx.addInitScript((d) => { window.__kb_test = true; if (d && !localStorage.getItem('kb-db')) localStorage.setItem('kb-db', d); }, db && JSON.stringify(db)); await ctx.addInitScript(require('./wolke.js'));
    await ctx.exposeFunction('cloudLesen', (p) => cloud[p] || null); await ctx.exposeFunction('cloudSchreiben', (p, v) => { cloud[p] = JSON.parse(v); });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message)); await p.goto(URL_); await p.waitForFunction(() => window.__kb && window.__kb.uebung('chin-ups').name !== 'Unbekannte Übung');
    await p.evaluate(() => { const K = window.__kb; K.FB.db = {}; K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), getDoc: async (r) => { const d = await window.cloudLesen(r.pfad); return { exists: () => !!d, data: () => d }; }, setDoc: async (r, v) => { await window.cloudSchreiben(r.pfad, JSON.stringify(v)); }, collection: () => ({}), query: () => ({}), where: () => ({}), getDocs: async () => ({ docs: [], forEach() {} }), limit: () => ({}), orderBy: () => ({}) }; window.__wolke(K.FB.fs);
      window.sync = async () => { K.S.nutzer = { uid: 'test', displayName: 'Test' }; await K.abgleich(); const s = K.S.sync; K.S.nutzer = null; return s; }; });
    return p; };
  const p = await geraet(DB()), stand = (q) => q.evaluate(() => Object.values(window.__kb.S.db.trainings).filter((t) => !t.weg).flatMap((t) => t.uebungen.map((x) => t.id + ':' + x.u + ':' + x.saetze.map((s) => s.kg).join('/'))).sort().join(' '));
  const vorher = await stand(p), nur = 'ab:db-fly:22 b1:db-fly:20';
  await p.evaluate(() => window.sync()); const h2 = await geraet(DB()); await h2.evaluate(() => window.sync());
  await p.evaluate(() => { window.__kb.S.aktiv = { id: 'akt', name: 'Läuft', start: Date.now(), uebungen: [{ u: 'incline-dumbbell-fly', saetze: [{ kg: 14, wdh: 10, ok: true, art: 'n' }] }] }; window.__kb.zeige('uebung', { id: 'incline-dumbbell-fly' }); });
  await p.click(k('ueb-menue')); await p.click(k('ueb-alle-loeschen'));
  ok(/4 Sätze aus 2 Trainings/.test(await p.textContent(k('ueloeschen-zahl'))) && /1 Training hat nur diese/.test(await p.textContent(k('ueloeschen-ganz'))) && !!(await p.$(k('ueloeschen-sichern'))), 'Vorher stehen Zahl, ganze Trainings und Sicherung da: ' + await p.textContent('.dialog'));
  await p.click(k('ueloeschen-nein')); ok(await stand(p) === vorher, 'Abbrechen ändert nichts');
  const loeschen = async () => { await p.click(k('ueb-menue')); await p.click(k('ueb-alle-loeschen')); await p.click(k('ueloeschen-ja')); };
  await loeschen(); ok(await stand(p) === nur, 'Nur diese Variante ist weg, andere Übungen bleiben: ' + await stand(p));
  ok(await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.length === 1 && !window.__kb.rekorde('incline-dumbbell-fly').kg && !window.__kb.S.db.trainings.ab.uebungen[0].ss), 'Laufendes Training bleibt, Bestwerte leer, Supersatz aufgelöst');
  ok(/4 Sätze gelöscht.*ganz weg/.test(await p.innerText(k('hinweis'))), 'Hinweis nennt das ganz gelöschte Training');
  await p.evaluate(() => window.__kb.rueckgaengig()); ok(await stand(p) === vorher, 'Rückgängig stellt alles her');
  await p.waitForTimeout(20); await loeschen(); await p.evaluate(() => window.sync()); await h2.evaluate(() => window.sync()); await p.evaluate(() => window.sync());
  ok(await stand(h2) === nur && await stand(p) === nur, 'Zweites Gerät: gelöschte Sätze kommen nicht zurück: ' + await stand(h2));
  await p.evaluate((d) => window.__kb.sicherungLaden(new File([JSON.stringify(d)], 'alt.json')), DB()); await p.waitForFunction(() => window.__kb.S.hinweis === 'Sicherung geladen.');
  ok(await stand(p) === nur, 'Alte Sicherung laden bringt sie nicht von selbst zurück'); await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'daten' })); await p.click(k('sicherung-zurueckholen'));
  ok(await stand(p) === vorher, '„Gelöschtes wiederherstellen“ holt auch die Sätze aus geänderten Trainings: ' + await stand(p));
  ok(!fehler.length, 'Keine Fehler in der Seite ' + fehler.slice(0, 3).join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Löschen: alles ok'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
