// Sucht deutsche Reste in der englischen Oberfläche (ab 3.169): füllt die App mit Testdaten, öffnet jede Ansicht, drückt dort
// jeden Knopf (auch eine Ebene tiefer in Dialogen) und prüft alle Texte, Beschriftungen, Fragen und Teilen-Bilder.
// Deutsch = ein Wort, das im deutschen Quelltext vorkommt, aber in keiner englischen Übersetzung, oder ein Wort mit Umlaut.
// Aufruf: python3 bauen.py && node tests/englisch_test.js   (--alle zeigt jeden Fund)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const HIER = path.join(__dirname, '..'), WURZEL = path.join(HIER, 'website'), PORT = 8796;
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});

// Wortlisten
const woerter = (s) => String(s).match(/[A-Za-zÄÖÜäöüß]{2,}/g) || [];
const lese = (f) => JSON.parse(fs.readFileSync(path.join(HIER, f), 'utf8'));
const dict = { ...lese('src/i18n_en.json'), ...lese('src/i18n_fix.json') };
const deutsch = new Set(), englisch = new Set();
for (const k of Object.keys(dict)) woerter(k).forEach((w) => deutsch.add(w.toLowerCase()));
for (const f of fs.readdirSync(path.join(HIER, 'src')).filter((f) => /^\d\d-.*\.js$/.test(f) && !/import-namen/.test(f)) /* Namensliste für den Import enthält englische Namen */) {
  const s = fs.readFileSync(path.join(HIER, 'src', f), 'utf8');
  for (const m of s.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) if (/[ äöüÄÖÜß]/.test(m[1]) && !/^[a-z0-9\- .#_]+$/.test(m[1])) woerter(m[1]).forEach((w) => deutsch.add(w.toLowerCase()));
}
for (const v of Object.values(dict)) woerter(v).forEach((w) => englisch.add(w.toLowerCase()));
// Gleich in beiden Sprachen oder Eigennamen
for (const w of 'kraftbuch training google apple health netlify strong hevy gym kg lb km min sek kcal deutsch english ok app pdf csv txt ki ai pro plank dips push pull belt pendulum fabian iphone ipad android pc qr link foto video push tutorial rpe rir hiit trx sz mo sag quad problem square improves glute bridge grey'.split(' ')) englisch.add(w);
const istDeutsch = (w) => /[äöüÄÖÜß]/.test(w) || (deutsch.has(w.toLowerCase()) && !englisch.has(w.toLowerCase()));

const funde = new Map(); // Text -> wo
const pruefe = (texte, wo) => { for (const t of texte) { const s = String(t).replace(/\s+/g, ' ').trim(); const d = woerter(s).filter(istDeutsch); if (d.length && !funde.has(s)) funde.set(s, { wo, d }); } };

async function crawl(p, name, gehe) {
  const erg = await p.evaluate(async ([geheQuelle]) => {
    const gehe = eval(geheQuelle), kb = window.__kb, S = kb.S, texte = new Set();
    const snap = { ...S }, db = JSON.stringify(S.db), aktiv = JSON.stringify(S.aktiv);
    const warte = () => new Promise((r) => setTimeout(r, 15));
    const zurueck = async (weg) => {
      for (const k of Object.keys(S)) if (!(k in snap)) delete S[k];
      Object.assign(S, snap); S.db = JSON.parse(db); S.aktiv = JSON.parse(aktiv); S.dialog = null; S.timer = null; S.hinweis = null; S.para = {}; S.planAnpassen = false; S.planMehr = false; S.zielBearbeiten = false;
      gehe(kb); await warte();
      for (const k of weg) { const el = document.querySelector('[data-k="' + CSS.escape(k) + '"]'); if (!el) return false; el.click(); await warte(); }
      return true;
    };
    const sammeln = () => {
      const app = document.body, g = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
      for (let n = g.nextNode(); n; n = g.nextNode()) if (n.parentElement && !n.parentElement.closest('[translate=no],script,style,noscript')) texte.add(n.nodeValue);
      for (const el of app.querySelectorAll('[placeholder],[aria-label],[title],img[alt]')) if (!el.closest('[translate=no]')) for (const a of ['placeholder', 'aria-label', 'title', 'alt']) if (el.getAttribute(a)) texte.add(el.getAttribute(a));
      for (const t of window.__meldungen.splice(0)) texte.add(t);
    };
    const tasten = () => [...document.querySelectorAll('button[data-k], summary[data-k], [role=button][data-k]')].map((e) => e.dataset.k)
      .filter((k) => !/^(tab-|zurueck|sprache-|neu-laden|abmelden|anmelden|konto|neuladen|aktualisieren)/.test(k));
    const gesehen = new Set(), art = (k) => k.replace(/\d+/g, '#').replace(/-(?=[^-]*#).*$/, '');
    await zurueck([]); sammeln();
    const erste = [...new Set(tasten())];
    for (const k of erste) {
      if (gesehen.has(art(k))) continue; gesehen.add(art(k));
      if (!(await zurueck([k]))) continue; sammeln();
      const zweite = [...new Set(tasten())].filter((x) => !erste.includes(x));
      for (const k2 of zweite) {
        if (gesehen.has(art(k2))) continue; gesehen.add(art(k2));
        if (await zurueck([k, k2])) sammeln();
      }
    }
    await zurueck([]);
    return [...texte];
  }, [gehe.toString()]);
  pruefe(erg, name);
}

(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const b = await chromium.launch();
  const neu = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => {
      window.__kb_test = true; window.__meldungen = [];
      const merke = (t) => t != null && window.__meldungen.push(String(t));
      window.confirm = (t) => { merke(t); return false; }; window.alert = merke; window.prompt = (t) => { merke(t); return null; };
      navigator.share = async (d) => { merke(d.title); merke(d.text); };
      const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...r) { merke(t); return f.call(this, t, ...r); };
    });
    await ctx.route('**/studien.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ stand: '2026-12-01', themen: [['volumen', 'Trainingsvolumen']], eintraege: [] }) }));
    const p = await ctx.newPage();
    await p.goto('http://localhost:' + PORT + '/'); await p.waitForSelector('[data-k="start-leer"]');
    await p.evaluate(() => { const S = window.__kb.S; S.db.einst.sprache = 'en'; S.db.einst.kiOk = S.db.einst.regelnOk = 1; document.documentElement.lang = 'en'; window.__kb.render(); });
    return { ctx, p };
  };
  const seite = (ansicht, para) => `(kb) => kb.zeige(${JSON.stringify(ansicht)}, ${JSON.stringify(para || {})})`;

  // Ganz neu, ohne Daten
  { const { ctx, p } = await neu();
    for (const a of ['training', 'fortschritt', 'uebungen', 'plan', 'essen', 'profil', 'feed', 'laufen']) await crawl(p, 'neu/' + a, seite(a));
    await ctx.close(); }

  // Mit 1,5 Jahren Testdaten
  const { ctx, p } = await neu();
  const zeilen = fs.readFileSync(path.join(__dirname, 'iphone', 'testdaten', 'strong.csv'), 'utf8').trim().split('\n');
  const d = (z) => new Date(z.slice(0, 19).replace(' ', 'T')).getTime();
  const plus = Date.now() - 86400000 - Math.max(...zeilen.slice(1).map(d));
  const csv = [zeilen[0], ...zeilen.slice(1).map((z) => new Date(d(z) + plus).toISOString().slice(0, 19).replace('T', ' ') + z.slice(19))].join('\n');
  const ids = await p.evaluate((csv) => {
    const kb = window.__kb, S = kb.S;
    for (const tr of kb.importLesen(csv).trainings) { tr.name = 'Workout A'; S.db.trainings[tr.id] = tr; }
    const plan = kb.planErstellen({ ziel: 'beides', tage: 3, dauer: 60, erfahrung: 'fortgeschritten', geraete: 'studio' });
    const ids = plan.tage.map((t, i) => { const id = 'plan-' + i; S.db.vorlagen[id] = { id, name: t.name, plan: 'plan', t: Date.now(), uebungen: t.uebungen.map((x) => ({ ...x })) }; return id; });
    S.db.plan = { id: 'plan', name: plan.name, t: Date.now(), tage: ids, naechster: 0, optionen: plan.optionen };
    for (let i = 0; i < 90; i += 2) { const t = Date.now() - i * 86400000; S.db.koerper['kg-' + i] = { id: 'kg-' + i, t: 1, datum: t, kg: 82 + i / 50 }; }
    for (let i = 0; i < 4; i++) S.db.essen['e' + i] = { id: 'e' + i, t: 1, zeit: Date.now() - i * 3600e3, art: ['Frühstück', 'Mittagessen', 'Abendessen', 'Snack'][i], notiz: '', makros: { kcal: 1600, eiweiss: 42, kh: 60, fett: 20 } };
    S.db.einst.laufen = true; S.db.einst.profilName = 'Alex';
    S.db.koerper['lauf-1'] = { id: 'lauf-1', t: 1, datum: Date.now() - 86400000, km: 5, sek: 1800 };
    const T = Object.values(S.db.trainings).sort((a, b) => b.start - a.start);
    return { tr: T[0].id, u: T[0].uebungen[0].u, v: ids[0] };
  }, csv);
  const liste = [['training'], ['fortschritt'], ['fortschritt', { teil: 'muskeln' }], ['fortschritt', { teil: 'kraft' }], ['fortschritt', { teil: 'koerper' }], ['verlauf'], ['tr', { id: ids.tr }],
    ['uebungen'], ['uebung', { id: ids.u }], ['uebung', { id: 'klimmzug' }], ['vorlage', { id: ids.v }], ['meinplan'], ['plan'], ['essen'], ['profil'], ['mehr'],
    ...['training', 'aussehen', 'zusatz', 'daten', 'konto', 'recht', 'ki', 'app'].map((teil) => ['mehr', { teil }]), ['studien'], ['feed'], ['laufen'], ['rueckblick'], ['recht', { id: 'datenschutz' }], ['recht', { id: 'regeln' }]];
  for (const [a, para] of liste) await crawl(p, a + (para ? ':' + (para.teil || para.id) : ''), seite(a, para));
  // Laufendes Training: erst starten, dann wie die anderen Ansichten prüfen; danach der Abschluss
  await p.evaluate((v) => { const kb = window.__kb; kb.zeige('vorlage', { id: v }); }, ids.v);
  await p.click(`[data-k="vorlage-start-${ids.v}"]`).catch(async () => { await p.evaluate(() => window.__kb.zeige('training')); await p.click('[data-k="naechstes-start"]'); });
  await p.waitForSelector('[data-k="ok-0-0"]');
  await crawl(p, 'aktiv', `(kb) => kb.zeige('training')`);
  await p.click('[data-k="ok-0-0"]');
  await crawl(p, 'aktiv:satz', `(kb) => kb.zeige('training')`);
  await p.click('[data-k="ok-0-0"]').catch(() => {});
  await p.click('[data-k="beenden"]'); await p.click('[data-k="beenden-ja"]').catch(() => {});
  await p.waitForTimeout(200);
  pruefe(await p.evaluate(() => [document.body.innerText, ...window.__meldungen]), 'fertig');
  // Angemeldet, mit Freundin, Beitrag und Kommentar (nachgestellte Datenbank)
  await p.evaluate(() => {
    const kb = window.__kb, S = kb.S, ich = 'ichUid12345', lea = 'leaUid123456', t = Date.now() - 3600000;
    const DB = { ['freundschaften/' + ich + '_' + lea]: { von: ich, an: lea }, ['freundschaften/' + lea + '_' + ich]: { von: lea, an: ich },
      ['gym/' + lea]: { name: 'Lea', woche: 3, saetze: 54, serie: 4, letztes: { name: 'Push', t }, rek: 1, zus: [], t },
      ['feed/' + lea + '_1']: { uid: lea, name: 'Lea', t, titel: 'Push', text: 'Hi', dauer: 3600000, saetze: 12, kg: 4200, rekorde: 1, uebungen: [{ u: 'bankdruecken', n: 3, kg: 60, wdh: 8, rek: true }], likes: [ich], sicht: [lea, ich] },
      ['feed/' + lea + '_1/kommentare/' + lea + '_2']: { uid: lea, name: 'Lea', t, text: 'Hi' } };
    const liste = (n) => Object.entries(DB).filter(([k]) => k.startsWith(n + '/') && !k.slice(n.length + 1).includes('/')).map(([k, v]) => ({ id: k.slice(n.length + 1), data: () => v }));
    kb.FB.db = {};
    kb.FB.fs = { doc: (db, ...x) => ({ pfad: x.join('/') }), collection: (db, ...x) => ({ n: x.join('/') }), where: () => null, orderBy: () => null, limit: () => null, startAfter: () => null, query: (c) => c,
      getDocs: async (q) => ({ docs: liste(q.n) }), getDoc: async (r) => ({ exists: () => !!DB[r.pfad], data: () => DB[r.pfad] }), setDoc: async () => {}, updateDoc: async () => {}, deleteDoc: async () => {}, arrayUnion: (x) => x, arrayRemove: (x) => x };
    S.nutzer = { uid: ich, displayName: 'Alex', email: 'alex@example.com' };
    kb.zeige('feed');
  });
  await p.waitForTimeout(500);
  if (!(await p.$('[data-k="post-leaUid123456_1"]'))) funde.set('Prüfung kaputt: der Test-Beitrag erscheint nicht im Feed', { wo: 'feed', d: ['Test'] });
  for (const [a, para] of [['feed'], ['profil'], ['freund', { id: 'leaUid123456' }], ['mehr', { teil: 'konto' }], ['mehr', { teil: 'recht' }], ['tr', { id: ids.tr }]]) await crawl(p, 'angemeldet/' + a, seite(a, para));
  // Datenschutz und Regeln haben eine eigene englische Fassung
  for (const [id, anfang] of [['datenschutz', 'Last updated'], ['regeln', 'Rules for feed']]) {
    await p.evaluate((id) => window.__kb.zeige('recht', { id }), id);
    const gut = await p.waitForFunction(([id, anfang]) => (document.querySelector('[data-k="recht-' + id + '-en"], [data-k="recht-' + id + '"]') || {}).textContent?.trim().startsWith(anfang), [id, anfang], { timeout: 5000 }).then(() => true, () => false);
    if (!gut) funde.set('Seite ' + id + ' ist in der App nicht englisch', { wo: 'recht', d: ['Seite'] });
  }
  for (const name of ['datenschutz', 'regeln']) { // beide Fassungen gleich aufgebaut, sonst wurde eine vergessen
    const bau = (f) => (fs.readFileSync(path.join(HIER, 'src', 'seiten', f), 'utf8').match(/<(h2|li|p)\b/g) || []).join('');
    if (bau(name + '.html') !== bau(name + '.en.html')) funde.set(name + ': deutsche und englische Fassung sind verschieden aufgebaut', { wo: 'recht', d: ['Seite'] });
  }
  await ctx.close(); await b.close(); server.close();
  for (const [s, f] of process.argv.includes('--alle') ? funde : [...funde].slice(0, 40)) console.log(f.wo + ' | ' + s.slice(0, 160) + '  [' + [...new Set(f.d)].join(' ') + ']');
  console.log(funde.size ? 'FEHLER ' + funde.size + ' Texte mit deutschen Resten' : 'ok    keine deutschen Reste in der englischen Oberfläche');
  process.exit(funde.size ? 1 : 0);
})();
