// iPhone-Rundgang durch das Kraftbuch: echte Datenmenge (Strong-Export, 3 100 Sätze aus 1,5 Jahren, Daten auf heute verschoben),
// Plan mit drei Tagen, Körpergewicht, Essen. Jede Hauptseite wird geöffnet, geprüft und fotografiert.
//   python3 bauen.py && node tests/iphone/kraftbuch.js            (dunkel und hell, iPhone 15, Bilder in iphone-bilder/)
//   node tests/iphone/kraftbuch.js --dunkel --seite start,training --geraet alle --aus /tmp/bilder
// Danach: iphone-bilder/bericht.md lesen und die Bilder (*.png, *-markiert.png) ansehen.
const fs = require('fs'), path = require('path');
const { rundgang, server } = require('./iphone');
const WURZEL = path.join(__dirname, '..', '..', 'website'), PORT = 8795;
const k = (x) => `[data-k="${x}"]`;

// Strong-Export laden und so verschieben, dass das letzte Training gestern war (sonst sind Woche, Serie und Ring leer)
function testdaten() {
  const zeilen = fs.readFileSync(path.join(__dirname, 'testdaten', 'strong.csv'), 'utf8').trim().split('\n');
  const d = (z) => new Date(z.slice(0, 19).replace(' ', 'T')).getTime();
  const letzte = Math.max(...zeilen.slice(1).map(d)), gestern = new Date(); gestern.setDate(gestern.getDate() - 1); gestern.setHours(18, 0, 0, 0);
  const plus = gestern.getTime() - letzte;
  const iso = (t) => { const x = new Date(t), p = (n) => String(n).padStart(2, '0'); return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate()) + ' ' + p(x.getHours()) + ':' + p(x.getMinutes()) + ':' + p(x.getSeconds()); };
  return [zeilen[0], ...zeilen.slice(1).map((z) => iso(d(z) + plus) + z.slice(19))].join('\n');
}

async function vor(page) {
  await page.waitForSelector(k('start-leer'));
  await page.evaluate((csv) => {
    const kb = window.__kb, S = kb.S;
    const r = kb.importLesen(csv); for (const tr of r.trainings) S.db.trainings[tr.id] = tr;
    // Plan wie bei Fabian: Ganzkörper an drei Tagen
    const plan = kb.planErstellen({ ziel: 'beides', tage: 3, dauer: 60, erfahrung: 'fortgeschritten', geraete: 'studio' });
    const pid = 'plan-test', ids = plan.tage.map((t, i) => { const id = pid + '-' + (i + 1); S.db.vorlagen[id] = { id, name: t.name, plan: pid, farbe: t.farbe, t: Date.now(), uebungen: t.uebungen.map(({ vorschlag, ...x }) => ({ ...x })) }; return id; });
    S.db.plan = { id: pid, name: plan.name, t: Date.now(), tage: ids, naechster: 1, optionen: plan.optionen }; // wie planUebernehmen (nicht von außen erreichbar)
    // Körpergewicht der letzten 90 Tage, Essen von heute
    for (let i = 0; i < 90; i += 2) { const t = new Date(); t.setDate(t.getDate() - i); t.setHours(8, 0, 0, 0); S.db.koerper['kg-' + i] = { id: 'kg-' + i, t: 1, datum: t.getTime(), kg: Math.round((82.4 - i * 0.03 + Math.sin(i) * 0.4) * 10) / 10 }; }
    const h = new Date(); h.setHours(8, 0, 0, 0);
    [['Frühstück', 'Haferflocken mit Skyr und Beeren', 620, 42], ['Mittagessen', 'Hähnchen, Reis und Brokkoli', 780, 55], ['Snack', 'Proteinriegel', 210, 20]].forEach(([art, notiz, kcal, eiweiss], i) => {
      S.db.essen['e' + i] = { id: 'e' + i, t: 1, zeit: h.getTime() + i * 4 * 3600e3, art, notiz, makros: { kcal, eiweiss, kh: Math.round(kcal / 8), fett: Math.round(kcal / 40) } }; });
    S.db.einst.profilName = 'Maximilian-Alexander'; // langer Name: prüft Umbrüche
    localStorage.setItem('kb-db', JSON.stringify(S.db)); // wie sichern()
  }, testdaten());
  await page.reload(); await page.waitForSelector(k('start-leer'));
}
const zeige = (ansicht, para) => (page) => page.evaluate(([a, p]) => { const kb = window.__kb; kb.S.dialog = null; kb.zeige(a, p || {}); }, [ansicht, para]);
const ersteVorlage = (page) => page.evaluate(() => { const S = window.__kb.S, P = S.db.plan; return (P && P.tage[0]) || Object.keys(S.db.vorlagen)[0]; });

