// Abgleich zwischen Geräten (ab 3.191): drei Geräte mit einem erfundenen Konto tun zufällig alles durcheinander (eintragen, ändern, löschen, Monat wechseln,
// Plan, Einstellungen, ohne Netz, abgebrochenes Hochladen, falsche Uhr, App schließen, Abmelden, alte Sicherung laden). Am Ende müssen alle Geräte, die Cloud
// und ein neues Gerät gleich sein, kein Eintrag darf fehlen, und keine Fassung darf gewinnen, auf der schon eine andere aufbaute (gelöscht bleibt also gelöscht).
// Aufruf nach python3 bauen.py: node tests/abgleich_test.js [Läufe] [Startzahl]   (Standard 4 Läufe; läuft in gym_test mit)
//   ABGLEICH_SEITE=<Ordner>   andere gebaute Seite prüfen, zum Beispiel eine alte Fassung
//   ABGLEICH_ALT=<Ordner>     das dritte Gerät hat eine ältere App-Version (dann zählt nur: nichts fehlt, alle sind gleich)
//   ABGLEICH_EMULATOR=1       mit echtem Firebase-Paket gegen den lokalen Emulator (Aufruf wie in tests/freunde_test.js, langsamer: ABGLEICH_SCHRITTE=60)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const SEITE = process.env.ABGLEICH_SEITE || path.join(__dirname, '..', 'website'), ALT = process.env.ABGLEICH_ALT, EMU = !!process.env.ABGLEICH_EMULATOR;
const LAEUFE = +process.argv[2] || 4, START = +process.argv[3] || 1, SCHRITTE = +process.env.ABGLEICH_SCHRITTE || 160;
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp' };
// Die Seite bekommt für den Test eine Tür zu den Funktionen der App (window.__ev)
const dienen = (wurzel) => new Promise((fertig) => { const s = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(wurzel, f);
  if (!p.startsWith(wurzel) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' });
  if (f !== '/index.html') return fs.createReadStream(p).pipe(r);
  let h = fs.readFileSync(p, 'utf8'); if (EMU) h = h.replace('FB.auth = au.getAuth(FB.app); FB.db = fs.getFirestore(FB.app);', (x) => x + ' au.connectAuthEmulator(FB.auth, "http://127.0.0.1:9099", { disableWarnings: true }); fs.connectFirestoreEmulator(FB.db, "127.0.0.1", 8085);');
  const i = h.lastIndexOf('})();\n</script>'); r.end(h.slice(0, i) + 'window.__ev = (c) => eval(c);\n' + h.slice(i)); }); s.listen(0, () => fertig(s)); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; };
const zufall = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sortiert = (x) => (Array.isArray(x) ? x.map(sortiert) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortiert(x[k])])) : x);

