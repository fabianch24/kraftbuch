// „Mein Plan“ im unruhigen Alltag (ab 3.197, beim Durchspielen gefunden): Wer Tage tauscht, bekommt den ausgelassenen nachgeholt; ein gelöschter Plantag
// lässt die Karte „Als Nächstes“ nicht verschwinden; ein gelöschtes Training macht seinen Tag wieder fällig; nach langer Pause steht warum. Nur erfundene Daten.
// Aufruf: node tests/plan_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch(), fehler = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__kb_test = true; }); await ctx.clock.install({ time: new Date('2026-09-07T18:00:00+02:00') });
  const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
  const zeige = (a, o) => p.evaluate(([a, o]) => window.__kb.zeige(a, o), [a, o || {}]), karte = () => p.innerText(k('naechstes'));
  const dran = () => p.evaluate(() => window.__kb.S.db.plan.naechster);
  const trainiere = async (wann, tag) => { await ctx.clock.setSystemTime(new Date(wann));
    return p.evaluate((i) => { const K = window.__kb, P = K.S.db.plan; K.starteTraining(K.S.db.vorlagen[P.tage[i ?? P.naechster]]);
      for (const x of K.S.aktiv.uebungen) for (const s of x.saetze) Object.assign(s, { kg: 40, wdh: 10, ok: true });
      const id = K.S.aktiv.id; K.trainingBeenden(true); K.S.dialog = null; K.zeige('training'); return id; }, tag); };

  await zeige('plan'); await p.click(k('plan-uebernehmen'));
  ok(/Tag 1 von 3/.test(await karte()), 'Karte sagt, welcher Tag dran ist');
  // ab 3.221: einmal nach den Trainingszeiten fragen; Speichern merkt es sich
  await p.click(k('hinweis-zeile')); await p.click(k('kalender-karte-auf')); await p.click(k('kal-tag-5')); await p.click(k('kal-tag-5'));
  ok(await p.locator(k('kalender-export')).count() === 1 && await p.locator('.kal-tag[aria-pressed="true"]').count() === 3, 'Kalenderfrage klappt auf, drei Tage wie der Plan');
  const [datei] = await Promise.all([p.waitForEvent('download'), p.click(k('kal-speichern'))]);
  ok(/Training: /.test(fs.readFileSync(await datei.path(), 'utf8')) && await p.locator(k('kalender-export') + ', ' + k('kalender-karte')).count() === 0, 'Nach dem Speichern fragt die App nicht mehr');
  await p.evaluate(() => { delete window.__kb.S.db.einst.kalenderGesehen; delete window.__kb.S.db.einst.kalender; }); await p.evaluate(() => { window.__kb.S.dialog = null; }); await zeige('training');
  await p.click(k('hinweis-zeile')); await p.click(k('kalender-karte-zu')); ok(await p.locator(k('kalender-karte')).count() === 0, '„Nicht jetzt“ blendet die Frage aus');
  await trainiere('2026-09-07T18:00:00+02:00');
  ok(await dran() === 1 && /heute schon trainiert/i.test(await karte()), 'Nach Tag 1 ist Tag 2 dran, „heute schon trainiert“');
  await trainiere('2026-09-09T18:00:00+02:00', 2);
  ok(await dran() === 1, 'Tag 3 vorgezogen: Tag 2 bleibt dran');
  await trainiere('2026-09-11T18:00:00+02:00');
  ok(await dran() === 0 && /Tag 1 von 3 · etwa/.test(await karte()), 'Danach wieder Tag 1');
  const id = await trainiere('2026-09-14T18:00:00+02:00');
  await zeige('tr', { id }); await p.click(k('tr-loeschen')); await p.click(k('loeschen-ja'));
  ok(await dran() === 0, 'Gelöschtes Training: sein Tag ist wieder dran');
  await ctx.clock.setSystemTime(new Date('2026-10-20T18:00:00+02:00')); await zeige('training');
  ok(/Pause seit 5 Wochen/.test(await karte()) && !/heute schon/.test(await karte()), 'Nach langer Pause steht, warum es leichter wird');
  // ab 3.258: erstes Training nach der Pause mit 2 Sätzen, „Alle Sätze“ nur für heute
  const saetze = () => p.evaluate(() => window.__kb.S.aktiv.uebungen.map((x) => x.saetze.filter((s) => s.art !== 'w').length));
  await p.click(k('naechstes-start'));
  ok((await saetze()).every((n) => n <= 2) && await p.locator(k('sanft-band')).count() === 1, 'Nach der Pause beginnt der Plantag mit 2 Sätzen je Übung');
  await p.click(k('sanft-band-aus'));
  ok(await p.evaluate(() => { const K = window.__kb, v = K.S.db.vorlagen[K.S.aktiv.vorlage]; return K.S.aktiv.uebungen.every((x) => x.saetze.filter((s) => s.art !== 'w').length === (v.uebungen[x.vi].saetze || 3)) && !!K.S.db.plan.tage.length; }) && await p.locator(k('sanft-band')).count() === 0, '„Alle Sätze“ holt sie für heute zurück');
  await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.zeige('training'); });
  await zeige('meinplan'); await p.click(k('mp-bearbeiten-0')); await p.click(k('v-loeschen')); await p.click(k('v-loeschen')); await zeige('training');
  ok(/Tag 1 von 2/.test(await karte()), 'Gelöschter Plantag: der nächste rückt nach');
  await p.evaluate(() => { window.__kb.S.db.einst.sprache = 'en'; }); await zeige('meinplan');
  ok(/Day 1: /.test(await p.innerText('body')) && !/Tag \d/.test(await p.innerText('body')), 'Englisch: „Day“ statt „Tag“');
  // ab 3.213 (Regel 3): Pull-Tage mit Zug von oben und Rudern, Kreuzheben nur einmal, Waden und Bauch zum Schluss; alte Rechnung bleibt
  const fund = await p.evaluate(() => { const K = window.__kb, f = [], zug = ['latziehen', 'klimmzuege'], rudern = ['kabelrudern', 'lh-rudern', 'kh-rudern', 'tbar', 'chest-supported-db-row'];
    for (const geraete of ['studio', 'kurzhantel']) for (const neu of [false, true]) for (const tage of [2, 3, 4, 5, 6]) for (const dauer of [45, 60, 75, 90]) {
      const pl = K.planErstellen({ ...K.PLAN_STANDARD, tage, dauer, geraete, neu }), wo = geraete + (neu ? ' neu ' : ' ') + tage + 'x' + dauer + ' ';
      if (pl.tage.flatMap((t) => t.uebungen).filter((x) => x.u === 'kreuzheben').length > 1) f.push(wo + 'Kreuzheben zweimal');
      for (const t of pl.tage) {
        const ids = t.uebungen.map((x) => x.u), ende = ids.map((u) => /waden|crunch|beinheben|leg-raise/.test(u));
        if (ende.indexOf(true) >= 0 && ende.slice(ende.indexOf(true)).includes(false)) f.push(wo + t.name + ' Waden/Bauch nicht am Ende: ' + ids);
        if (/^Pull/.test(t.name) && !(geraete === 'studio' ? ids.some((u) => zug.includes(u)) && ids.some((u) => rudern.includes(u)) : ids.filter((u) => rudern.includes(u)).length === 2)) f.push(wo + t.name + ' dünn: ' + ids);
      }
    } return f.slice(0, 5); });
  ok(!fund.length, 'Alle Kombinationen: Pull-Tage vollständig, Kreuzheben höchstens einmal, Waden und Bauch zum Schluss ' + fund.join(' | '));
  ok(await p.evaluate(() => { const K = window.__kb, pl = K.planErstellen({ ...K.PLAN_STANDARD, tage: 6, dauer: 60, regel: 2 }); return pl.tage[4].uebungen.map((x) => x.u).join() === 'lh-rudern,kh-curls,beinheben'; }), 'Alte Rechnung (Regel 2) unverändert, damit nichts fälschlich als eigene Änderung gilt');
  // ab 3.201: „Nur Kurzhanteln“ unter „Anpassen“
  await p.evaluate(() => { window.__kb.S.db.einst.sprache = 'de'; window.__kb.S.planWahl = null; window.__kb.S.planEntwurf = null; }); await zeige('plan');
  if (!(await p.$(k('pw-geraete-kurzhantel')))) await p.click(k('plan-anpassen'));
  await p.click(k('pw-geraete-kurzhantel'));
  const stange = () => p.evaluate(() => window.__kb.S.planEntwurf.plan.tage.flatMap((t) => t.uebungen.map((x) => x.u)).filter((u) => !window.__kb.passtDaheim(u)));
  for (const tage of [2, 4, 6]) { await p.click(k('pw-tage-' + tage)); ok(!(await stange()).length, 'Nur Kurzhanteln, ' + tage + ' Tage: keine Stange, kein Kabel, keine Maschine ' + (await stange()).join()); }
  await p.click(k('plan-uebernehmen'));
  ok(await p.evaluate(() => window.__kb.S.db.plan.optionen.geraete) === 'kurzhantel', 'Die Wahl bleibt am Plan');
  ok(await p.evaluate(() => { const K = window.__kb; return ['bankdruecken', 'latziehen', 'kniebeugen', 'kabelcurls', 'butterfly'].every((u) => { const l = K.ersatzListe(u, [u], 5, true); return l.every((e) => K.passtDaheim(e.u.id)); }) && K.ersatzListe('butterfly', ['butterfly'], 5, true).length > 0; }), '„Übung tauschen“ schlägt nur Passendes vor, auch Kurzhantel-Varianten');
  // ab 3.203: eigene Änderungen bleiben beim neuen Plan, der Rest wird gezeigt, der alte Plan lässt sich zurückholen
  const lage = () => p.evaluate(() => { const K = window.__kb, P = K.S.db.plan; return P.tage.map((id) => K.S.db.vorlagen[id]).map((v) => ({ id: v.id, name: v.name, notiz: v.notiz || '', ue: v.uebungen })); });
  const frisch = () => p.evaluate(() => { const K = window.__kb; K.S.db.plan = null; K.S.db.vorlagen = {}; K.S.db.trainings = {}; Object.assign(K.S, { planWahl: null, planEntwurf: null, planTausch: null }); K.zeige('plan'); });
  await frisch(); await p.click(k('plan-uebernehmen'));
  await zeige('plan'); ok(!(await p.$(k('plan-fehlt'))) && !(await p.$(k('plan-eigenes-hinweis'))), 'Ohne eigene Änderungen keine Hinweise');
  await p.click(k('plan-uebernehmen'));
  ok(!(await p.evaluate(() => window.__kb.S.db.plan.vorher)), 'Ohne Änderungen auch nichts zum Zurückholen');
  const alt = await p.evaluate(() => { const K = window.__kb, P = K.S.db.plan, v = K.S.db.vorlagen[P.tage[0]], w = K.S.db.vorlagen[P.tage[2]];
    const erste = v.uebungen[0].u, weg = v.uebungen.pop().u; v.uebungen[0].saetze = 5; v.uebungen[0].pause = 200; v.uebungen.push({ u: 'wrist-curl', saetze: 2, ziel: 10, bis: 15, pause: null });
    v.notiz = 'erst Schultern'; v.name = 'Montag'; v.t = K.jetzt ? K.jetzt() : Date.now(); w.uebungen.push({ u: 'zottman-curl', saetze: 3, ziel: 10, bis: 15, pause: null }); w.t = v.t; P.t = v.t;
    return { erste, weg, id: v.id }; });
  await zeige('plan');
  ok(await p.$(k('plan-eigenes-hinweis')) && !(await p.$(k('plan-fehlt'))), 'Gleiche Tage: alles kommt von selbst mit');
  await p.click(k('plan-uebernehmen'));
  let n = (await lage())[0];
  ok(n.name === 'Montag' && n.notiz === 'erst Schultern' && n.ue.find((x) => x.u === alt.erste).saetze === 5 && n.ue.find((x) => x.u === alt.erste).pause === 200 && n.ue.some((x) => x.u === 'wrist-curl') && !n.ue.some((x) => x.u === alt.weg), 'Name, Notiz, Sätze, Pause, hinzugefügte und entfernte Übung bleiben ' + JSON.stringify(n));
  await zeige('plan'); n = await p.evaluate(() => window.__kb.S.planEntwurf.plan.tage[0].uebungen.map((x) => x.u));
  ok(n.includes('wrist-curl') && !n.includes(alt.weg), 'Auch beim zweiten Mal noch dabei');
  await p.click(k('pw-tage-4'));
  const fehlt = await p.innerText(k('plan-fehlt'));
  ok(/Montag: /.test(fehlt) && /dazu/.test(fehlt) && /5 Sätze/.test(fehlt) && /zurückholen/.test(fehlt), 'Andere Tageszahl: was wegfällt, steht da: ' + fehlt.replace(/\n/g, ' | '));
  ok(await p.evaluate((u) => window.__kb.S.planEntwurf.plan.tage.every((t) => t.uebungen.every((x) => x.u !== u || x.pause === 200)), alt.erste), 'Eigene Pause wandert mit der Übung');
  await p.click(k('plan-uebernehmen'));
  await zeige('meinplan'); await p.click(k('mp-alt')); await p.click(k('mp-alt'));
  n = (await lage())[0];
  ok(n.id === alt.id && n.name === 'Montag' && n.ue.some((x) => x.u === 'wrist-curl') && (await lage()).length === 3, 'Alter Plan ist zurück, mit denselben Tagen');
  ok(await p.evaluate(() => window.__kb.S.db.plan.vorher.tage.length) === 4, 'Und wieder zurück geht auch');
  await zeige('plan'); await p.click(k('pw-tage-3')); if (!(await p.$(k('pw-geraete-kurzhantel')))) await p.click(k('plan-anpassen'));
  await p.click(k('pw-geraete-kurzhantel'));
  ok(!(await stange()).length, 'Nur Kurzhanteln: auch mit eigenen Änderungen keine Stange ' + (await stange()).join());
  await p.evaluate(() => { window.__kb.S.db.einst.sprache = 'en'; }); await p.click(k('pw-tage-4'));
  const en = await p.innerText(k('plan-fehlt'));
  ok(/Not in the new plan/.test(en) && !/dazu|Sätze|zurückholen|entfernt/.test(en), 'Englisch: ' + en.replace(/\n/g, ' | '));
  await p.evaluate(() => { window.__kb.S.db.einst.sprache = 'de'; });
  // ab 3.219: eine eigene Übung ohne „bis“ (ältere Vorlagen) stand als „8–undefined“ im neuen Plan
  await p.evaluate(() => { const K = window.__kb; K.S.db.vorlagen[K.S.db.plan.tage[0]].uebungen.push({ u: 'plank', saetze: 3, ziel: 8, pause: 90 }); Object.assign(K.S, { planWahl: null, planEntwurf: null, planTausch: null }); });
  await zeige('plan'); const ohneBis = await p.innerText('body');
  ok(/3 × 8(?!–)/.test(ohneBis) && !/undefined|null/.test(ohneBis), 'Übung ohne „bis“: nur die Zahl');
  ok(!fehler.length, 'keine Seitenfehler ' + fehler.join(' | '));
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' FEHLER' : 'alles ok'); process.exit(schlecht ? 1 : 0);
})();
