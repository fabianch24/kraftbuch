// Essen, Laufen und Körperwerte (ab 3.190, beim Durchspielen gefunden): Fotos bleiben beim Bearbeiten, unmögliche Zahlen werden gemeldet, Tippfehler
// lassen sich löschen, Tageswechsel, und zwei Geräte nehmen sich nichts aus der Wolke. Nur erfundene Daten.
// Aufruf: node tests/koerper_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/', b = await chromium.launch(), fehler = [];
  const cloud = {};
  // Nachgebaute Wolke: wie Firestore ersetzt setDoc ohne mergeFields das ganze Dokument, mit mergeFields nur die genannten Felder
  const schreiben = (pfad, v, felder) => { if (!felder) { cloud[pfad] = v; return; } const d = cloud[pfad] || (cloud[pfad] = {});
    for (const f of felder) { const [a, c] = f.split('.'); if (c === undefined) d[a] = v[a]; else (d[a] || (d[a] = {}))[c] = v[a][c]; } };
  const geraet = async (zeit) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.__kb_test = true; }); await ctx.addInitScript(require('./wolke.js'));
    await ctx.route(/\/firebase\//, (r) => r.abort()); // sonst überschreibt das echte SDK die nachgebaute Wolke
    if (zeit) await ctx.clock.install({ time: new Date(zeit) });
    await ctx.exposeFunction('cloudLesen', (p) => cloud[p] || null); await ctx.exposeFunction('cloudSchreiben', (p, v, f) => schreiben(p, JSON.parse(v), f));
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message)); await p.goto(URL_); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
    await p.evaluate(() => { const K = window.__kb; K.FB.db = {}; K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), getDoc: async (r) => { const d = await window.cloudLesen(r.pfad); return { exists: () => !!d, data: () => d }; }, setDoc: async (r, v, o) => { await window.cloudSchreiben(r.pfad, JSON.stringify(v), (o && o.mergeFields) || null); }, deleteDoc: async () => {}, collection: () => ({}), query: () => ({}), where: () => ({}), getDocs: async () => ({ docs: [], forEach() {} }), limit: () => ({}), orderBy: () => ({}) }; window.__wolke(K.FB.fs);
      window.sync = async () => { K.S.nutzer = { uid: 'test', displayName: 'Test' }; await K.abgleich(); const s = K.S.sync; K.S.nutzer = null; return s; }; });
    return p; };
  const p = await geraet('2026-12-20T23:50:00+01:00'), text = (s) => p.innerText(s);

  // ab 3.230: Häufiges mit einem Tipp, Portion, gestern nachtragen
  const w = await geraet('2026-12-20T12:30:00+01:00');
  await w.evaluate(() => { const K = window.__kb, t = Date.now(), m = { kcal: 500, eiweiss: 40, kohlenhydrate: 60, fett: 10, quelle: 'ki' };
    for (const i of [1, 2]) K.S.db.essen['n' + i] = { id: 'n' + i, t: i, zeit: t - i * 864e5, art: 'mittag', notiz: 'Reis mit Hähnchen', makros: m, foto: i === 1 };
    K.S.db.essen.einmal = { id: 'einmal', t: 3, zeit: t - 864e5, art: 'mittag', notiz: 'Döner' }; K.zeige('essen'); });
  const anzahl = () => w.evaluate(() => Object.values(window.__kb.S.db.essen).filter((e) => !e.weg).length);
  ok(await w.locator('.essen-nochmal').count() === 1, 'Nochmal essen zeigt nur, was öfter vorkam');
  await w.click(k('essen-nochmal-0'));
  ok(await w.evaluate(() => { const e = Object.values(window.__kb.S.db.essen).find((x) => x.zeit > Date.now() - 6e4); return !!e && e.notiz === 'Reis mit Hähnchen' && e.makros.kcal === 500 && !e.foto && e.art === 'mittag'; }), 'Ein Tipp trägt Text und Werte ein, ohne Foto');
  await w.click(k('rueckgaengig')); ok(await anzahl() === 3, 'Rückgängig nimmt die Mahlzeit wieder weg');
  await w.click(k('essen-nochmal-0'));
  const neu = await w.evaluate(() => Object.values(window.__kb.S.db.essen).find((x) => !x.weg && x.zeit > Date.now() - 6e4).id);
  await w.click(k('essen-bearbeiten-' + neu)); await w.click(k('essen-portion-0.5'));
  ok(await w.inputValue(k('essen-kcal')) === '250' && await w.inputValue(k('essen-eiweiss')) === '20', 'Halbe Portion halbiert die Werte, auch ohne Foto');
  await w.click(k('essen-portion-2')); ok(await w.inputValue(k('essen-kcal')) === '1000', 'Doppelte Portion rechnet vom Ausgangswert');
  await w.click(k('essen-tag-wahl-gestern')); await w.click(k('essen-speichern'));
  ok(await w.evaluate((id) => { const e = window.__kb.S.db.essen[id]; return e.makros.kcal === 1000 && e.makros.fett === 20 && new Date(e.zeit).getDate() === 19 && new Date(e.zeit).getHours() === 12; }, neu), 'Gestern nachgetragen, Portion gespeichert');

  // Essen: Foto, das auf diesem Gerät (noch) nicht da ist
  await p.evaluate(() => { const K = window.__kb; K.S.db.essen.x = { id: 'x', t: 1, zeit: Date.now() - 36e5, art: 'abend', notiz: 'Pizza', foto: true }; K.zeige('essen'); });
  await p.click(k('essen-bearbeiten-x')); await p.fill(k('essen-notiz'), 'Pizza Salami'); await p.click(k('essen-speichern'));
  ok(await p.evaluate(() => { const e = window.__kb.S.db.essen.x; return e.notiz === 'Pizza Salami' && e.foto === true; }), 'Bearbeiten ohne geladenes Foto behält das Foto');
  // ab 3.219: „Wirklich löschen?“ (ab 3.220 nur noch bei geposteten Mahlzeiten) gilt nur, solange man auf der Seite bleibt
  await p.evaluate(() => { window.__kb.S.db.essen.x.gepostet = 1; window.__kb.render(); });
  await p.click(k('essen-bearbeiten-x')); await p.click(k('essen-loeschen-x')); await p.click(k('essen-zu')); await p.evaluate(() => window.__kb.zeige('training')); await p.waitForTimeout(200); await p.evaluate(() => window.__kb.zeige('essen')); await p.waitForTimeout(100);
  await p.click(k('essen-bearbeiten-x')); ok((await text(k('essen-loeschen-x'))) === 'Löschen', 'Nach dem Verlassen fragt Löschen wieder neu');
  await p.click(k('essen-zu'));
  // ab 3.279: nach links wischen zeigt „Löschen“ (der Beitrag im Feed geht mit, darum zweimal)
  { await p.waitForTimeout(400); const b = await p.locator(k('essen-bearbeiten-x')).boundingBox(); await p.mouse.move(b.x + b.width - 30, b.y + b.height / 2); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(b.x + b.width - 30 - i * 14, b.y + b.height / 2); await p.mouse.up();
    ok(await p.locator('.wisch.offen').count() === 1 && await p.locator(k('essen-speichern')).count() === 0, 'Wischen nach links öffnet „Löschen“, nicht die Mahlzeit');
    await p.click(k('essen-wisch-loeschen-x')); ok((await text(k('essen-wisch-loeschen-x'))) === 'Wirklich?', 'Gepostete Mahlzeit: erst nachfragen'); }
  // unmögliche Zahl, Mahlzeit folgt der Zeit
  await p.click(k('essen-neu-ohne')); await p.fill(k('essen-zeit'), '2026-12-20T07:30'); await p.dispatchEvent(k('essen-zeit'), 'change');
  ok(await p.getAttribute(k('essen-art-fruehstueck'), 'aria-pressed') === 'true', 'Nachgetragen um 7:30 ist Frühstück');
  await p.fill(k('essen-eiweiss'), '500'); await p.click(k('essen-speichern'));
  ok(/Eiweiß.*400/.test(await text(k('essen-fehler'))), '500 g Eiweiß wird gemeldet, nicht still verworfen');
  await p.fill(k('essen-eiweiss'), '30'); await p.click(k('essen-speichern'));
  // Tageswechsel, während die App im Hintergrund liegt
  await p.evaluate(() => window.__kb.zeige('training'));
  const sicht = (s) => p.evaluate((s) => { Object.defineProperty(document, 'visibilityState', { value: s, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, s);
  await sicht('hidden'); await p.clock.fastForward('20:00'); await sicht('visible'); await p.waitForTimeout(100);
  ok(/Noch nichts|heute noch nichts/.test(await text(k('essen-heute'))), 'Nach Mitternacht ist „Essen heute“ leer');

  // Laufen: Unlesbares wird gemeldet, Runden zählen ohne Pausen, Tempo ohne Trabpausen
  await p.evaluate(() => { const K = window.__kb; K.S.db.einst.laufen = true; K.zeige('laufen'); });
  const laeufe = () => p.evaluate(() => Object.values(window.__kb.S.db.koerper).filter((e) => e.lauf && !e.weg).map((e) => e.lauf));
  await p.click(k('lauf-neu')); await p.fill(k('lauf-km'), '5000'); await p.fill(k('lauf-zeit'), '28 min'); await p.click(k('lauf-speichern'));
  ok((await laeufe()).length === 0 && await p.inputValue(k('lauf-km')) === '5000', 'Kilometer 5000 wird gemeldet, die Eingabe bleibt stehen');
  await p.fill(k('lauf-km'), '5'); await p.click(k('lauf-speichern'));
  ok((await laeufe())[0].sek === 1680, '„28 min“ wird als Zeit gelesen');
  await p.click(k('lauf-neu')); await p.click(k('lauf-art-Intervalle')); await p.click(k('lauf-gen-los'));
  ok(await text(k('lauf-typ-2')) === '2', 'Im Formular ist die zweite Laufrunde Nummer 2, nicht 3');
  await p.click(k('lauf-speichern'));
  ok(/18:00 · 4:23 \/km/.test(await text(k('lauf-liste'))), 'Intervalle: Gesamtzeit 18:00, Tempo aus den Laufrunden 4:23');

  // ab 3.234: kurzes Formular, Läufe in Woche und Kalender, Tempo-Vergleich
  await p.evaluate(() => window.__kb.zeige('laufen')); await p.click(k('lauf-neu'));
  ok(await p.locator(k('lauf-notiz')).count() === 0 && await p.locator(k('lauf-puls')).count() === 1, 'Kurzes Formular: Notiz erst nach dem Aufklappen');
  await p.click(k('lauf-alles')); ok(await p.locator(k('lauf-notiz')).count() === 1 && await p.locator(k('lauf-gef-4')).count() === 1, 'Aufgeklappt sind Gefühl und Notiz da');
  await p.click(k('lauf-abbrechen'));
  await p.evaluate(() => { const K = window.__kb, tag = (vor) => { const d = new Date(); d.setDate(d.getDate() - vor); d.setHours(12, 0, 0, 0); return d.getTime(); };
    for (const [vor, sek] of [[0, 1740], [3, 1740], [10, 1740], [35, 1800], [42, 1800]]) K.S.db.koerper['lauf-t' + vor] = { id: 'lauf-t' + vor, t: 1, datum: tag(vor), lauf: { art: 'Dauerlauf', km: 5, sek } }; K.render(); });
  ok(/letzte 4 Wochen: \d:\d\d \/km, \d+ s schneller/.test(await text(k('lauf-trend'))), 'Tempo-Vergleich sagt „schneller“: ' + await text(k('lauf-trend')));
  await p.evaluate(() => { const K = window.__kb, t = Date.now() - 36e5; K.S.db.trainings.lt = { id: 'lt', t: 1, start: t, ende: t + 18e5, name: 'Beine', uebungen: [{ u: 'kniebeugen', saetze: [{ kg: 60, wdh: 8, ok: true }] }] }; K.zeige('training'); });
  const punkte = await p.locator('.tag-punkt.lauf').count(); await p.click(k('wochenziel'));
  ok(punkte >= 1 && /Lauf|Läufe/.test(await text(k('woche-lauf'))), 'Wochenzeile zeigt die Läufe'); await p.click(k('wochenziel-zu'));
  await p.evaluate(() => window.__kb.zeige('verlauf', { teil: 'verlauf' }));
  ok(await p.locator('button.kal-tag.lauf').count() >= 1 && /mit Lauf/.test(await text(k('kal-lauf'))), 'Kalender zeigt Lauftage');
  await p.locator('button.kal-tag.lauf').first().click();
  ok(await p.locator(k('lauf-liste') + ' [aria-expanded="true"]').count() === 1, 'Tag nur mit Lauf antippen öffnet den Lauf');
  await p.evaluate(() => { const K = window.__kb; K.S.db.einst.laufen = false; K.zeige('verlauf', { teil: 'verlauf' }); });
  ok(await p.locator('.kal-tag.lauf').count() === 0 && await p.locator(k('kal-lauf')).count() === 0, 'Ohne Zusatz „Laufen“ bleibt der Kalender wie vorher');
  await p.evaluate(() => { const K = window.__kb; K.S.db.einst.laufen = true; for (const v of [0, 3, 10, 35, 42]) delete K.S.db.koerper['lauf-t' + v]; delete K.S.db.trainings.lt; });

  // Gewicht: Tippfehler von gestern löschen
  await p.evaluate(() => window.__kb.zeige('fortschritt', { teil: 'koerper' }));
  await p.fill(k('gewicht'), '28,4'); await p.click(k('gewicht-eintragen')); await p.clock.fastForward('24:00:00'); await p.fill(k('gewicht'), '82,4'); await p.click(k('gewicht-eintragen'));
  await p.click(k('gewicht-eintraege')); const weg = k('eintrag-weg-kg-2026-12-21'); await p.click(weg);
  ok(await p.evaluate(() => { const g = Object.values(window.__kb.S.db.koerper).filter((e) => e.kg && !e.weg); return g.length === 1 && g[0].kg === 82.4; }), 'Falsches Gewicht von gestern ist gelöscht');
  // Maße: falscher Wert wird gemeldet, die anderen bleiben im Feld
  await p.click(k('masse-auf')); await p.fill(k('masse-brust'), '104'); await p.fill(k('masse-taille'), '800'); await p.click(k('masse-speichern'));
  ok(await p.inputValue(k('masse-brust')) === '104' && !(await p.evaluate(() => Object.values(window.__kb.S.db.koerper).some((e) => e.masse))), 'Taille 800 cm wird gemeldet, Brust bleibt stehen');
  await p.fill(k('masse-taille'), '84'); await p.click(k('masse-speichern'));
  ok(await p.locator(k('masse-eintraege')).count() === 1, 'Messungen lassen sich ansehen');

  // Zwei Geräte: Gerät B kennt Gerät A nicht und lädt ohne Abgleich hoch (wie nach einer Eingabe kurz nach dem Start)
  await p.evaluate(() => { const E = window.__kb.S.db.einst; E.gesundOk = E.t = Date.now(); }); // ab 3.256: Zustimmung, ohne sie siehe gesund_test.js
  ok(await p.evaluate(() => window.sync()) === 'ok', 'Abgleich mit der nachgebauten Wolke');
  const q = await geraet('2026-12-21T10:00:00+01:00');
  await q.evaluate(() => { const K = window.__kb; K.S.db.einst.laufen = true; K.S.db.einst.gesundOk = 1; /* ab 3.256 */ K.S.nutzer = { uid: 'test', displayName: 'Test' };
    K.S.db.essen.neu = { id: 'neu', t: Date.now(), zeit: Date.now(), art: 'snack' }; K.S.db.koerper['kg-2026-12-19'] = { id: 'kg-2026-12-19', t: Date.now(), datum: Date.now() - 2 * 864e5, kg: 83 }; K.S.offen.add('essen'); K.sichern(); });
  await q.waitForTimeout(100); await q.clock.fastForward(2000); await q.waitForTimeout(300);
  const ess = Object.keys(cloud['nutzer/test/daten/gym-essen'].essen), koe = Object.keys(cloud['nutzer/test/daten/gym-stamm'].koerper);
  ok(ess.includes('neu') && ess.includes('x') && ess.length === 3, 'Essen beider Geräte steht in der Wolke: ' + ess.length);
  ok(koe.includes('kg-2026-12-19') && koe.includes('kg-2026-12-22') && koe.filter((x) => x.startsWith('lauf-')).length === 2, 'Gewicht und Läufe beider Geräte stehen in der Wolke');
  ok(!fehler.length, 'Keine Fehler in der Seite ' + fehler.slice(0, 3).join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Körper und Essen: alles ok'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
