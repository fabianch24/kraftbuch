// Gelöschtes mit einem Tipp zurückholen (ab 3.220): jede Art des Löschens, vor und nach dem Hochladen, ohne Netz, mit zweitem Gerät und nach dem Neuladen.
// Nur erfundene Daten. Aufruf: node tests/rueckgaengig_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
const BILD = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAFCAIAAADtz9qMAAAAEElEQVR4nGM4kWIERwxkcACE0htZfIvpKgAAAABJRU5ErkJggg==';
const ESSEN = 'nutzer/test/daten/gym-essen', STAMM = 'nutzer/test/daten/gym-stamm', FOTO = 'nutzer/test/daten/gym-foto-m1';
(async () => {
  await new Promise((r) => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/', b = await chromium.launch(), fehler = [];
  const cloud = {};
  const geraet = async (breite) => {
    const ctx = await b.newContext({ viewport: { width: breite || 390, height: 844 }, hasTouch: !breite, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.__kb_test = true; }); await ctx.addInitScript(require('./wolke.js'));
    await ctx.route(/\/firebase\//, (r) => r.abort());
    await ctx.exposeFunction('cloudLesen', (p) => cloud[p] || null); await ctx.exposeFunction('cloudSchreiben', (p, v) => { if (v == null) delete cloud[p]; else cloud[p] = JSON.parse(v); });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
    p.verbinden = async () => { await p.waitForFunction(() => window.__kb && window.__kb.zeige);
      await p.evaluate(() => { const K = window.__kb; K.FB.db = {}; K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), getDoc: async (r) => { const d = await window.cloudLesen(r.pfad); return { exists: () => !!d, data: () => d }; }, setDoc: async (r, v) => { await window.cloudSchreiben(r.pfad, JSON.stringify(v)); }, deleteDoc: async (r) => { await window.cloudSchreiben(r.pfad, null); }, collection: () => ({}), query: () => ({}), where: () => ({}), getDocs: async () => ({ docs: [], forEach() {} }), limit: () => ({}), orderBy: () => ({}) }; window.__wolke(K.FB.fs);
        window.sync = async () => { K.S.nutzer = { uid: 'test', displayName: 'Test' }; await K.abgleich(); return K.S.sync; }; }); };
    await p.goto(URL_); await p.verbinden(); return p; };
  const p = await geraet(), q = await geraet();
  const zeige = (s, a, x) => s.evaluate(([a, x]) => window.__kb.zeige(a, x), [a, x || {}]);
  const da = (s, feld, id) => s.evaluate(([f, i]) => { const e = window.__kb.S.db[f][i]; return !!e && !e.weg; }, [feld, id]);
  const oben = (doc, feld, id) => { const e = cloud[doc] && cloud[doc][feld] && cloud[doc][feld][id]; return e ? (e.weg ? 'weg' : 'da') : 'fehlt'; };
  const idb = (s, key) => s.evaluate((key) => new Promise((ok) => { const r = indexedDB.open('kb-fotos'); r.onsuccess = () => { const g = r.result.transaction('fotos').objectStore('fotos').get(key); g.onsuccess = () => ok(g.result || null); }; }), key);
  const zurueck = async (s) => { await s.click(k('rueckgaengig')); await s.waitForTimeout(150); };
  const warte = async (f, ms) => { for (let t = 0; t < (ms || 5000); t += 100) { if (await f()) return true; await p.waitForTimeout(100); } return false; };

  await p.evaluate((bild) => new Promise((ok) => { const K = window.__kb, S = K.S, n = Date.now();
    S.db.essen.m1 = { id: 'm1', t: n, zeit: n - 36e5, art: 'abend', notiz: 'Pizza', foto: true };
    S.db.uebungen.eigen1 = { id: 'eigen1', t: n, name: 'Mein Zug', gruppe: 'Rücken', geraet: 'kabel' };
    S.db.vorlagen.v1 = { id: 'v1', t: n, name: 'Push', uebungen: [{ u: 'bankdruecken', saetze: 3, ss: 1 }, { u: 'dips', saetze: 3 }, { u: 'facepull', saetze: 2 }] };
    S.db.koerper['kg-2026-12-19'] = { id: 'kg-2026-12-19', t: n, datum: n - 864e5, kg: 83 };
    S.db.koerper['bild-1'] = { id: 'bild-1', t: n, datum: n - 864e5, bild: true };
    S.db.koerper['lauf-1'] = { id: 'lauf-1', t: n, datum: n - 864e5, lauf: { art: 'Dauerlauf', km: 5, sek: 1700 } };
    S.db.einst.laufen = true; S.db.einst.gesundOk = 1; // ab 3.256: Gewicht darf online gesichert werden
    const r = indexedDB.open('kb-fotos'); r.onupgradeneeded = () => r.result.createObjectStore('fotos');
    r.onsuccess = () => { const tx = r.result.transaction('fotos', 'readwrite'), st = tx.objectStore('fotos'); st.put(bild, 'm1'); st.put(bild, 'koerperbild-bild-1'); tx.oncomplete = () => { K.sichern('essen'); ok(); }; }; }), BILD);
  ok(await p.evaluate(() => window.sync()) === 'ok' && oben(ESSEN, 'essen', 'm1') === 'da' && !!cloud[FOTO], 'Ausgangsstand samt Foto ist online');

  // Mahlzeit: ohne Rückfrage, Rückgängig vor dem Hochladen
  await zeige(p, 'essen'); await p.click(k('essen-bearbeiten-m1')); await p.click(k('essen-loeschen-m1'));
  ok(!(await da(p, 'essen', 'm1')), 'Mahlzeit ist mit einem Tipp gelöscht'); await zurueck(p);
  ok(await da(p, 'essen', 'm1') && await warte(() => idb(p, 'm1')), 'Mahlzeit und Foto sind sofort zurück');
  await p.waitForTimeout(2200); ok(oben(ESSEN, 'essen', 'm1') === 'da' && !!cloud[FOTO], 'Online blieb alles da');

  // Rückgängig nach dem Hochladen, zweites Gerät hat das Löschen schon gesehen
  await zeige(p, 'essen'); await p.click(k('essen-bearbeiten-m1')); await p.click(k('essen-loeschen-m1'));
  await warte(() => oben(ESSEN, 'essen', 'm1') === 'weg');
  ok(oben(ESSEN, 'essen', 'm1') === 'weg' && !!cloud[FOTO], 'Löschen ist online, das Foto wartet, solange „Rückgängig“ da ist');
  await q.evaluate(() => window.sync()); ok(!(await da(q, 'essen', 'm1')), 'Zweites Gerät: gelöscht');
  await zurueck(p); await warte(() => oben(ESSEN, 'essen', 'm1') === 'da');
  await q.evaluate(() => window.sync());
  ok(oben(ESSEN, 'essen', 'm1') === 'da' && !!cloud[FOTO] && await da(q, 'essen', 'm1'), 'Nach dem Hochladen zurückgeholt: online und am zweiten Gerät wieder da');

  // Foto nur online (zweites Gerät ohne lokale Kopie): bleibt beim Zurückholen erhalten
  await zeige(q, 'essen'); await q.click(k('essen-bearbeiten-m1')); await q.click(k('essen-loeschen-m1')); await q.waitForTimeout(2200); await zurueck(q); await q.waitForTimeout(2200);
  ok(!!cloud[FOTO] && oben(ESSEN, 'essen', 'm1') === 'da', 'Foto, das nur online lag, geht nicht verloren');

  // Ohne Rückgängig: nach der Meldung wird auch das Online-Foto gelöscht
  await zeige(p, 'essen'); await p.click(k('essen-bearbeiten-m1')); await p.click(k('essen-loeschen-m1'));
  ok(await warte(() => !cloud[FOTO], 10000) && oben(ESSEN, 'essen', 'm1') === 'weg' && !(await p.$(k('rueckgaengig'))), 'Meldung weg: Foto ist auch online gelöscht');

  // Ohne Netz: löschen, zurück, später abgleichen
  const netz = (an) => p.context().setOffline(!an);
  await netz(false); await zeige(p, 'fortschritt', { teil: 'koerper' }); await p.click(k('gewicht-eintraege')); await p.click(k('eintrag-weg-kg-2026-12-19'));
  ok(!(await da(p, 'koerper', 'kg-2026-12-19')), 'Ohne Netz: Körperwert mit einem Tipp gelöscht'); await zurueck(p);
  await netz(true); await p.evaluate(() => window.sync());
  ok(await da(p, 'koerper', 'kg-2026-12-19') && oben(STAMM, 'koerper', 'kg-2026-12-19') === 'da', 'Ohne Netz zurückgeholt, online unverändert da');

  // Fortschrittsfoto: Rückfrage bleibt, danach trotzdem zurückholbar
  await zeige(p, 'fortschritt', { teil: 'koerper' }); await p.click(k('bild-weg-bild-1')); await p.click(k('bild-weg-bild-1'));
  ok(!(await da(p, 'koerper', 'bild-1')) && !(await idb(p, 'koerperbild-bild-1')), 'Fortschrittsfoto gelöscht');
  await zurueck(p); ok(await da(p, 'koerper', 'bild-1') && await warte(() => idb(p, 'koerperbild-bild-1')) && !!(await p.waitForSelector(k('bild-erstes foto') + ' img')), 'Fortschrittsfoto samt Bild zurück');

  // Lauf
  await zeige(p, 'laufen'); await p.click(k('lauf-zeile-lauf-1')).catch(() => p.evaluate(() => { window.__kb.S.laufOffen = 'lauf-1'; window.__kb.render(); }));
  await p.click(k('lauf-weg')); ok(!(await da(p, 'koerper', 'lauf-1')), 'Lauf mit einem Tipp gelöscht'); await zurueck(p);
  ok(await da(p, 'koerper', 'lauf-1') && !!(await p.$(k('lauf-weg'))), 'Lauf zurück und wieder aufgeklappt');

  // Vorlage: Übung entfernen (mit Supersatz und Reihenfolge), ganze Vorlage
  const vorlage = () => p.evaluate(() => JSON.stringify(window.__kb.S.db.vorlagen.v1.uebungen));
  const vorher = await vorlage(); await zeige(p, 'vorlage', { id: 'v1' }); await p.click(k('v-weg-1')); ok(await vorlage() !== vorher, 'Übung aus der Vorlage entfernt'); await zurueck(p);
  ok(await vorlage() === vorher, 'Übung zurück an ihrer Stelle, Supersatz wieder da');
  await p.click(k('v-loeschen')); await p.click(k('v-loeschen')); ok(!(await da(p, 'vorlagen', 'v1')), 'Vorlage gelöscht (mit Rückfrage)');
  await p.waitForTimeout(2000); await q.evaluate(() => window.sync()); await zurueck(p); await p.waitForTimeout(2200); await q.evaluate(() => window.sync());
  ok(await da(p, 'vorlagen', 'v1') && await da(q, 'vorlagen', 'v1') && await vorlage() === vorher && !!(await p.$(k('v-loeschen'))), 'Vorlage zurück, auch am zweiten Gerät');

  // Eigene Übung
  await zeige(p, 'uebung', { id: 'eigen1' }); await p.click(k('ue-loeschen')); await p.click(k('ue-loeschen')); ok(!(await da(p, 'uebungen', 'eigen1')), 'Eigene Übung gelöscht'); await zurueck(p);
  ok(await da(p, 'uebungen', 'eigen1') && !!(await p.$(k('ue-loeschen'))), 'Eigene Übung zurück');

  // Plan beenden: beim selben Plan gewinnt im Abgleich das Beenden, darum mit zweitem Gerät nach dem Hochladen prüfen
  await p.evaluate(() => { const S = window.__kb.S, n = Date.now(); S.db.vorlagen.t1 = { id: 't1', plan: 'plan-abc', t: n, name: 'Tag A', uebungen: [{ u: 'dips' }] }; S.db.vorlagen.t2 = { id: 't2', plan: 'plan-abc', t: n, name: 'Tag B', uebungen: [{ u: 'dips' }] };
    S.db.plan = { id: 'plan-abc', name: 'Mein Testplan', t: n, seit: n, tage: ['t1', 't2'], naechster: 1 }; window.__kb.sichern(); });
  await p.evaluate(() => window.sync()); await q.evaluate(() => window.sync());
  await zeige(p, 'mehr', { teil: 'plan' }); await p.click(k('plan-beenden')); await p.click(k('plan-beenden'));
  await p.waitForTimeout(2200); await q.evaluate(() => window.sync());
  const plan = (s) => s.evaluate(() => { const P = window.__kb.S.db.plan; return P && !P.weg ? P.name + ' ' + P.naechster + ' ' + P.tage.filter((id) => window.__kb.S.db.vorlagen[id].plan === P.id).length : 'keiner'; });
  ok(await plan(p) === 'keiner' && await plan(q) === 'keiner', 'Plan ist auf beiden Geräten beendet');
  await zurueck(p); await p.waitForTimeout(2200); await q.evaluate(() => window.sync()); await p.evaluate(() => window.sync());
  ok(await plan(p) === 'Mein Testplan 1 2' && await plan(q) === 'Mein Testplan 1 2', 'Plan mit Tagen und nächstem Tag auf beiden zurück: ' + await plan(q));

  // Neuladen: Zurückgeholtes bleibt, die Meldung ist weg
  await zeige(p, 'training'); await p.reload(); await p.verbinden();
  ok(await da(p, 'koerper', 'kg-2026-12-19') && await da(p, 'uebungen', 'eigen1') && await da(p, 'vorlagen', 'v1') && !(await p.$(k('rueckgaengig'))), 'Nach dem Neuladen alles noch da');
  // Gelöscht und gleich neu geladen: bleibt gelöscht, das Online-Foto geht beim nächsten Abgleich weg
  await p.evaluate(() => { const S = window.__kb.S, n = Date.now(); S.db.essen.m1 = { id: 'm1', t: n + 1, zeit: n - 36e5, art: 'abend', foto: true }; window.__kb.sichern('essen'); });
  cloud[FOTO] = { bild: BILD, t: 1 }; await p.evaluate(() => window.sync()); await zeige(p, 'essen'); await p.click(k('essen-bearbeiten-m1')); await p.click(k('essen-loeschen-m1')); await p.reload(); await p.verbinden(); await p.evaluate(() => window.sync());
  ok(!(await da(p, 'essen', 'm1')) && await warte(() => !cloud[FOTO]), 'Löschen und sofort neu laden: gelöscht samt Online-Foto');

  // Training verwerfen
  await p.evaluate(() => { const K = window.__kb; K.starteTraining(K.S.db.vorlagen.v1); }); await zeige(p, 'training');
  await p.click(k('verwerfen')); await p.click(k('verwerfen-ja')); ok(!(await p.evaluate(() => !!window.__kb.S.aktiv)), 'Training verworfen'); await zurueck(p);
  ok(await p.evaluate(() => !!window.__kb.S.aktiv && window.__kb.S.aktiv.uebungen.length === 3), 'Verworfenes Training läuft wieder');

  // Am PC: Strg+Z, Meldung bleibt, solange „Rückgängig“ den Fokus hat, und spätere Meldungen bekommen den Knopf nicht
  const pc = await geraet(1280);
  await pc.evaluate(() => { const S = window.__kb.S; S.db.koerper['kg-2026-12-19'] = { id: 'kg-2026-12-19', t: 1, datum: Date.now() - 864e5, kg: 83 }; });
  await zeige(pc, 'fortschritt', { teil: 'koerper' }); await pc.click(k('gewicht-eintraege')); await pc.click(k('eintrag-weg-kg-2026-12-19')); await pc.keyboard.press('Control+z');
  ok(await da(pc, 'koerper', 'kg-2026-12-19'), 'Strg+Z holt zurück');
  await pc.click(k('eintrag-weg-kg-2026-12-19')); await pc.keyboard.press('Tab');
  await pc.focus(k('rueckgaengig')); await pc.waitForTimeout(7000);
  ok(!!(await pc.$(k('rueckgaengig'))), 'Mit Tastatur-Fokus bleibt die Meldung stehen');
  await pc.keyboard.press('Enter'); await pc.waitForTimeout(150); ok(await da(pc, 'koerper', 'kg-2026-12-19'), 'Enter auf „Rückgängig“ holt zurück');
  await pc.click(k('eintrag-weg-kg-2026-12-19')); await pc.evaluate(() => { window.__kb.S.hinweis = 'Gespeichert.'; window.__kb.render(); });
  ok(!(await pc.$(k('rueckgaengig'))), 'Andere Meldung ohne „Rückgängig“');

  ok(!fehler.length, 'Keine Fehler in der Seite ' + fehler.slice(0, 3).join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Rückgängig: alles ok'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