const LAUF = {
  name: 'Kraftbuch',
  url: 'http://localhost:' + PORT + '/',
  vor,
  // Fabian will EIN Blau als Akzent (3.99); Rot für Löschen/Fehler, Grün für Rekorde/Erfolg, Gelb für die Haftnotiz sind Ausnahmen mit Bedeutung
  akzent: { light: ['#2A62D8', '#1A7F35'], dark: ['#5B8DF5', '#30D158'] }, // Blau als Akzent, Grün nur für Erfolg/Fertig
  farbeErlaubt: '.scheibe, .scheiben, .notiz, .haftnotiz, [data-k*=loeschen], [data-k*=weg], .rot, .gefahr, .rekord, .pr, .gruen, .ok, .fehler, img, .foto, .avatar, [data-k=muskelkarte], [data-k^=farbe-]',
  seiten: [
    { name: 'start', gehe: zeige('training') },
    { name: 'meinplan', gehe: zeige('meinplan') },
    { name: 'vorlage', gehe: async (p) => zeige('vorlage', { id: await ersteVorlage(p) })(p) },
    { name: 'training', gehe: async (p) => {
      await zeige('training')(p);
      await p.click(k('naechstes-start'));
      await p.waitForSelector(k('ok-0-0'), { timeout: 3000 });
    } },
    { name: 'training-satz', gehe: async (p) => { await p.click(k('ok-0-0')); await p.waitForTimeout(200); } },
    { name: 'training-ende', gehe: async (p) => { await p.evaluate(() => { const kb = window.__kb; kb.S.aktiv = null; kb.S.timer = null; kb.S.dialog = null; kb.zeige('training'); }); } },
    { name: 'fortschritt', gehe: zeige('fortschritt') },
    { name: 'muskeln', gehe: zeige('fortschritt', { teil: 'muskeln' }) },
    { name: 'kraft', gehe: zeige('fortschritt', { teil: 'kraft' }) },
    { name: 'koerper', gehe: zeige('fortschritt', { teil: 'koerper' }) },
    { name: 'rueckblick', gehe: zeige('rueckblick') },
    { name: 'verlauf-training', gehe: async (p) => { const id = await p.evaluate(() => Object.values(window.__kb.S.db.trainings).sort((a, b) => b.start - a.start)[0].id); await zeige('tr', { id })(p); } },
    { name: 'uebungen', gehe: zeige('uebungen') },
    { name: 'uebung', gehe: zeige('uebung', { id: 'bankdruecken' }) },
    { name: 'essen', gehe: zeige('essen') },
    { name: 'freunde', gehe: zeige('feed') },
    { name: 'profil', gehe: zeige('profil') },
    { name: 'einstellungen', gehe: zeige('mehr') },
    { name: 'einstellungen-training', gehe: zeige('mehr', { teil: 'training' }) },
    { name: 'studien', gehe: zeige('studien') },
    { name: 'plan-erstellen', gehe: zeige('plan') },
    { name: 'ki-dialog', scroll: false, gehe: async (p) => { await zeige('training')(p); await p.click(k('ki-punkt')); } },
  ],
};
// eigener Server, damit niemand vorher etwas starten muss
if (require.main === module) server(WURZEL, PORT).then(async (s) => { try { await rundgang(LAUF); } finally { s.close(); } });
module.exports = { vor, zeige, k, WURZEL, PORT }; // ab 3.130: auch für eigene Probe-Skripte