// ---------- Nachgebaute Cloud: Dokumente mit Fassungsnummer. Transaktionen scheitern wie bei Firestore, wenn sich ein gelesenes Dokument geändert hat. ----------
function neueCloud(z) {
  const D = new Map(), C = { D, netz: {}, abbruch: 0, zahl: { lesen: 0, schreiben: 0 } };
  const warte = () => new Promise((f) => setTimeout(f, z() * 4));
  const dahin = (g) => { if (C.netz[g] === false) throw Object.assign(new Error('client is offline'), { code: 'unavailable' }); };
  const setzen = (pfad, v, felder) => { const alt = D.get(pfad), d = felder ? (alt ? JSON.parse(alt.d) : {}) : {};
    if (!felder) Object.assign(d, v); else for (const f of felder) { let a = d, b = v; for (const s of f.slice(0, -1)) { a = a[s] = a[s] && typeof a[s] === 'object' ? a[s] : {}; b = b[s]; } const s = f[f.length - 1]; if (b === undefined || !(s in b)) delete a[s]; else a[s] = b[s]; }
    D.set(pfad, { d: JSON.stringify(d), v: ((alt && alt.v) || C.nr || 0) + 1 }); C.nr = Math.max(C.nr || 0, D.get(pfad).v); };
  C.lesen = async (g, pfad) => { await warte(); dahin(g); C.zahl.lesen++; const d = D.get(pfad); return d ? { d: d.d, v: d.v } : null; };
  C.liste = async (g, vor, von, bis) => { await warte(); dahin(g); return [...D].filter(([p]) => p.startsWith(vor + '/') && p.slice(vor.length + 1) >= von && p.slice(vor.length + 1) < bis).map(([p, d]) => [p.slice(vor.length + 1), d.d]); };
  C.schreiben = async (g, gelesen, tun) => { await warte(); dahin(g); const kaputt = z() < C.abbruch ? (z() < 0.5 ? 1 : 2) : 0;
    if (kaputt === 1) throw Object.assign(new Error('abgebrochen'), { code: 'unavailable' });
    for (const [p, v] of gelesen) if ((D.get(p) || { v: 0 }).v !== v) return false;
    for (const [art, p, v, f] of tun) { C.zahl.schreiben++; if (art === 'weg') D.delete(p); else setzen(p, JSON.parse(v), f); }
    if (kaputt === 2) throw Object.assign(new Error('Antwort verloren'), { code: 'unavailable' }); return true; };
  return C;
}
const imBrowser = () => { // Firestore-Ersatz in der Seite
  const K = window.__kb, fehler = (e) => { throw Object.assign(new Error(String(e.message || e)), { code: /offline|abgebrochen|verloren/.test(String(e.message || e)) ? 'unavailable' : 'aborted' }); };
  const ruf = (n, ...a) => window[n](...a).catch(fehler), snap = (d) => ({ exists: () => !!d, data: () => (d ? JSON.parse(d.d) : undefined) }), leer = { docs: [], forEach() {} };
  class FieldPath { constructor(...t) { this.t = t; } }
  const felder = (o) => (o && o.mergeFields ? o.mergeFields.map((f) => (f instanceof FieldPath ? f.t : f.split('.'))) : null), roh = (v) => JSON.stringify(v);
  K.S.db.einst.gesundOk = K.S.db.einst.gesundOk || 1; // ab 3.256: ohne Zustimmung bliebe das Gewicht hier (tests/gesund_test.js)
  K.FB.db = {}; K.FB.fs = { FieldPath, doc: (db, ...t) => ({ pfad: t.join('/') }), collection: (db, ...t) => ({ vor: t.join('/') }), documentId: () => '__name__', where: (f, op, w) => ({ f, op, w }), orderBy: () => ({}), limit: () => ({}), arrayUnion: (x) => [x], arrayRemove: () => [],
    query: (c, ...teile) => ({ ...c, teile }), getDocs: async (q) => { const t = (q.teile || []).filter((x) => x.f === '__name__'); if (t.length !== 2) return leer; const l = await ruf('cListe', q.vor, t[0].w, t[1].w); return { docs: l.map(([id, d]) => ({ id, exists: () => true, data: () => JSON.parse(d) })) }; },
    getDoc: async (r) => snap(await ruf('cLesen', r.pfad)), setDoc: async (r, v, o) => { await ruf('cSchreiben', [], [['neu', r.pfad, roh(v), felder(o)]]); }, updateDoc: async () => {}, deleteDoc: async (r) => { await ruf('cSchreiben', [], [['weg', r.pfad]]); },
    runTransaction: async (db, tun) => { for (let i = 0; i < 5; i++) { const gelesen = [], w = [];
      const erg = await tun({ get: async (r) => { const d = await ruf('cLesen', r.pfad); gelesen.push([r.pfad, d ? d.v : 0]); return snap(d); }, set: (r, v, o) => { w.push(['neu', r.pfad, roh(v), felder(o)]); }, delete: (r) => { w.push(['weg', r.pfad]); } });
      if (!w.length || await ruf('cSchreiben', gelesen, w)) return erg; } throw Object.assign(new Error('zu viele Versuche'), { code: 'aborted' }); } };
};
// Handlungen im Browser. Jede gibt zurück, welche Einträge sie von welcher Fassung auf welche gebracht hat.
const handeln = (art, w, z1, z2) => window.__ev('(' + function (art, w, z1, z2) {
  const FELDER = ['trainings', 'vorlagen', 'uebungen', 'koerper', 'notizen', 'essen'], E = () => S.db.einst;
  const fassung = (x) => (x == null ? null : x.weg ? 'weg:' + x.t : x.w || x.text || x.name || 't' + x.t);
  const bild = () => { const b = {}; for (const f of FELDER) for (const [id, x] of Object.entries(S.db[f] || {})) b[f + '/' + id] = fassung(x);
    b.plan = S.db.plan ? (S.db.plan.weg ? 'weg:' + S.db.plan.id : S.db.plan.w) : null; for (const k of ['z0', 'z1', 'z2']) if (E()[k] != null) b['einst/' + k] = E()[k]; for (const [k, v] of Object.entries(E().ziele || {})) b['ziele/' + k] = v; return b; };
  if (art === 'bild') return bild();
  const vorher = bild(), eins = (f, alleAuch) => { const l = Object.values(S.db[f] || {}).filter((x) => x && (alleAuch || !x.weg) && !/^v-/.test(x.id)); return l.length ? l[Math.floor(z1 * l.length)] : null; };
  const mon = new Date(new Date().getFullYear(), new Date().getMonth() - Math.floor(z2 * 4), 3 + Math.floor(z1 * 20), 18).getTime(); let x;
  if (art === 'tr-neu') { S.db.trainings[w] = { id: w, w, name: w, start: mon, ende: mon + 36e5, t: jetzt(), uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }] }] }; sichern('t-' + monatVon(mon)); }
  else if (art === 'tr-edit' && (x = eins('trainings'))) { x.w = x.name = w; trEditSpeichern(x); }
  else if (art === 'tr-monat' && (x = eins('trainings'))) { const alt = monatVon(x.start); x.w = x.name = w; x.start = mon; trEditSpeichern(x, alt); }
  else if (art === 'tr-weg' && (x = eins('trainings'))) trainingLoeschen(x.id);
  else if (art === 'v-neu') { S.db.vorlagen[w] = { id: w, w, name: w, t: jetzt(), uebungen: [] }; sichern(); }
  else if (art === 'v-edit' && (x = eins('vorlagen'))) { x.w = x.name = w; x.t = jetzt(); sichern(); }
  else if (art === 'v-weg' && (x = eins('vorlagen'))) { S.db.vorlagen[x.id] = { id: x.id, weg: true, t: jetzt() }; sichern(); }
  else if (art === 'u-neu') { S.db.uebungen['eigen-' + w] = { id: 'eigen-' + w, w, name: w, gruppe: 'Brust', geraet: 'ma', eigen: true, t: jetzt() }; sichern(); }
  else if (art === 'u-weg' && (x = eins('uebungen'))) { S.db.uebungen[x.id] = { id: x.id, weg: true, t: jetzt() }; sichern(); }
  else if (art === 'kg') { const id = 'kg-2026-01-0' + (1 + Math.floor(z1 * 9)); S.db.koerper[id] = { id, w, t: jetzt(), datum: mon, kg: 80 }; sichern(); }
  else if (art === 'kg-weg' && (x = eins('koerper'))) koerperWeg(x.id);
  else if (art === 'notiz') notizSetzen(['kniebeugen', 'bankdruecken', 'latziehen'][Math.floor(z1 * 3)], w);
  else if (art === 'essen') { S.db.essen[w] = { id: w, w, t: jetzt(), zeit: mon, art: 'snack', notiz: w }; sichern('essen'); }
  else if (art === 'essen-edit' && (x = eins('essen'))) { S.db.essen[x.id] = { id: x.id, w, t: jetzt(), zeit: x.zeit, art: 'snack', notiz: w }; sichern('essen'); }
  else if (art === 'essen-weg' && (x = eins('essen'))) essenLoeschen(x.id);
  else if (art === 'einst') { E()['z' + Math.floor(z1 * 3)] = w; E().t = jetzt(); sichern(); }
  else if (art === 'ziel') { E().ziele = { ...(E().ziele || {}), ['u' + Math.floor(z1 * 4)]: w }; E().t = jetzt(); sichern(); }
  else if (art === 'plan-neu') { S.db.plan = { id: 'plan-' + neueId(), w, name: w, t: jetzt(), tage: ['x', 'y'], naechster: 0 }; sichern(); }
  else if (art === 'plan-dran' && S.db.plan && !S.db.plan.weg) { S.db.plan.naechster = 1; S.db.plan.w = w; S.db.plan.t = jetzt(); sichern(); }
  else if (art === 'plan-ende' && S.db.plan && !S.db.plan.weg) { S.db.plan = { id: S.db.plan.id, weg: true, t: jetzt() }; sichern(); }
  else if (art === 'merken') { window.__sicherung = JSON.stringify(S.db); return []; }
  else if (art === 'sicherung' && window.__sicherung) { sicherungLaden({ text: async () => window.__sicherung }); return []; }
  clearTimeout(S.syncUhr); const nachher = bild(), aus = []; for (const k of Object.keys(nachher)) if (nachher[k] !== vorher[k]) aus.push([k, vorher[k] == null ? null : vorher[k], nachher[k]]); return aus;
}.toString() + ')(' + [art, w, z1, z2].map((x) => JSON.stringify(x)).join(',') + ')');
const ARTEN = [['tr-neu', 5], ['tr-edit', 5], ['tr-monat', 2], ['tr-weg', 2], ['v-neu', 2], ['v-edit', 4], ['v-weg', 1], ['u-neu', 1], ['u-weg', 1], ['kg', 4], ['kg-weg', 2], ['notiz', 3], ['essen', 4], ['essen-edit', 3], ['essen-weg', 2], ['einst', 5], ['ziel', 4], ['plan-neu', 1], ['plan-dran', 3], ['plan-ende', 0.5], ['merken', 0.7], ['sicherung', 0.7]];
const SYNC = [['hochladen', 14], ['abgleich', 9], ['beides', 3], ['netz', 5], ['zu', 1.2], ['abmelden', 1.2], ['uhr', 1.5]];
const wahl = (z, l) => { let n = z() * l.reduce((a, x) => a + x[1], 0); for (const [k, g] of l) if ((n -= g) < 0) return k; return l[0][0]; };

