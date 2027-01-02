// Kraftbuch 3.147 (App Store): Zustimmung zu KI und Feed-Regeln, Wortfilter, Melden, Blockieren, Einladungscode, Konto löschen, Datenschutzseiten.
// Aufruf: node tests/schutz_test.js (nach python3 bauen.py). Die Firestore-Regeln selbst prüft tests/regeln_test.mjs. Bilder: BILDER=<Ordner>.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website'), PORT = 8791, BASIS = 'http://localhost:' + PORT + '/';
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let fehlerZahl = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const breit = (p) => p.evaluate(() => { const B = innerWidth, f = []; if (document.documentElement.scrollWidth > B + 1) f.push('Seite zu breit');
  for (const el of document.querySelectorAll('button, input, h1, h2, p, li')) { const r = el.getBoundingClientRect(); if (r.width && !el.closest('.chips') && (r.left < -1 || r.right > B + 1)) f.push(el.dataset.k || el.textContent.slice(0, 30)); } return f.slice(0, 5); });
const bild = async (p, name) => { if (process.env.BILDER) await p.screenshot({ path: path.join(process.env.BILDER, name + '.png') }); };

// Nachgebautes Firestore mit den Teilen, die hier gebraucht werden. window.__alteRegeln: das Feld „code“ wird abgelehnt wie bis 3.146.
const nachbau = () => {
  const K = window.__kb, T = Date.now(), DB = window.__fsDB = {
    'freundschaften/ichUid12345_leaUid123456': { von: 'ichUid12345', an: 'leaUid123456', t: 1 }, 'freundschaften/maxUid123456_ichUid12345': { von: 'maxUid123456', an: 'ichUid12345', t: 1 },
    'gym/leaUid123456': { name: 'Lea', woche: 2, t: 1 }, 'gym/maxUid123456': { name: 'Max', woche: 1, t: 1 },
    'feed/leaUid123456_1': { uid: 'leaUid123456', name: 'Lea', t: T - 5000, titel: 'Beine', sicht: ['leaUid123456', 'ichUid12345'], likes: ['ichUid12345'] },
    'feed/maxUid123456_1': { uid: 'maxUid123456', name: 'Max', t: T - 4000, titel: 'Push', text: 'Hallo', sicht: ['maxUid123456', 'ichUid12345'] },
    'feed/maxUid123456_2': { uid: 'maxUid123456', name: 'Max', t: T - 3000, titel: 'Pull', sicht: ['maxUid123456', 'ichUid12345'] },
    'feed/ichUid12345_1': { uid: 'ichUid12345', name: 'Fabian', t: T - 2000, titel: 'Mein Tag', sicht: ['ichUid12345', 'leaUid123456', 'maxUid123456'] },
    'feed/ichUid12345_1/kommentare/leaUid123456_7': { uid: 'leaUid123456', name: 'Lea', t: 7, text: 'stark' }, 'feed/leaUid123456_1/kommentare/maxUid123456_8': { uid: 'maxUid123456', name: 'Max', t: 8, text: 'naja' },
    'nutzer/ichUid12345/daten/gym-stamm': { t: 1 } };
  const nein = () => { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; }, klon = (x) => JSON.parse(JSON.stringify(x));
  const setze = (alt, v) => { const n = { ...alt }; for (const [f, w] of Object.entries(v)) n[f] = w && w.dazu ? [...new Set([...(alt[f] || []), ...w.dazu])] : w && w.weg ? (alt[f] || []).filter((x) => !w.weg.includes(x)) : klon(w); return n; };
  K.FB.db = {}; K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), collection: (db, ...t) => ({ n: t.join('/') }), where: (f, op, v) => ({ wo: { f, op, v } }), limit: (n) => ({ limit: n }), orderBy: () => ({}), query: (c, ...teile) => ({ c, teile }), arrayUnion: (...u) => ({ dazu: u }), arrayRemove: (...u) => ({ weg: u }),
    getDocs: async (q) => { if (window.__offline) throw new Error('offline'); const c = q.c || q, wo = ((q.teile || []).find((x) => x.wo) || {}).wo; return { docs: Object.entries(DB).filter(([p, v]) => p.startsWith(c.n + '/') && !p.slice(c.n.length + 1).includes('/') && (!wo || (wo.op === '==' ? v[wo.f] === wo.v : (v[wo.f] || []).includes(wo.v)))).map(([p, v]) => ({ id: p.split('/').pop(), data: () => v })) }; },
    getDoc: async (r) => ({ exists: () => !!DB[r.pfad], data: () => DB[r.pfad] }),
    setDoc: async (r, v, o) => { if (window.__alteRegeln && r.pfad.startsWith('freundschaften/') && 'code' in v) nein(); if (window.__neueRegeln && r.pfad.startsWith('freundschaften/') && v.code !== 'abcdefgh23456789') nein(); DB[r.pfad] = setze(o && o.merge ? DB[r.pfad] || {} : {}, v); },
    updateDoc: async (r, v) => { if (!DB[r.pfad]) nein(); DB[r.pfad] = setze(DB[r.pfad], v); }, deleteDoc: async (r) => { delete DB[r.pfad]; } };
  window.__anfragen = [];
  const echt = window.fetch; window.fetch = async (u, o) => { if (!/functions\/(ki|melden)$/.test(String(u))) return echt(u, o); window.__anfragen.push({ u: String(u).split('/').pop(), d: JSON.parse(o.body) }); return new Response(JSON.stringify(/melden$/.test(u) ? { ok: !window.__mailWeg } : { ok: true, antwort: 'Zwei Minuten.', studien: [] }), { status: 200 }); };
  K.FB.auth = {}; K.FB.au = { GoogleAuthProvider: function () {}, reauthenticateWithPopup: async () => { if (window.__popupZu) { const e = new Error(); e.code = 'auth/popup-closed-by-user'; throw e; } window.__neuAngemeldet = true; }, deleteUser: async () => { window.__kontoWeg = true; } };
  K.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian Test', getIdToken: async () => 'x' }; K.S.freunde = K.S.feed = null; K.render();
};
async function seite(b, breite, schema) {
  const ctx = await b.newContext({ viewport: { width: breite, height: 844 }, deviceScaleFactor: process.env.BILDER ? 2 : 1, colorScheme: schema, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await ctx.addInitScript(() => { window.__kb_test = window.__kb_test_konto = true; });
  const p = await ctx.newPage(), fehler = []; p.on('pageerror', (e) => fehler.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  await p.goto(BASIS); await p.waitForSelector(k('start-leer')); await p.evaluate(nachbau); return { ctx, p, fehler };
}
const auf = (p, d) => p.evaluate((x) => { const K = window.__kb; K.S.dialog = x; K.render(); }, d);

async function zustimmungen(b) {
  const { ctx, p, fehler } = await seite(b, 360, 'dark');
  await auf(p, { art: 'ki' }); await p.fill(k('studien-frage'), 'Wie lange Pause?'); await p.click(k('studien-fragen')); await p.waitForSelector(k('dialog-ki-ok'));
  ok((await p.evaluate(() => window.__anfragen.length)) === 0 && /Cloudflare/.test(await p.textContent(k('dialog-ki-ok'))) && !/Google|Gemini/.test(await p.textContent(k('dialog-ki-ok'))) && /Groq/.test(await p.textContent(k('dialog-ki-ok'))), 'Vor der ersten KI-Frage: Einwilligung mit Namen der Anbieter, nichts gesendet');
  ok(!(await breit(p)).length, 'KI-Einwilligung passt auf 360 px ' + (await breit(p))); await bild(p, 'ki-ok');
  await p.click(k('ki-ok-nein')); await p.waitForSelector(k('studien-frage'));
  ok((await p.inputValue(k('studien-frage'))) === 'Wie lange Pause?' && (await p.evaluate(() => window.__anfragen.length)) === 0, 'Abgelehnt: Frage bleibt stehen, nichts gesendet');
  await p.click(k('studien-fragen')); await p.click(k('ki-ok-ja')); await p.waitForSelector(k('studien-antwort-0'));
  ok((await p.evaluate(() => window.__anfragen.length)) === 1, 'Zugestimmt: Frage geht einmal raus, Antwort steht im Blatt');
  await p.evaluate(() => { window.__kb.S.dialog = null; window.__kb.zeige('mehr', { teil: 'recht' }); }); await p.uncheck(k('ki-schalter'));
  ok((await p.evaluate(() => window.__kb.S.db.einst.kiOk)) === 0, 'Einwilligung in den Einstellungen widerrufen');
  await p.click(k('ki-schalter')); ok(!!(await p.$(k('dialog-ki-ok'))), 'Wieder einschalten fragt erneut'); await p.click(k('ki-ok-nein')); ok(!(await p.isChecked(k('ki-schalter'))), 'Ohne Zustimmung bleibt der Schalter aus');
  ok(await p.evaluate(() => { const K = window.__kb, E = K.S.db.einst; E.kiOk = 5; delete E.kiFoto; K.S.dialog = null; K.render(); return true; }), 'alte Zustimmung nachgestellt');
  await p.evaluate(() => window.__kb.essenKiSchaetzenTest()); ok(!!(await p.$(k('dialog-ki-ok'))), 'ab 3.255: alte Zustimmung reicht für Essensfotos nicht, die App fragt neu'); await p.click(k('ki-ok-ja'));
  ok((await p.evaluate(() => window.__kb.S.db.einst.kiFoto)) === 2, 'Neue Zustimmung gemerkt');
  await p.evaluate((x) => document.querySelector(x).scrollIntoView(), k('schutz-teil')); /* in einem Zug: der Abgleich zeichnet rund 1,5 s nach dem Umschalten einmal neu */ ok(!(await breit(p)).length, 'Einstellungen passen auf 360 px ' + (await breit(p))); await bild(p, 'einstellungen');
  for (const [id, wort] of [['datenschutz', 'Verantwortlich'], ['regeln', 'Melden und blockieren']]) { await p.click(k('zu-' + id)); await p.waitForFunction(([i, w]) => (document.querySelector('[data-k="recht-' + i + '"]') || {}).textContent.includes(w), [id, wort]); ok(!(await breit(p)).length, 'Seite „' + id + '“ in der App ' + (await breit(p))); await bild(p, id); await p.click(k('zurueck')); await p.waitForSelector(k('schutz-teil')); }
  await p.evaluate(() => window.__kb.zeige('feed')); await p.click(k('komm-auf-leaUid123456_1')); await p.fill(k('komm-text-leaUid123456_1'), 'Stark!'); await p.click(k('komm-senden-leaUid123456_1')); await p.waitForSelector(k('dialog-regeln-ok')); await bild(p, 'regeln-ok');
  const kommZahl = () => p.evaluate(() => Object.keys(window.__fsDB).filter((x) => x.includes('/kommentare/ichUid')).length);
  ok((await kommZahl()) === 0, 'Vor dem ersten Kommentar kommen die Regeln'); await p.click(k('regeln-ok-ja')); await p.waitForFunction(() => Object.keys(window.__fsDB).some((x) => x.includes('/kommentare/ichUid')));
  ok((await p.evaluate(() => (window.__fsDB['nutzer/ichUid12345/daten/kommentare'] || {}).ids.length)) === 1, 'Kommentar steht im Feed und im eigenen Verzeichnis');
  await p.fill(k('komm-text-leaUid123456_1'), 'Du Hur3nsohn'); await p.click(k('komm-senden-leaUid123456_1'));
  ok((await kommZahl()) === 1 && /nicht erlaubt/.test(await p.textContent(k('dialog-komm'))), 'Wortfilter hält Beleidigung auf, auch mit Ziffern');
  const f = await p.evaluate(() => ({ boese: ['Fotze', 'kill yourself', 'du Spast', 'Ich bring dich um!'].map((x) => window.__kb.unzulaessig(x)), gut: ['Scheiße war das schwer, 100 kg', 'Spastik', 'Mongolei', 'Grapefruit', 'Montenegro', 'Nutella', 'Push Tag 4', 'Hängendes Beinheben', 'Trapez und Raps'].filter((x) => window.__kb.unzulaessig(x)) }));
  ok(f.boese.every(Boolean) && !f.gut.length, 'Filter trifft Hass, nicht Alltag ' + JSON.stringify(f)); ok(!fehler.length, 'keine Fehler ' + fehler.join(' | ')); await ctx.close();
}
async function meldenBlockieren(b) {
  const { ctx, p, fehler } = await seite(b, 390, 'light');
  await p.evaluate(() => window.__kb.zeige('feed')); await p.waitForSelector(k('post-maxUid123456_1'));
  await p.click(k('post-menue-maxUid123456_1')); await bild(p, 'melden'); await p.click(k('melden')); await p.click(k('melden-beleidigung')); await p.waitForFunction(() => !document.querySelector('[data-k="post-maxUid123456_1"]'));
  const a = await p.evaluate(() => window.__anfragen[0]); ok(a.u === 'melden' && a.d.id === 'maxUid123456_1' && a.d.person === 'maxUid123456' && a.d.grund === 'beleidigung' && /Hallo/.test(a.d.text), 'Beitrag gemeldet, bei mir ausgeblendet ' + JSON.stringify(a.d));
  await p.waitForFunction(() => ((window.__fsDB['nutzer/ichUid12345/daten/schutz'] || {}).versteckt || []).length === 1); ok(!!(await p.$(k('post-maxUid123456_2'))), 'Andere Beiträge bleiben');
  await p.evaluate(() => { window.__mailWeg = true; }); await p.click(k('post-menue-leaUid123456_1')); await p.click(k('melden')); await p.click(k('melden-anderes')); await p.waitForFunction(() => /Melden ging nicht/.test(document.querySelector('[data-k="hinweis"]').textContent)); ok(true, 'Kommt die Meldung nicht an, sagt die App das');
  const codeVorher = await p.evaluate(() => window.__fsDB['nutzer/ichUid12345/daten/schutz'].code);
  await p.click(k('post-menue-maxUid123456_2')); await p.click(k('blockieren')); ok(/nicht mehr verbunden/.test(await p.textContent(k('dialog-aktion'))), 'Blockieren fragt nach'); await p.click(k('blockieren-ja')); await p.waitForFunction(() => !document.querySelector('[data-k="post-maxUid123456_2"]'));
  await p.waitForFunction(() => !window.__fsDB['feed/ichUid12345_1'].sicht.includes('maxUid123456'));
  const d = await p.evaluate(() => ({ f: Object.keys(window.__fsDB).filter((x) => x.startsWith('freundschaften/')), s: window.__fsDB['nutzer/ichUid12345/daten/schutz'], sicht: window.__fsDB['feed/ichUid12345_1'].sicht }));
  ok(d.f.join() === 'freundschaften/ichUid12345_leaUid123456' && d.s.blockiert.maxUid123456 === 'Max' && d.s.code !== codeVorher && d.sicht.includes('leaUid123456') && !(await p.$(k('freund-maxUid123456'))), 'Blockiert: Freundschaft weg, meine Beiträge für Max unsichtbar, Lea sieht sie weiter, alter Link ungültig');
  await p.evaluate(async () => { const K = window.__kb; window.__fsDB['freundschaften/maxUid123456_ichUid12345'] = { von: 'maxUid123456', an: 'ichUid12345', t: 2 }; K.S.freunde = null; await K.freundeLaden(); });
  await p.waitForFunction(() => !window.__fsDB['freundschaften/maxUid123456_ichUid12345']); ok(!(await p.$(k('freund-maxUid123456'))), 'Trägt sich Max wieder ein, fliegt der Eintrag raus');
  await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'recht' })); await p.click(k('freigeben-maxUid123456')); await p.waitForFunction(() => !document.querySelector('[data-k="blockiert-liste"]')); ok(true, 'Blockierung aufgehoben');
  // Einladungscode
  await p.evaluate(() => { navigator.share = async (x) => { window.__geteilt = x.url; }; }); await p.evaluate(() => window.__kb.einladen()); const link = await p.evaluate(() => window.__geteilt);
  ok(/#freund-ichUid12345-[a-z0-9]{16}$/.test(link), 'Einladungslink trägt den Code'); const oeffne = (h) => p.evaluate((x) => { location.hash = x; window.__kb.einladungAusAdresse(); }, h);
  await p.evaluate(() => { window.__alteRegeln = true; }); await oeffne('#freund-neuUid1234567-abcdefgh23456789'); await p.waitForFunction(() => window.__fsDB['freundschaften/ichUid12345_neuUid1234567']); ok(true, 'Mit den heutigen Regeln verbindet der neue Link auch');
  await p.evaluate(() => { window.__alteRegeln = false; window.__neueRegeln = true; }); await oeffne('#freund-gutUid1234567-abcdefgh23456789'); await p.waitForFunction(() => window.__fsDB['freundschaften/ichUid12345_gutUid1234567']); ok(true, 'Mit den neuen Regeln verbindet der richtige Code');
  await oeffne('#freund-altUid1234567'); await p.waitForFunction(() => /gilt nicht mehr/.test((document.querySelector('[data-k="hinweis"]') || {}).textContent)); ok(true, 'Alter Link ohne Code: klare Meldung'); ok(!fehler.length, 'keine Fehler ' + fehler.join(' | ')); await ctx.close();
}
// ab 3.252: unvollständige oder veränderte Daten von Freunden, frisch geladen und aus dem Speicher des Geräts
async function freundesDaten(b) {
  const { ctx, p, fehler } = await seite(b, 360, 'light'), krumm = [null, 7, 'x', [], {}, [[]], { a: { b: 1 } }];
  const zeigt = async (wo) => {
    await p.evaluate(() => window.__kb.zeige('feed')); await p.waitForSelector(k('post-leaUid123456_1'));
    ok(!!(await p.$(k('post-maxUid123456_2'))) && !!(await p.$(k('rangliste'))), wo + ': Feed und Rangliste stehen');
    for (const u of ['leaUid123456', 'maxUid123456']) { await p.evaluate((x) => window.__kb.zeige('freund', { id: x }), u); await p.waitForSelector(k('freund-menue')); ok(/Wochenserie/.test(await p.textContent('#app')) && !/undefined|NaN|Invalid|\[object/.test(await p.textContent('#app')), wo + ': Profil von ' + u.slice(0, 3) + ' geht auf'); }
  };
  await p.evaluate(() => { window.__heil = JSON.stringify(window.__fsDB); });
  for (const w of krumm) {
    await p.evaluate((w) => { const D = JSON.parse(window.__heil), T = Date.now(); for (const x in window.__fsDB) delete window.__fsDB[x]; Object.assign(window.__fsDB, D);
      Object.assign(window.__fsDB['gym/leaUid123456'], { woche: w, saetze: w, serie: w, letztes: { d: w, n: w }, rek: [w, { u: w, w }, { u: 'Kniebeugen', w: '80 kg' }], zus: [w, { u: 'ichUid12345', d: '2026-99-99', n: w }], ava: w, t: T });
      Object.assign(window.__fsDB['gym/maxUid123456'], { letztes: w, rek: w, zus: w, t: T });
      Object.assign(window.__fsDB['feed/leaUid123456_1'], { text: w, dauer: w, saetze: w, kg: w, uebungen: [w, { a: 1 }, 'Kniebeugen'], mit: [w, { n: w, uid: w }, { n: 'Tom' }], begl: [w], mak: { kcal: w, fett: 9 }, sterne: w, likes: [w, 'ichUid12345'], tr: w, bild: w });
      Object.assign(window.__fsDB['feed/maxUid123456_1'], { uebungen: w, mit: w, begl: w, mak: w, likes: w, t: -9e15 });
      const S = window.__kb.S; S.freunde = S.feed = null; S.komm = {}; for (const x of ['kb-feed', 'kb-freunde', 'kb-komm']) localStorage.removeItem(x); }, w);
    await p.evaluate(async () => { const K = window.__kb; await K.freundeLaden(); await K.feedLaden(false, true); }); await zeigt(JSON.stringify(w));
  }
  ok(/Kniebeugen/.test(await p.evaluate(() => { const K = window.__kb; K.zeige('freund', { id: 'leaUid123456' }); return document.querySelector('#app').textContent; })), 'Gute Einträge daneben bleiben stehen'); ok(!(await breit(p)).length, 'Profil passt auf 360 px'); await bild(p, 'freund');
  // Was eine ältere Version ungeprüft auf dem Gerät abgelegt hat
  await p.evaluate(() => { const K = window.__kb, c = (n, daten) => localStorage.setItem(n, JSON.stringify({ uid: 'ichUid12345', daten })), D = window.__fsDB;
    c('kb-freunde', [null, { ...D['gym/leaUid123456'], uid: 'leaUid123456', rek: [{ u: {}, w: {} }] }, { ...D['gym/maxUid123456'], uid: 'maxUid123456', zus: 5 }]); c('kb-feed', [null, { ...D['feed/leaUid123456_1'], id: 'leaUid123456_1' }, { ...D['feed/maxUid123456_1'], id: 'maxUid123456_1' }, { ...D['feed/maxUid123456_2'], id: 'maxUid123456_2' }]);
    K.S.freunde = K.S.feed = null; K.FB.fs = null; });
  await zeigt('Speicher'); ok(!fehler.length, 'keine Fehler ' + fehler.join(' | ')); await ctx.close();
}
async function kontoWeg(b) {
  const { ctx, p, fehler } = await seite(b, 360, 'light');
  await p.evaluate(() => { const K = window.__kb; K.S.db.trainings.x1 = { id: 'x1', t: 1, name: 'Push', start: Date.now() - 9e6, ende: Date.now() - 8e6, uebungen: [] }; localStorage.setItem('kb-db', JSON.stringify(K.S.db)); K.zeige('mehr', { teil: 'recht' }); });
  await p.click(k('konto-loeschen')); ok(!(await breit(p)).length, 'Blatt „Konto löschen“ passt auf 360 px ' + (await breit(p))); await bild(p, 'konto-loeschen');
  await p.click(k('konto-los')); ok(!(await p.evaluate(() => window.__neuAngemeldet)) && /Endgültig/.test(await p.textContent(k('konto-los'))), 'Erster Tipp löscht nichts');
  await p.evaluate(() => { window.__popupZu = true; }); await p.click(k('konto-los')); await p.waitForSelector(k('konto-fehler')); ok(/nichts gelöscht/.test(await p.textContent(k('konto-fehler'))) && !!(await p.evaluate(() => window.__fsDB['feed/ichUid12345_1'])), 'Google-Fenster geschlossen: nichts gelöscht');
  await p.evaluate(() => { window.__popupZu = false; window.__offline = true; }); await p.click(k('konto-los')); await p.click(k('konto-los')); await p.waitForFunction(() => /nicht fertig/.test((document.querySelector('[data-k="konto-fehler"]') || {}).textContent)); ok(!(await p.evaluate(() => window.__kontoWeg)) && !!(await p.evaluate(() => window.__kb.S.db.trainings.x1)), 'Ohne Netz: Konto und Trainings bleiben, klare Meldung');
  await p.evaluate(() => { window.__offline = false; }); await p.click(k('konto-los')); await p.click(k('konto-los')); await p.waitForFunction(() => window.__kontoWeg && /gelöscht/.test((document.querySelector('[data-k="hinweis"]') || {}).textContent)); await p.waitForTimeout(1800); // länger als die Wartezeit des Abgleichs
  const r = await p.evaluate(() => ({ db: Object.keys(window.__fsDB).sort(), likes: window.__fsDB['feed/leaUid123456_1'].likes, lokal: Object.keys(JSON.parse(localStorage.getItem('kb-db') || '{"trainings":{}}').trainings), tr: Object.keys(window.__kb.S.db.trainings) }));
  ok(!r.db.some((x) => x.includes('ichUid12345')) && !r.likes.length, 'Online ist nichts mehr von mir da: ' + r.db.join(', ')); ok(!r.lokal.length && !r.tr.length, 'Auf dem Gerät auch nicht'); ok(!fehler.length, 'keine Fehler ' + fehler.join(' | ')); await ctx.close();
}
async function loeschSeite(b) { // nur, wenn „Konto löschen“ freigeschaltet ist; Google-Anmeldung und Firestore nachgebaut
  if (!fs.existsSync(path.join(WURZEL, 'konto-loeschen.html'))) return ok(true, 'Löschseite ist noch nicht freigeschaltet');
  const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, serviceWorkers: 'block' }), p = await ctx.newPage(), js = (body) => (r) => r.fulfill({ contentType: 'text/javascript', body });
  await ctx.route('**/firebase-app.js', js('export const initializeApp = () => ({});'));
  await ctx.route('**/firebase-auth.js', js('export class GoogleAuthProvider {} export const inMemoryPersistence = 1, browserPopupRedirectResolver = 1, initializeAuth = () => ({}); export const signInWithPopup = async () => ({ user: { uid: "ichUid12345", email: "test@example.com" } }); export const deleteUser = async () => { window.__weg.push("konto"); };'));
  await ctx.route('**/firebase-firestore.js', js('window.__weg = []; const da = { "nutzer/ichUid12345/daten": ["gym-stamm"], feed: [] }; export const getFirestore = () => ({}), doc = (d, ...t) => t.join("/"), collection = (d, ...t) => t.join("/"), where = () => 0, query = (c) => c, arrayRemove = () => 0, updateDoc = async () => {}; export const getDoc = async () => ({ exists: () => false }), getDocs = async (c) => ({ docs: (da[c] || []).map((id) => ({ id, data: () => ({}) })) }), deleteDoc = async (r) => { window.__weg.push(r); };'));
  await p.goto(BASIS + 'konto-loeschen.html'); await p.waitForFunction(() => !!window.__weg); await p.waitForTimeout(200); await p.click('#anmelden'); await p.waitForSelector('#loeschen:not([hidden])'); ok((await p.evaluate(() => window.__weg.length)) === 0, 'Löschseite: Anmelden allein löscht nichts');
  await p.click('#loeschen'); await p.waitForFunction(() => /^Fertig/.test(document.getElementById('wer').textContent)); const w = await p.evaluate(() => window.__weg); ok(w.includes('nutzer/ichUid12345/daten/gym-stamm') && w[w.length - 1] === 'konto', 'Löschseite: erst Daten, zuletzt das Konto ' + w.join(', ')); await ctx.close();
}
async function webseiten(b) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 800 } }), p = await ctx.newPage(), fehler = []; p.on('pageerror', (e) => fehler.push(e.message));
  for (const s of ['datenschutz', 'regeln', 'konto-loeschen'].filter((x) => fs.existsSync(path.join(WURZEL, x + '.html')))) { await p.goto(BASIS + s + '.html'); await p.waitForTimeout(300); ok(!(await breit(p)).length && !/\{\{|undefined/.test(await p.textContent('body')), 'Seite ' + s + '.html ' + (await breit(p))); await bild(p, 'web-' + s); }
  await p.goto(BASIS); await p.waitForSelector(k('start-leer')); await p.waitForFunction(async () => !!navigator.serviceWorker.controller && !!(await caches.match('datenschutz.html')), null, { timeout: 30000 });
  await p.goto(BASIS + 'datenschutz.html'); ok(/Verantwortlich/.test(await p.textContent('main')), 'Mit Offline-Hilfe kommt die Datenschutzseite, nicht die App'); await p.goto(BASIS); ok(!!(await p.waitForSelector(k('start-leer'))), 'Danach startet die App normal');
  await ctx.setOffline(true); await p.goto(BASIS + 'datenschutz.html'); ok(/Verantwortlich/.test(await p.textContent('main')), 'Datenschutzseite auch ohne Netz'); await p.goto(BASIS); ok(!!(await p.waitForSelector(k('start-leer'))), 'App auch ohne Netz'); ok(!fehler.length, 'keine Fehler ' + fehler.join(' | ')); await ctx.close();
}
server.listen(PORT, async () => { const b = await chromium.launch();
  await Promise.all([zustimmungen, meldenBlockieren, freundesDaten, kontoWeg, loeschSeite, webseiten].map((t) => t(b).catch((e) => ok(false, t.name + ': ' + e.message.split('\n').slice(0, 4).join(' ')))));
  await b.close(); server.close(); console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Schutz: alles ok'); process.exit(fehlerZahl ? 1 : 0); });
