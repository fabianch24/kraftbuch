// Eigene Übung mit einer vorhandenen zusammenlegen (ab 3.186): Verlauf, Vorlagen, Notiz und Einstellungen ziehen um, kein Satz geht verloren, auch nicht
// mit einem zweiten Gerät auf altem Stand, einer alten Sicherung oder einem neuen Import; Trennen stellt alles wieder her. Nur erfundene Daten.
// Aufruf: node tests/zusammenlegen_test.js [Bilderordner] (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website'), BILDER = process.argv[2];
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
const TAG = 864e5, JETZT = Date.now(), A = 'eigen-test1', B = 'butterfly';
const satz = (kg, wdh, art = 'n') => ({ kg, wdh, art, ok: true }), tr = (id, tage, u, saetze, mehr) => ({ id, name: 'Training ' + id, start: JETZT - tage * TAG, ende: JETZT - tage * TAG + 36e5, t: JETZT - tage * TAG, uebungen: [{ u, saetze, ...mehr }] });
const DB = () => ({ v: 1, uebungen: { [A]: { id: A, name: 'Butterfly Gerät blau', gruppe: 'Brust', geraet: 'ma', eigen: true, t: 5 }, 'eigen-test2': { id: 'eigen-test2', name: 'Fliegende Maschine', gruppe: 'Brust', geraet: 'ma', eigen: true, t: 5 } },
  trainings: { a1: tr('a1', 60, A, [satz(40, 10), satz(40, 9)], { ort: 'Altes Gym' }), a2: tr('a2', 40, A, [satz(45, 10), satz(45, 8), satz(45, 8)]), b1: tr('b1', 20, B, [satz(50, 10)]), c1: tr('c1', 10, 'eigen-test2', [satz(30, 12)]),
    ab: { ...tr('ab', 5, A, [satz(47.5, 8)]), uebungen: [{ u: A, saetze: [satz(47.5, 8)] }, { u: B, saetze: [satz(52.5, 6)] }] } },
  vorlagen: { v1: { id: 'v1', name: 'Brusttag', t: 7, uebungen: [{ u: A, saetze: 3, ziel: 8, bis: 12 }, { u: 'bankdruecken', saetze: 3, ziel: 6, bis: 10 }] } }, koerper: {}, essen: {},
  notizen: { [A]: { id: A, t: 9, text: 'Sitz auf 4' }, [B]: { id: B, t: 9, text: 'Griffe vorn' } }, plan: null, einst: { fav: { [A]: true }, ziele: { [A]: 80 }, schrittJe: { [A]: 7 }, ort: {}, t: 3 } });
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
  const saetze = (p, u) => p.evaluate((id) => Object.values(window.__kb.S.db.trainings).filter((t) => !t.weg).flatMap((t) => t.uebungen.filter((x) => x.u === id).flatMap((x) => x.saetze.map((s) => t.id + ':' + s.kg + 'x' + s.wdh))).sort().join(' '), u);
  const alle = 'a1:40x10 a1:40x9 a2:45x10 a2:45x8 a2:45x8 ab:47.5x8 ab:52.5x6 b1:50x10';
  const ohneVon = (p) => p.evaluate(() => { const s = JSON.parse(JSON.stringify(window.__kb.S.db)); return JSON.stringify([s.trainings, s.vorlagen]); });

  // 1. Zusammenlegen über die Oberfläche
  const p = await geraet(DB()), vorher = await ohneVon(p);
  await p.evaluate((id) => window.__kb.zeige('uebung', { id }), A); await p.click(k('ue-zusammen'));
  ok(await p.locator(k('zus-v-' + B)).count() === 1, 'Vorschlag zum Namen steht oben');
  if (BILDER) await p.screenshot({ path: path.join(BILDER, 'wahl.png') });
  await p.fill(k('zus-suche'), 'bankdrücken'); ok(await p.locator(k('zus-bankdruecken')).count() === 1 && !(await p.locator('[data-k^="zus-v-"]').count()), 'Suche filtert die Liste'); await p.fill(k('zus-suche'), '');
  await p.click(k('zus-v-' + B));
  ok(/3 Trainings · 6 Sätze · 1 Vorlage/.test(await p.textContent(k('zus-von'))) && /2 Trainings · 2 Sätze · 0 Vorlagen/.test(await p.textContent(k('zus-nach'))), 'Rückfrage nennt, was umzieht');
  if (BILDER) await p.screenshot({ path: path.join(BILDER, 'frage.png') });
  ok(await saetze(p, A) !== '', 'Vor dem Bestätigen ist nichts passiert');
  await p.click(k('zus-ja'));
  ok(await saetze(p, B) === alle && await saetze(p, A) === '', 'Alle Sätze stehen bei der anderen Übung');
  ok(await p.evaluate(([a, b]) => { const K = window.__kb, d = K.S.db; return d.vorlagen.v1.uebungen[0].u === b && d.einst.fav[b] && d.einst.ziele[b] === 80 && d.einst.schrittJe[b] === 7 && K.rekorde(b, undefined, '').kg === 52.5 && K.verlaufUebung(b, '').length === 4 && !K.uebungenTreffer('Butterfly Gerät blau', null, true).some((u) => u.id === a); }, [A, B]), 'Vorlage, Favorit, Ziel, Gewichtsschritt, Bestwerte und Kurve ziehen mit (auch mit altem Gym), die eigene ist aus der Liste');
  ok(await p.evaluate((b) => window.__kb.notizTexte(b), B) === 'Griffe vorn\nSitz auf 4', 'Beide Notizen stehen zusammen');
  ok(await p.evaluate(() => { const d = window.__kb.S.db; return d.trainings.a1.t < Date.now() - 59 * 864e5 && d.vorlagen.v1.t === 7; }), 'Änderungszeit der Trainings bleibt gleich');
  await p.click(k('rueckgaengig'));
  ok(await ohneVon(p) === vorher && await p.evaluate(([a, b]) => { const E = window.__kb.S.db.einst; return !E.fav[b] && !E.ziele[b] && !E.schrittJe[b] && E.schrittJe[a] === 7 && E.fav[a] && window.__kb.notizTexte(b) === 'Griffe vorn' && window.__kb.S.para.id === a; }, [A, B]), 'Rückgängig stellt alles genau wieder her');

  // 2. Neu laden, später trennen; was seitdem dort eingetragen wurde, bleibt dort
  await p.evaluate(([a, b]) => window.__kb.uebungZusammenlegen(a, b), [A, B]); await p.reload(); await p.waitForFunction(() => window.__kb && window.__kb.uebung('chin-ups').name !== 'Unbekannte Übung');
  ok(await saetze(p, B) === alle, 'Nach dem Neuladen noch zusammengelegt');
  await p.evaluate(([b, t]) => { const S = window.__kb.S; S.db.trainings.neu = { id: 'neu', name: 'neu', start: t, ende: t, t, uebungen: [{ u: b, saetze: [{ kg: 55, wdh: 5, art: 'n', ok: true }] }] }; window.__kb.sichern(); window.__kb.zeige('uebung', { id: b }); }, [B, JETZT - 36e5]);
  await p.click(k('zusammengelegt-auf')); if (BILDER) { await p.locator(k('zusammengelegt')).scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(BILDER, 'trennen.png') }); }
  await p.click(k('trennen-' + A)); await p.click(k('trennen-' + A));
  ok(await saetze(p, A) === 'a1:40x10 a1:40x9 a2:45x10 a2:45x8 a2:45x8 ab:47.5x8' && await saetze(p, B) === 'ab:52.5x6 b1:50x10 neu:55x5', 'Trennen nach dem Neuladen: jeder Satz wieder an seinem Platz, Neues bleibt');

  // 3. Zwei Geräte: das zweite hat den alten Stand und vor dem Zusammenlegen offline etwas geändert und etwas Neues eingetragen
  const g1 = await geraet(DB()), g2 = await geraet(DB()); await g1.evaluate(() => window.sync()); await g2.evaluate(() => window.sync());
  await g2.evaluate(([a, t]) => { const d = window.__kb.S.db; d.trainings.a2.uebungen[0].saetze.push({ kg: 45, wdh: 7, art: 'n', ok: true }); d.trainings.a2.t = t - 5000; d.trainings.off = { id: 'off', name: 'offline', start: t - 7200e3, ende: t, t: t - 5000, uebungen: [{ u: a, saetze: [{ kg: 48, wdh: 9, art: 'n', ok: true }] }] }; const m = new Date(d.trainings.a2.start); window.__kb.S.offen.add('t-' + m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0')); /* wie sichern() mit Konto */ window.__kb.sichern(); }, [A, JETZT]);
  await g1.evaluate(([a, b]) => window.__kb.uebungZusammenlegen(a, b), [A, B]);
  ok(await g1.evaluate(() => window.sync()) === 'ok' && await g2.evaluate(() => window.sync()) === 'ok' && await g1.evaluate(() => window.sync()) === 'ok', 'Abgleich läuft auf beiden Geräten');
  const soll = [...alle.split(' '), 'a2:45x7', 'off:48x9'].sort().join(' ');
  ok(await saetze(g1, B) === soll && await saetze(g2, B) === soll, 'Kein Satz verloren: offline Geändertes und Neues ist auf beiden Geräten dabei');
  await g2.evaluate((a) => window.__kb.uebungTrennen(a), A); await g2.evaluate(() => window.sync()); await g1.evaluate(() => window.sync());
  ok(await saetze(g1, B) === 'ab:52.5x6 b1:50x10' && await saetze(g1, A) === await saetze(g2, A) && (await saetze(g1, A)).split(' ').length === 8, 'Trennen auf dem zweiten Gerät kommt auf dem ersten an');
  // Ein Gerät mit der Version davor kennt „zu“ nicht und schreibt weiter die alte Kennung in die Cloud
  await g1.evaluate(([a, b]) => window.__kb.uebungZusammenlegen(a, b), [A, B]); await g1.evaluate(() => window.sync());
  const m = Object.keys(cloud).find((x) => x.includes('gym-t-') && cloud[x].trainings.off); cloud[m].trainings.alt = { id: 'alt', name: 'alt', start: JETZT - 3600e3, ende: JETZT, t: JETZT, uebungen: [{ u: A, saetze: [satz(49, 9)] }] };
  await g1.evaluate(() => window.sync()); ok((await saetze(g1, B)).includes('alt:49x9'), 'Neues von einem Gerät mit alter App-Version zieht beim Abgleich mit um');
  // Beide Geräte legen gleichzeitig gegenseitig zusammen
  const h1 = await geraet(DB()), h2 = await geraet(DB()); for (const x of Object.keys(cloud)) delete cloud[x];
  await h1.evaluate(([a, b]) => window.__kb.uebungZusammenlegen(a, b), [A, 'eigen-test2']); await h2.evaluate(([a, b]) => window.__kb.uebungZusammenlegen(a, b), ['eigen-test2', A]);
  for (const g of [h1, h2, h1]) await g.evaluate(() => window.sync());
  ok((await saetze(h1, A)).split(' ').length === 7 && await saetze(h1, A) === await saetze(h2, A) && await saetze(h1, 'eigen-test2') === '', 'Gegenseitig zusammengelegt: beide Geräte zeigen dasselbe, nichts hängt');

  await h1.evaluate(() => window.__kb.zeige('uebung', { id: 'bankdruecken' })); await h1.click(k('fav-bankdruecken')); await h1.evaluate(() => window.sync()); await h2.evaluate(() => window.sync());
  ok(await h2.evaluate(() => !!window.__kb.S.db.einst.fav.bankdruecken), 'Favorit kommt auf dem zweiten Gerät an');

  // 4. Alte Sicherung laden, Kette, gelöschte Übung, Import
  const q = await geraet(DB()); await q.evaluate(([a, b]) => { window.__kb.uebungZusammenlegen(a, b); const d = window.__kb.S.db; delete d.trainings.a1; }, [A, B]);
  await q.evaluate((d) => window.__kb.sicherungLaden(new File([JSON.stringify(d)], 'alt.json')), DB()); await q.waitForFunction(() => window.__kb.S.hinweis === 'Sicherung geladen.');
  ok(await saetze(q, B) === alle, 'Alte Sicherung: fehlende Trainings kommen zurück und stehen bei der richtigen Übung');
  await q.evaluate(([a, b]) => { const K = window.__kb; K.uebungTrennen(a); K.uebungZusammenlegen(a, 'eigen-test2'); K.uebungZusammenlegen('eigen-test2', b); }, [A, B]);
  ok((await saetze(q, B)).split(' ').length === 9, 'Zwei Schritte hintereinander: alles bei der letzten Übung');
  await q.evaluate(() => window.__kb.uebungTrennen('eigen-test2'));
  ok((await saetze(q, 'eigen-test2')).split(' ').length === 7 && await saetze(q, B) === 'ab:52.5x6 b1:50x10', 'Der zweite Schritt lässt sich allein zurücknehmen');
  await q.evaluate(() => { const S = window.__kb.S; S.db.uebungen['eigen-test2'] = { id: 'eigen-test2', weg: true, t: Date.now() + 1 }; window.__kb.sichern(); });
  ok((await saetze(q, A)).split(' ').length === 6, 'Wird die andere eigene Übung gelöscht, bekommt die erste ihre Sätze zurück');
  await q.evaluate(([a, b]) => { const K = window.__kb; K.uebungTrennen(a); K.uebungZusammenlegen(a, b); K.S.db.trainings.a1.uebungen[0].u = 'bankdruecken'; K.uebungTrennen(a); }, [A, B]);
  ok(await saetze(q, 'bankdruecken') === 'a1:40x10 a1:40x9', 'Danach getauschte Übung bleibt beim Trennen, wie sie ist');
  await q.evaluate((b) => { const K = window.__kb; K.S.db.uebungen['eigen-imp-zorbo-flex'] = { id: 'eigen-imp-zorbo-flex', name: 'Zorbo Flex', gruppe: 'Ganzkörper', geraet: 'kg', eigen: true, bleibt: true, t: 1 }; K.uebungZusammenlegen('eigen-imp-zorbo-flex', b);
    K.importText('Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps\n2026-03-02 18:00:00,Push,1h,Zorbo Flex,1,33,11\n'); }, B);
  ok(/33x11/.test(await saetze(q, B)) && await q.evaluate(() => !window.__kb.S.impFrage), 'Neuer Import mit demselben Namen landet ohne neue Rückfrage bei der gewählten Übung');
  ok(await q.evaluate(([a, b]) => { const K = window.__kb; return !K.uebungZusammenlegen(b, a) && !K.uebungZusammenlegen(a, a) && !K.uebungZusammenlegen(a, 'gibtsnicht'); }, [A, B]), 'Unsinniges wird abgelehnt (feste Übung, sich selbst, unbekannt)');

  // 5. Aussehen: vier Größen, hell und dunkel, nichts ragt heraus
  for (const [name, w, hh, farbe] of [['klein', 360, 740, 'light'], ['handy', 390, 844, 'dark'], ['tablet', 820, 1180, 'light'], ['pc', 1280, 900, 'dark']]) {
    const d = DB(); d.uebungen[A].name = 'Butterfly Gerät blau hinten links mit sehr langem Namen'; d.vorlagen.v1.uebungen.push({ u: B, saetze: 2 }); const s = await geraet(d, { width: w, height: hh }, { colorScheme: farbe });
    await s.evaluate((id) => window.__kb.zeige('uebung', { id }), A); const eng = () => s.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.dialog *, main *')].every((e) => { const r = e.getBoundingClientRect(); return !r.width || e.closest('.chips, .segment') || (r.left >= -1 && r.right <= innerWidth + 1); }));
    await s.locator(k('ue-zusammen')).scrollIntoViewIfNeeded(); let gut = await eng(); await s.waitForTimeout(400); if (BILDER) await s.screenshot({ path: path.join(BILDER, name + '-seite.png') });
    await s.click(k('ue-zusammen')); gut = gut && await eng(); await s.waitForTimeout(500); if (BILDER) await s.screenshot({ path: path.join(BILDER, name + '-wahl.png') });
    await s.click(k('zus-v-' + B)); gut = gut && await eng(); await s.waitForTimeout(500); if (BILDER) await s.screenshot({ path: path.join(BILDER, name + '-frage.png') });
    ok(/stehen beide/.test(await s.textContent(k('zus-doppelt'))), name + ': Hinweis, wenn beide in einer Vorlage stehen'); await s.click(k('zus-ja')); await s.click(k('zusammengelegt-auf')); gut = gut && await eng(); await s.waitForTimeout(400);
    if (BILDER) await s.screenshot({ path: path.join(BILDER, name + '-danach.png') }); ok(gut, name + ': nichts ragt heraus'); await s.context().close(); }
  // 6. Englische Oberfläche: keine deutschen Reste in Wahl, Rückfrage und Trennen
  { const d = DB(); d.einst.sprache = 'en'; d.uebungen[A].name = 'Blue pec deck'; d.vorlagen.v1.name = 'Chest'; d.vorlagen.v1.uebungen.push({ u: 'plank', saetze: 2 }); const s = await geraet(d), t = [];
    await s.evaluate((id) => window.__kb.zeige('uebung', { id }), A); t.push(await s.textContent(k('ue-zusammen'))); await s.click(k('ue-zusammen')); t.push((await s.innerText('.dialog')).split('\n').slice(0, 8).join(' / '));
    await s.fill(k('zus-suche'), 'plank'); await s.click(k('zus-plank')); t.push((await s.innerText('.dialog')).replace(/\s*\n\s*/g, ' / ')); await s.click(k('zus-ja')); t.push(await s.innerText(k('hinweis')));
    await s.click(k('zusammengelegt-auf')); t.push(await s.innerText(k('zusammengelegt-auf')), await s.innerText(k('zusammengelegt'))); const alles = t.join(' // ').replace(/\s+/g, ' ');
    ok(!/[äöüß]|zusammen|Übung|trennen|Satz|Vorlage|Achtung|\b(und|die|der|das|mit)\b/i.test(alles), 'Englisch vollständig: ' + alles); await s.context().close(); }
  ok(!fehler.length, 'Keine Fehler in der Seite ' + fehler.slice(0, 3).join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Zusammenlegen: alles ok'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