async function lauf(browser, urls, saat) {
  const z = zufall(saat), C = neueCloud(z), geraete = [], fehler = [], kinder = new Map(), alle = new Set(), protokoll = []; let nr = 0;
  const bereit = async (g) => { await g.p.goto(g.url); await g.p.waitForFunction(() => window.__kb && window.__kb.zeige && window.__ev).catch(async (e) => { throw new Error('Lauf ' + saat + ', Gerät ' + g.nr + ': App startet nicht. ' + fehler.join(' | ') + ' ' + await g.p.evaluate(() => document.readyState + ' ' + document.body.innerText.slice(0, 200)).catch((x) => x.message) + ' ' + e.message); }); await uhr(g); if (EMU) await g.p.evaluate(() => { window.__kb.S.freunde = { t: Date.now() + 1e12, liste: [] }; return window.__ev('fbLaden()').then(() => 0); }); else await g.p.evaluate(imBrowser); if (g.drin) await an(g); };
  const uhr = (g) => g.p.evaluate((v) => { window.__uhr = window.__uhr || Date.now; const u = window.__uhr; Date.now = () => u.call(Date) + v; }, g.versatz);
  const an = (g) => { g.drin = true; if (EMU) return g.p.evaluate(async (n) => { const { FB, S } = window.__kb; await FB.auth.authStateReady(); if (!FB.auth.currentUser) await FB.au.signInWithCredential(FB.auth, FB.au.GoogleAuthProvider.credential(JSON.stringify({ sub: n, email: n + '@example.test', email_verified: true, name: 'Test' })));
    for (let i = 0; i < 300 && (!S.nutzer || S.sync === 'laeuft'); i++) await new Promise((f) => setTimeout(f, 50)); clearTimeout(S.syncUhr); }, 'lauf-' + process.pid + '-' + saat); return g.p.evaluate(async () => { const S = window.__kb.S; S.freunde = { t: Date.now() + 1e12, liste: [] }; S.nutzer = { uid: 'test', displayName: 'Test' }; localStorage.setItem('kb-angemeldet', JSON.stringify({ uid: 'test', displayName: 'Test' })); await window.__kb.abgleich(); clearTimeout(S.syncUhr); }); };
  const aus = (g) => { g.drin = false; if (EMU) return g.p.evaluate(async () => { await window.__kb.FB.au.signOut(window.__kb.FB.auth); for (let i = 0; i < 100 && window.__kb.S.nutzer; i++) await new Promise((f) => setTimeout(f, 20)); }); return g.p.evaluate(() => window.__ev('S.nutzer = null; S.sync = "aus"; ls.set("kb-angemeldet", false); if (typeof abgemeldet === "function") abgemeldet(); else { for (const k of ["kb-feed", "kb-freunde", "kb-mt", "kb-offen", "kb-schutz"]) ls.del(k); S.mt = {}; }')); };
  const neu = async (versatz, url) => { const g = { nr: geraete.length, versatz, url }, ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Europe/Berlin' }); g.ctx = ctx;
    await ctx.addInitScript(() => { window.__kb_test = true; }); await ctx.route(EMU ? /\.webp|studien\.json/ : /\/firebase\/|\.webp|studien\.json/, (r) => r.abort());
    if (EMU) { await ctx.route('**/cloud.json', (r) => r.fulfill({ json: { apiKey: 'fake-key', projectId: 'demo-kraftbuch', authDomain: 'demo-kraftbuch.firebaseapp.com', appId: '1:1:web:1' } }));
      await ctx.route(/127\.0\.0\.1:8085/, async (r) => { if (C.netz[g.nr] === false) return r.abort(); if (/:commit/.test(r.request().url()) && r.request().method() === 'POST' && z() < C.abbruch) { if (z() < 0.5) await r.fetch().catch(() => {}); return r.abort(); } return r.continue(); }); } // halb: angekommen, aber die Antwort geht verloren
    await ctx.exposeFunction('cLesen', (p) => C.lesen(g.nr, p)); await ctx.exposeFunction('cListe', (...a) => C.liste(g.nr, ...a)); await ctx.exposeFunction('cSchreiben', (a, b) => C.schreiben(g.nr, a, b));
    g.p = await ctx.newPage(); g.p.on('pageerror', (e) => fehler.push(e.message)); geraete.push(g); await bereit(g); return g; };
  await neu(0, urls[0]); await neu(z() < 0.5 ? 0 : 3 * 36e5, urls[0]); await neu(z() < 0.5 ? 0 : -2 * 864e5, urls[1]);
  const tu = async (g) => {
    if (z() < 0.62) { const art = wahl(z, ARTEN), w = 'w' + ++nr; const a = await g.p.evaluate(handeln_, [art, w, z(), z()]); protokoll.push([g.nr, art, ...a.map((x) => x.join(' '))].join(' · '));
      for (const [k, von, nach] of a) { alle.add(k); if (von != null && nach !== von) { const s = kinder.get(k + '|' + von) || new Set(); s.add(nach); kinder.set(k + '|' + von, s); } } return; }
    const s = wahl(z, SYNC); protokoll.push(g.nr + ' · ' + s + (s === 'netz' ? ' ' + (C.netz[g.nr] === false ? 'an' : 'aus') : ''));
    if (s === 'hochladen') await g.p.evaluate(() => window.__ev('clearTimeout(S.syncUhr), hochladen()')); else if (s === 'abgleich') await g.p.evaluate(() => window.__kb.abgleich());
    else if (s === 'beides') await g.p.evaluate(() => Promise.all([window.__kb.abgleich(), window.__ev('hochladen()')]));
    else if (s === 'netz') C.netz[g.nr] = C.netz[g.nr] === false; else if (s === 'uhr') { g.versatz = [0, 36e5, -36e5, 5 * 864e5, -30 * 864e5][Math.floor(z() * 5)]; await uhr(g); }
    else if (s === 'zu') { if (z() < 0.5) g.p.evaluate(() => { window.__kb.abgleich(); }).catch(() => {}); await bereit(g); } // mitten im Abgleich geschlossen
    else if (s === 'abmelden') { if (g.drin) await aus(g); else await an(g); } };
  await geraete[0].p.evaluate(() => 0); await an(geraete[0]); await an(geraete[1]); // das dritte trägt erst etwas ein und meldet sich später an
  C.abbruch = saat % 3 ? 0.08 : 0.4; // jeder dritte Lauf mit sehr schlechtem Netz (ab 3.216)
  for (let i = 0; i < SCHRITTE; i++) { const g = geraete.slice().sort(() => z() - 0.5).slice(0, z() < 0.3 ? 2 : 1); await Promise.all(g.map(tu)); }
  // Alle wieder am Netz und angemeldet
  C.netz = {}; C.abbruch = 0; for (const g of geraete) if (!g.drin) await an(g);
  for (let r = 0; r < 3; r++) for (const g of geraete) { await g.p.waitForFunction(() => window.__kb.S.sync !== 'laeuft'); await g.p.evaluate(async () => { await window.__kb.abgleich(); clearTimeout(window.__kb.S.syncUhr); }); }
  const frisch = await neu(0, urls[0]); await an(frisch);
  const zustand = (g) => g.p.evaluate(() => JSON.stringify(window.__ev('(() => { const { trainings, vorlagen, uebungen, koerper, notizen, essen, plan, einst } = S.db, { t, feedFilter, neuGesehen, ...e } = einst; return { trainings, vorlagen, uebungen, koerper, notizen, essen, plan, einst: e }; })()')));
  const staende = []; for (const g of geraete) staende.push(sortiert(JSON.parse(await zustand(g)))); const bild = await frisch.p.evaluate(handeln_, ['bild', '', 0, 0]);
  const meld = []; for (const f of Object.keys(staende[0])) for (let i = 1; i < staende.length; i++) if (JSON.stringify(staende[i][f]) !== JSON.stringify(staende[0][f])) {
    const ab = Object.keys({ ...staende[0][f], ...staende[i][f] }).filter((k) => JSON.stringify((staende[0][f] || {})[k]) !== JSON.stringify((staende[i][f] || {})[k])); meld.push([i === 3 ? "neues Gerät anders" : "Geräte verschieden", f + " " + ab.slice(0, 4).join(",") + (process.env.ABGLEICH_LOG ? " " + JSON.stringify(staende.map((s) => (s[f] || {})[ab[0]])) : "")]); }
  const fehlt = [...alle].filter((k) => bild[k] == null); if (fehlt.length) meld.push(['Eintrag fehlt', fehlt.length + ' ' + fehlt.slice(0, 5).join(', ')]);
  if (!ALT) { const alt = [...alle].filter((k) => bild[k] != null && kinder.has(k + '|' + bild[k])); if (alt.length) meld.push(['alte Fassung gewinnt', alt.length + ' ' + alt.slice(0, 5).map((k) => k + ' = ' + bild[k] + ', danach ' + [...kinder.get(k + '|' + bild[k])].join('/')).join('; ')]); }
  if (fehler.length) meld.push(['Skriptfehler', [...new Set(fehler)].slice(0, 3).join(' | ')]);
  for (const g of geraete) await g.ctx.close(); return { meld, protokoll, C, eintraege: alle.size };
}
// Einzelne Fälle, die der Zufall selten trifft
async function faelle(browser, url) {
  const C = neueCloud(() => 0.5), F = 'nutzer/test/daten/gym-', roh = (n) => { const d = C.D.get(F + n); return d ? JSON.parse(d.d) : null; }; let nr = 0;
  const seite = async (ctx) => { const g = nr++, p = await ctx.newPage(); p.on('pageerror', (e) => ok(false, 'Skriptfehler: ' + e.message)); await p.route(/\/firebase\/|\.webp|studien\.json/, (r) => r.abort());
    await p.exposeFunction('cLesen', (x) => C.lesen(g, x)); await p.exposeFunction('cListe', (...a) => C.liste(g, ...a)); await p.exposeFunction('cSchreiben', (a, b) => C.schreiben(g, a, b));
    await p.addInitScript(() => { window.__kb_test = true; }); await p.goto(url); await p.waitForFunction(() => window.__kb && window.__ev); await p.evaluate(imBrowser); p.nr = g; return p; };
  const kontext = () => browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), an = (p) => p.evaluate(async () => { const S = window.__kb.S; S.freunde = { t: Date.now() + 1e12, liste: [] }; S.nutzer = { uid: 'test', displayName: 'Test' }; localStorage.setItem('kb-angemeldet', JSON.stringify({ uid: 'test' })); await window.__kb.abgleich(); return S.sync; });
  const ev = (p, code) => p.evaluate((c) => window.__ev(c), code), hoch = (p) => ev(p, 'clearTimeout(S.syncUhr), hochladen().then(() => S.sync)');

  // Neues Handy: erster Abgleich bricht ab, danach wird etwas eingetragen. Früher überschrieb das Plan, Einstellungen und die Liste der Monate.
  const a = await seite(await kontext()); await an(a);
  await ev(a, `S.db.trainings.alt = { id: 'alt', name: 'alt', start: Date.now() - 200 * 864e5, ende: Date.now(), t: Date.now(), uebungen: [] }; S.db.plan = { id: 'plan-' + neueId(), t: Date.now(), name: 'Mein Plan', tage: [], naechster: 0 }; S.db.einst.fav = { bankdruecken: true }; S.db.einst.t = Date.now(); sichern()`); await hoch(a);
  const b = await seite(await kontext()); await ev(b, `S.db.einst.niveau = 'w'; S.db.einst.t = jetzt(); sichern()`); C.netz[b.nr] = false; ok(await an(b) === 'fehler', 'Neues Handy ohne Netz: Abgleich meldet den Fehlschlag, nicht „Gesichert“');
  await ev(b, 'gewichtEintragen("82")'); C.netz[b.nr] = true; await hoch(b);
  ok(await ev(b, '!!S.db.trainings.alt && S.db.plan.name === "Mein Plan" && S.db.einst.fav.bankdruecken && S.db.einst.niveau === "w"'), 'Danach sind Training, Plan und Favoriten da, die neue Angabe bleibt');
  const st = roh('stamm'); ok(st.plan && st.plan.name === 'Mein Plan' && st.einst.fav.bankdruecken && st.einst.niveau === 'w' && st.monate.length === 1, 'In der Cloud wurde nichts überschrieben');

  // ab 3.216: Beim Hochladen geht nur die Antwort verloren, der Stand ist oben. Früher hielt das Gerät ihn danach für noch nicht gesehen: Es schob seinen
  // alten Wert über die neuere Änderung des anderen Geräts oder nahm statt der eigenen neuen Einstellung die eigene alte zurück.
  { const setz = (p, k, v) => ev(p, `S.db.einst.ziele = { ...(S.db.einst.ziele || {}), ${k}: ${v} }, S.db.einst.t = jetzt(), sichern(), clearTimeout(S.syncUhr), 0`), echt = C.schreiben, ziele = (p) => ev(p, 'S.db.einst.ziele');
    const verloren = async (tun) => { C.schreiben = async (...x) => { await echt(...x); throw new Error('Antwort verloren'); }; try { await tun(); } finally { C.schreiben = echt; } };
    await setz(a, 'bank', 100); await hoch(a); await ev(b, 'abgleich()');
    await verloren(async () => { await setz(b, 'bank', 70); ok(await hoch(b) === 'fehler' && roh('stamm').einst.ziele.bank === 70, 'Antwort verloren: Einstellung ist oben, das Gerät weiß es nicht'); });
    await ev(a, 'abgleich()'); await setz(a, 'bank', 84); await hoch(a); await a.waitForTimeout(5); await setz(b, 'knie', 1); await ev(b, 'abgleich()'); await ev(a, 'abgleich()');
    for (const [p, wer] of [[a, 'erstes'], [b, 'zweites']]) { const x = await ziele(p); ok(x.bank === 84 && x.knie === 1, 'Danach gewinnt die neuere Änderung des anderen Geräts: ' + wer + ' Gerät ' + JSON.stringify(x)); }
    await verloren(async () => { await setz(b, 'bank', 71); await hoch(b); }); await setz(b, 'bank', 90); await ev(a, 'abgleich()'); await a.waitForTimeout(5); await setz(a, 'knie', 2); await hoch(a); await ev(b, 'abgleich()'); await ev(a, 'abgleich()');
    ok((await ziele(b)).bank === 90 && (await ziele(a)).bank === 90 && (await ziele(b)).knie === 2, 'Die eigene neue Einstellung wird nicht auf die eigene alte zurückgesetzt');
    // App zu, bevor die Antwort da ist. An und aus: Der andere stellt genau auf den Wert davor zurück.
    await setz(b, 'an', 0); await hoch(b); await ev(a, 'abgleich()'); await setz(b, 'an', 1);
    C.schreiben = async (...x) => { await echt(...x); return new Promise(() => {}); }; await ev(b, 'void hochladen()'); for (let i = 0; i < 100 && roh('stamm').einst.ziele.an !== 1; i++) await b.waitForTimeout(20); C.schreiben = echt;
    await b.reload(); await b.waitForFunction(() => window.__kb && window.__ev); await ev(a, 'abgleich()'); await setz(a, 'an', 0); await hoch(a); await b.evaluate(imBrowser); await an(b); await ev(a, 'abgleich()');
    ok((await ziele(a)).an === 0 && (await ziele(b)).an === 0, 'App vor der Antwort geschlossen: Zurückstellen auf dem anderen Gerät bleibt'); }

  // Vorlage offen, während die neuere Fassung vom anderen Gerät ankommt: Weiterschreiben geht nicht ins Leere
  await ev(a, `S.db.vorlagen.vv = { id: 'vv', name: 'Eins', t: jetzt(), uebungen: [{ u: 'bankdruecken', saetze: 3, ziel: 8 }] }; sichern()`); await hoch(a); await ev(b, 'abgleich()');
  await ev(b, 'zeige("vorlage", { id: "vv" }), window.__v = S.db.vorlagen.vv, 0'); await ev(a, 'S.db.vorlagen.vv.uebungen[0].ziel = 12, S.db.vorlagen.vv.t = jetzt(), sichern()'); await hoch(a); await ev(b, 'abgleich()');
  ok(await ev(b, 'window.__v === S.db.vorlagen.vv && window.__v.uebungen[0].ziel === 12'), 'Offene Vorlage bekommt die neuere Fassung ins selbe Formular');

  // Foto einer Mahlzeit: ohne Netz gelöscht, später auch online weg; ersetzt, dann lädt das andere Gerät das neue
  const bild = (x) => 'data:image/jpeg;base64,' + x; await ev(a, `essenSpeichern({ id: 'm1', notiz: 'Brot', bild: '${bild('AAAA')}' }), essenSpeichern({ id: 'm2', notiz: 'Reis', bild: '${bild('CCCC')}' })`); await a.waitForFunction(() => window.__kb.S.db.essen.m1 && window.__kb.S.db.essen.m2); await hoch(a); await ev(b, 'abgleich()');
  ok(await ev(b, 'fotoDaten("m1")') === bild('AAAA') && !!roh('foto-m2'), 'Foto kommt auf dem zweiten Gerät an');
  await ev(a, `essenSpeichern({ id: 'm1', notiz: 'Brot', bild: '${bild('BBBB')}', bildVorher: '${bild('AAAA')}' })`); C.netz[a.nr] = false; await ev(a, 'essenLoeschen("m2"), hinweisWeg()'); await hoch(a); /* ab 3.220: erst wenn „Rückgängig“ weg ist */ ok(!!roh('foto-m2'), 'Ohne Netz bleibt das gelöschte Foto erst einmal liegen');
  C.netz[a.nr] = true; await hoch(a); ok(!roh('foto-m2') && roh('essen').essen.m2.weg, 'Mit Netz wird es online nachgelöscht'); await ev(b, 'abgleich()'); await b.waitForTimeout(50);
  ok(await ev(b, 'fotoDaten("m1")') === bild('BBBB'), 'Ersetztes Foto wird auf dem zweiten Gerät neu geladen');

  // Ein zu großes Dokument hält die anderen nicht auf
  const echt = C.schreiben; C.schreiben = async (g, l, t) => { if (t.some((x) => x[1].endsWith('gym-essen'))) throw new Error('invalid'); return echt(g, l, t); };
  await a.evaluate(() => { const f = window.__kb.FB.fs, r = f.runTransaction; f.runTransaction = (...x) => r(...x).catch((e) => { throw Object.assign(e, { code: 'invalid-argument' }); }); });
  await ev(a, `S.db.essen.m3 = { id: 'm3', t: jetzt(), zeit: jetzt(), art: 'snack' }, sichern(), gewichtEintragen('83')`); ok(await hoch(a) === 'fehler' && Object.values(roh('stamm').koerper).some((e) => e.kg === 83) && JSON.parse(await a.evaluate(() => localStorage.getItem('kb-offen'))).join() === 'essen', 'Geht ein Dokument nicht, kommt der Rest trotzdem hoch, und es bleibt vorgemerkt'); C.schreiben = echt;

  // ab 3.203: alten Plan zurückholen kommt auf dem zweiten Gerät an, und dieses nimmt nicht den ersetzten zurück
  await ev(a, `S.db.plan = null; S.planSanft = false; planUebernehmen(planErstellen({ ...PLAN_STANDARD })); S.db.vorlagen[S.db.plan.tage[0]].uebungen[0].saetze = 5; S.db.vorlagen[S.db.plan.tage[0]].t = jetzt(); sichern()`); await hoch(a);
  const erster = await ev(a, 'S.db.plan.id'); await ev(a, `planUebernehmen(planErstellen({ ...PLAN_STANDARD, tage: 4 }))`); await hoch(a); await ev(b, 'abgleich()');
  ok(await ev(b, 'S.db.plan.vorher.tage.length === 3 && S.db.plan.tage.length === 4'), 'Neuer Plan samt altem kommt auf dem zweiten Gerät an');
  await ev(a, 'planZurueckholen()'); await hoch(a); await ev(b, 'abgleich()'); await hoch(b); await ev(a, 'abgleich()');
  for (const [g, wer] of [[a, 'erstes'], [b, 'zweites']]) ok(await ev(g, `S.db.plan.id === '${erster}' && S.db.plan.tage.every((id) => S.db.vorlagen[id] && !S.db.vorlagen[id].weg) && S.db.vorlagen[S.db.plan.tage[0]].uebungen[0].saetze === 5`), 'Zurückgeholter Plan bleibt: ' + wer + ' Gerät');

  // Zwei Fenster im selben Browser ohne Konto
  const k = await kontext(), x = await seite(k), y = await seite(k); await ev(x, 'gewichtEintragen("70")'); await y.waitForFunction(() => Object.values(window.__kb.S.db.koerper).length === 1, null, { timeout: 3000 }).catch(() => {});
  await ev(y, 'notizSetzen("bankdruecken", "eng greifen")'); const db = JSON.parse(await x.evaluate(() => localStorage.getItem('kb-db'))); ok(Object.values(db.koerper).length === 1 && db.notizen.bankdruecken, 'Zwei offene Fenster überschreiben sich nicht');
}
const handeln_ = (0, eval)('(a) => (' + handeln.toString() + ')(...a)');
(async () => {
  const server = [await dienen(SEITE)]; if (ALT) server.push(await dienen(ALT)); const urls = server.map((s) => 'http://127.0.0.1:' + s.address().port + '/'); if (!ALT) urls.push(urls[0]);
  const browser = await chromium.launch(); if (!EMU && !ALT && !process.env.ABGLEICH_SEITE) await faelle(browser, urls[0]);
  const offen = Array.from({ length: LAEUFE }, (_, i) => START + i), arten = {};
  await Promise.all([0, 1, 2].map(async () => { while (offen.length) { const s = offen.shift(), e = await lauf(browser, urls, s); for (const m of e.meld) arten[m[0]] = (arten[m[0]] || 0) + 1;
    ok(!e.meld.length, 'Lauf ' + s + ': ' + e.eintraege + ' Einträge auf drei Geräten' + (e.meld.length ? '\n         ' + e.meld.map((m) => m.join(': ')).join('\n         ') : ', alle gleich, nichts verloren') + ' (' + (EMU ? 'Emulator' : e.C.zahl.lesen + ' gelesen, ' + e.C.zahl.schreiben + ' geschrieben') + ')');
    if (e.meld.length) console.log('  Ablauf (mit derselben Startzahl nicht genau wiederholbar, die Geräte laufen gleichzeitig):\n    ' + e.protokoll.join('\n    '));
    if (e.meld.length && process.env.ABGLEICH_LOG) fs.writeFileSync(path.join(process.env.ABGLEICH_LOG, 'lauf-' + s + '.txt'), e.protokoll.join('\n')); } }));
  if (Object.keys(arten).length) console.log('Zusammen:', JSON.stringify(arten));
  await browser.close(); server.forEach((s) => s.close()); process.exit(schlecht ? 1 : 0);
})();
