/* ---------- Kraftbuch: Speichern und Abgleich zwischen Geräten (ab 3.191 neu geordnet, vorher in 10-kern.js) ----------
   In der Cloud liegen je Konto die Dokumente nutzer/<uid>/daten/gym-stamm (eigene Übungen, Vorlagen, Körperwerte, Notizen, Einstellungen, Plan, Liste der
   Monate), gym-t-JJJJ-MM (Trainings eines Monats), gym-essen und gym-foto-<id>. Aufbau unverändert, ältere App-Versionen lesen und schreiben dasselbe.
   Regeln, damit sich Geräte nichts wegnehmen (Prüfung: tests/abgleich_test.js):
   1. Hochladen heißt immer lesen, einmischen, schreiben in EINER Transaktion (austauschen). Geschrieben werden nur Einträge, die hier neuer sind.
   2. Je Eintrag gewinnt die spätere Änderungszeit t. t sinkt nie, auch wenn die Uhr falsch geht (zeitenPruefen): Wer eine Fassung gesehen hat und sie
      ändert, gewinnt gegen sie. Gleiches t mit anderem Inhalt entscheidet neuere() überall gleich. Gelöschtes bleibt als { id, weg: true, t }.
   3. Einstellungen werden Feld für Feld gemischt: S.db.abgl merkt sich den zuletzt gesehenen Stand der Cloud, alles andere ist hier geändert.
      Geht beim Hochladen nur die Antwort verloren (Funkloch, App geschlossen), ist der eigene Stand trotzdem oben. Darum bekommt jedes Hochladen eine
      Kennung (einstK im Stamm, die letzten 20) und steht vorher in S.db.abgl.wartet. Taucht sie oben auf, zählt dieser Stand als gesehen (ab 3.216).
   4. Beim Plan gewinnt der später angelegte, beim selben Plan das Beenden. Ein Haken auf dem alten Handy holt keinen alten Plan zurück.
   5. Was noch nicht oben ist, steht in kb-offen, bis es wirklich angekommen ist. */
const STAMM_FELDER = ["uebungen", "vorlagen", "koerper", "notizen"];
const monatVon = (t) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
const sauber = (x) => JSON.parse(JSON.stringify(x));
function mische(a, b) { // je Kennung gewinnt die neuere Angabe (Sicherung laden, Übernahme)
  const out = { ...a };
  for (const [id, x] of Object.entries(b || {})) if (x && (!out[id] || (x.t || 0) > (out[id].t || 0))) out[id] = x;
  return out;
}

/* Vergleichen und Mischen */
const istObjekt = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const wieGespeichert = (x) => (x === undefined || (typeof x === "number" && !isFinite(x)) ? null : x); // so macht es JSON in Listen
function gleich(a, b) { // gleicher Inhalt nach dem Speichern: Reihenfolge der Felder und Felder mit undefined zählen nicht
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return wieGespeichert(a) === wieGespeichert(b);
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => gleich(x, b[i]));
  let n = 0; for (const k in a) if (a[k] !== undefined) { n++; if (b[k] === undefined || !gleich(a[k], b[k])) return false; }
  for (const k in b) if (b[k] !== undefined) n--;
  return n === 0;
}
const geordnet = (x) => (Array.isArray(x) ? x.map(geordnet) : istObjekt(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, geordnet(x[k])])) : x);
function neuere(a, b) { // welche Fassung gilt; auf jedem Gerät dieselbe Antwort
  const d = (a.t || 0) - (b.t || 0); if (d) return d > 0 ? a : b;
  if (gleich(a, b)) return a;
  if (!a.weg !== !b.weg) return a.weg ? a : b;
  return JSON.stringify(geordnet(a)) >= JSON.stringify(geordnet(b)) ? a : b;
}
// Inhalt übernehmen, aber dasselbe Objekt behalten: Offene Eingabefelder (Vorlage, Training bearbeiten) halten es fest und schrieben sonst ins Leere.
function uebertragen(ziel, quelle) {
  if (Array.isArray(ziel)) ziel.length = quelle.length; else for (const k of Object.keys(ziel)) if (!(k in quelle)) delete ziel[k];
  for (const k of Object.keys(quelle)) { const a = ziel[k], b = quelle[k];
    if ((istObjekt(a) && istObjekt(b)) || (Array.isArray(a) && Array.isArray(b))) uebertragen(a, b); else ziel[k] = b; }
}
// Einträge aus der Cloud in S.db[feld] mischen. raus = Kennungen, die hier neuer sind oder dort fehlen; neu = hier hat sich etwas geändert.
function einmischen(feld, fremd) {
  const hier = (S.db[feld] = S.db[feld] || {}), raus = []; let neu = false; fremd = fremd || {};
  for (const [id, x] of Object.entries(fremd)) {
    if (!istObjekt(x) || !brauchbar(feld, x)) continue; // ab 3.208: Kaputtes aus der Cloud oder vom anderen Fenster nicht übernehmen
    const a = hier[id]; if (!a) { hier[id] = x; neu = true; } else if (a !== x && neuere(a, x) === x) { fotoVeraltet(feld, a, x); uebertragen(a, x); neu = true; } else continue;
    zeitGesehen(feld, id, x.t || 0);
  }
  for (const id of Object.keys(hier)) if (hier[id] && !(istObjekt(fremd[id]) && gleich(hier[id], fremd[id]))
    && !(istObjekt(fremd[id]) && !brauchbar(feld, fremd[id]) && (fremd[id].t || 0) >= (hier[id].t || 0))) raus.push(id); // eine neuere, hier unlesbare Fassung nicht überschreiben
  if (neu) trCache = { db: null, key: "", liste: [] };
  return { raus, neu };
}
function fotoVeraltet(feld, a, x) { // anderes Gerät hat das Foto einer Mahlzeit ersetzt: hier neu laden
  if (feld === "essen" && a.foto && x.foto && (x.fotoT || 0) > (a.fotoT || 0)) { FOTOS.delete(a.id); fotoIdb("del", a.id).catch(() => {}); }
}
function dreiWege(basis, hier, dort, hierNeuer) { // nur eine Seite geändert: die gilt. Beide: in Gruppen (Ziele, Favoriten …) einzeln, sonst die neuere
  const aus = {};
  for (const k of new Set([...Object.keys(hier), ...Object.keys(dort)])) {
    if (k === "t") continue; const b = basis[k], l = hier[k], r = dort[k];
    const w = gleich(l, r) || gleich(r, b) ? l : gleich(l, b) ? r : istObjekt(l) && istObjekt(r) ? dreiWege(istObjekt(b) ? b : {}, l, r, hierNeuer) : hierNeuer ? l : r;
    if (w !== undefined) aus[k] = w;
  }
  return aus;
}
// Einstellungen. Ohne gemerkten Stand (neues Gerät) zählen die Grundeinstellungen als Vorlage: Wer sich erst umsieht und dann anmeldet, behält seine alten.
function einstMischen(dort, uid, kennungen) {
  const L = S.db.einst, A = S.db.abgl && S.db.abgl.uid === uid ? S.db.abgl : null, wartet = (A && A.wartet) || [];
  if (!dort) { S.db.abgl = { uid, einst: {}, wartet }; return { raus: true, neu: false }; }
  const k = (kennungen || []).find((x) => wartet.some((w) => w.k === x)), da = k && wartet.find((w) => w.k === k); // ab 3.216: doch angekommen
  const B = da ? da.einst : A ? A.einst : null, ohneT = ({ t, ...x }) => x, hierNeuer = (L.t || 0) > (dort.t || 0);
  dort = sauber(dort); const basis = sauber(dort);
  const veraltet = B && (dort.t || 0) < (B.t || 0); // eine ältere App-Version hat einen alten Stand hochgeladen, oder die Antwort kam verspätet
  const M = veraltet ? ohneT(L) : !B && S.mt.uid === uid ? (hierNeuer ? ohneT(L) : ohneT(dort)) // schon vor 3.191 abgeglichen: einmal wie früher, die neuere ganz
    : dreiWege(B || EINST_START, L, dort, hierNeuer);
  const wieDort = gleich(einstFuerOben(M, dort), ohneT(dort)), /* ab 3.256: Gesundheitsdaten nur mit Zustimmung */ neu = !gleich(M, ohneT(L)), t = Math.max(L.t || 0, wieDort ? 0 : (dort.t || 0) + 1, dort.t || 0);
  if (neu) uebertragen(L, sauber(M)); L.t = t; zeitGesehen("einst", "", t); if (!veraltet) S.db.abgl = { uid, einst: basis, wartet: da ? [] : wartet };
  return { raus: !wieDort, neu };
}
// Vor dem Hochladen der Einstellungen: Kennung vergeben und den Stand sichern, auch falls die App vor der Antwort geschlossen wird
function einstVormerken(x, r) {
  const k = neueId(), A = S.db.abgl; A.wartet = [...(A.wartet || []), { k, einst: sauber(x.daten.einst) }].slice(-5);
  x.felder.push("einstK"); x.daten.einstK = [k, ...(Array.isArray(r.einstK) ? r.einstK : [])].slice(0, 20); dbSpeichern();
}
function planSeit(p) { // wann angelegt; steckt in der Kennung (neueId)
  const m = /^plan-([0-9a-z]{8})/.exec(p.id || ""), t = m ? parseInt(m[1], 36) : 0; return p.seit || (t > 1.6e12 && t < 2.8e12 ? t : p.t || 0);
}
function planMischen(a, b) {
  if (!a || !b) return a || b || null;
  if (a.id === b.id) return !a.weg !== !b.weg ? (a.weg ? a : b) : neuere(a, b);
  const d = planSeit(a) - planSeit(b); return d ? (d > 0 ? a : b) : neuere(a, b);
}

/* Änderungszeiten: gesehen[feld] = Kennung → zuletzt gesehenes t. Beim Speichern sieht man daran, was sich geändert hat, und hebt ein t an, das durch
   eine nachgehende Uhr kleiner geworden ist. Ergebnis: die Teile, die hochgeladen werden müssen. */
let gesehen = { db: null };
function zeitGesehen(feld, id, t) { (gesehen[feld] = gesehen[feld] || new Map()).set(id, t); }
function zeitenPruefen() {
  const dran = new Set(), erst = gesehen.db !== S.db; if (erst) gesehen = { db: S.db };
  const pruefe = (feld, id, x, teil) => { const M = (gesehen[feld] = gesehen[feld] || new Map()), alt = M.get(id); if (alt !== undefined && (x.t || 0) < alt) x.t = alt + 1 + Math.floor(Math.random() * 1000); /* gestreut, sonst wählen zwei Geräte dieselbe Zeit */ if ((x.t || 0) !== alt) { M.set(id, x.t || 0); dran.add(teil(x)); } };
  const teile = { trainings: (x) => "t-" + monatVon(x.start), essen: () => "essen" }, stamm = () => "stamm";
  for (const feld of [...STAMM_FELDER, "trainings", "essen"]) for (const [id, x] of Object.entries(S.db[feld] || {})) if (x) pruefe(feld, id, x, teile[feld] || stamm);
  if (S.db.einst) pruefe("einst", "", S.db.einst, stamm);
  const P = S.db.plan, G = gesehen.plan1; if (P) {
    if (G && (G.id === P.id ? planSeit(P) !== G.seit : planSeit(P) <= G.seit)) P.seit = G.id === P.id ? G.seit : G.seit + 1;
    gesehen.plan1 = { id: P.id, seit: planSeit(P) }; pruefe("plan", "", P, stamm); }
  return dran;
}

/* Speichern: im Browser sofort, online (wenn angemeldet) kurz danach */
function sichern(monat) {
  umziehen(); // ab 3.186: zusammengelegte Übungen, egal woher der Eintrag kommt
  rekFrisch = false; trFest = false;
  const dran = zeitenPruefen(); dbSpeichern(); ls.set("kb-aktiv", S.aktiv);
  if (!ichVorab()) return; // auch schon, bevor die Anmeldung nach dem Öffnen bestätigt ist
  for (const n of dran) S.offen.add(n); if (monat) S.offen.add(monat); offenMerken();
  if (S.nutzer && S.offen.size) { clearTimeout(S.syncUhr); S.syncUhr = setTimeout(hochladen, 1500); }
}
// ab 3.226: Beim Abhaken ändert sich nur das laufende Training. Vorher schrieb jeder Haken den ganzen Verlauf mit (bei 1200 Trainings 1,7 MB).
function aktivSichern() { if (!ls.set("kb-aktiv", S.aktiv)) sichern(); }
function dbSpeichern() { // ab 3.170: voller Speicher blieb vorher unbemerkt. Erst den Feed-Zwischenspeicher opfern, sonst auf der Startseite warnen.
  let gut = ls.set("kb-db", S.db);
  if (!gut) { ls.del("kb-feed"); ls.del("kb-komm"); gut = ls.set("kb-db", S.db); }
  S.speicherVoll = !gut; return gut;
}
// Weniger neu laden (ab 3.20, Fabian: „nicht immer alles neu laden, vieles lokal im Browser speichern“): Noch nicht hochgeladene Teile überstehen
// das Schließen der App (kb-offen). Der Stamm führt je Monat die Zeit der letzten Änderung (mt), der Browser merkt sich, welchen Stand er schon hat
// (kb-mt). Beim Abgleich lädt das Kraftbuch nur Monate, die sich woanders geändert haben, statt jedes Mal alle.
S.offen = new Set(ls.get("kb-offen", [])); S.unterwegs = new Set();
S.mt = ls.get("kb-mt", {});
function offenMerken() { ls.set("kb-offen", [...new Set([...S.offen, ...S.unterwegs])]); }
function abgemeldet() { // was zum Konto gehört, vergessen; die Trainings bleiben auf dem Gerät
  for (const k of ["kb-feed", "kb-freunde", "kb-mt", "kb-offen", "kb-schutz"]) ls.del(k);
  S.schutz = null; S.rueck = S.fotoHalt = null; FOTOS.clear(); S.feed = S.freunde = null; S.mt = {}; S.gymLetzter = null; S.offen.clear(); S.unterwegs.clear(); S.abglLauf = null; S.sync = "aus"; clearTimeout(S.syncUhr); clearTimeout(S.nochmalUhr);
}

/* Zweites Konto auf demselben Gerät (ab 3.247): Die Trainings auf dem Gerät gehören dem Konto, das zuletzt angemeldet war (kb-konto).
   „Getrennt halten“ legt sie in kb-beiseite und holt sie zurück, sobald sich das Konto wieder anmeldet. Gelöscht wird nichts. */
const KONTO_FELDER = ["trainings", "uebungen", "koerper", "essen", "notizen"];
const eigenesDa = () => !!(S.aktiv || (S.db.plan && !S.db.plan.weg) || KONTO_FELDER.some((f) => Object.values(S.db[f] || {}).some((x) => x && !x.weg)) || Object.values(S.db.vorlagen).some((v) => v && !v.weg && v.t > 1));
// Was beiseite lag, kommt dazu; was schon hier ist, gewinnt
function beiseiteDazu(p) { if (!p) return; for (const f of [...KONTO_FELDER, "vorlagen"]) S.db[f] = { ...(p.db[f] || {}), ...(S.db[f] || {}) }; S.db.plan = S.db.plan || p.db.plan; S.aktiv = S.aktiv || p.aktiv; }
// Stand unter dem Konto speichern. kb-konto zuerst, daran erkennt ein zweites Fenster den Wechsel (kontoAnderswo). p.db verlässt kb-beiseite erst,
// wenn es in kb-db steht; ist der Speicher zu voll für beides, bleibt es beiseite und kommt beim nächsten Anmelden noch einmal dazu.
function standMerken(uid, beiseite) {
  S.mt = {}; ls.del("kb-mt"); ls.set("kb-konto", uid); S.konto = ls.get("kb-konto", ""); standAuffuellen();
  const { [uid]: p, ...rest } = beiseite, gut = dbSpeichern(); ls.set("kb-aktiv", S.aktiv);
  if (!p) return; ls.set("kb-beiseite", rest); if (!gut && !dbSpeichern()) ls.set("kb-beiseite", beiseite);
}
// Anderes Konto: der bisherige Stand kommt in kb-beiseite, der des neuen Kontos hervor. false = passt nicht in den Speicher, dann bleibt alles, wie es ist.
function kontoWechseln(vorher, uid) {
  const alt = ls.get("kb-beiseite", {}), { [uid]: p, ...rest } = alt, db = S.db, aktiv = S.aktiv, sprache = db.einst.sprache; rest[vorher] = { db, aktiv };
  if (!ls.set("kb-beiseite", rest)) return false;
  ls.set("kb-konto", uid); S.db = p ? p.db : leereDb(); S.aktiv = p ? p.aktiv : null; if (!p && sprache) S.db.einst.sprache = sprache;
  if (!dbSpeichern()) { S.db = db; S.aktiv = aktiv; ls.set("kb-konto", vorher); ls.set("kb-beiseite", alt); return false; }
  standMerken(uid, rest); return true;
}
// Ein anderes Fenster hat das Konto gewechselt: Hier liegt noch der alte Stand, er würde sich mit dem neuen mischen. Darum neu laden (ab 3.251).
S.konto = ls.get("kb-konto", "");
function kontoAnderswo() {
  const k = ls.get("kb-konto", ""); if (!S.konto) S.konto = k;
  if (S.konto === k || !k) return false; if (!S.kontoAlt) { S.kontoAlt = true; location.reload(); } return true;
}
function kontoPruefen(u) {
  if (kontoAnderswo()) return false;
  const vorher = ls.get("kb-konto", "") || (S.db.abgl && S.db.abgl.uid) || "", beiseite = ls.get("kb-beiseite", {}), p = beiseite[u.uid];
  // nichts Eigenes da: ohne Frage wechseln, damit auch Einstellungen und Zustimmungen beim alten Konto bleiben (ab 3.251)
  if (vorher && vorher !== u.uid && (eigenesDa() || !kontoWechseln(vorher, u.uid))) { S.dialog = { art: "konto-wahl", u, vorher }; return false; }
  if (vorher && vorher !== u.uid) return true;
  if (p) { // leeres Gerät: der beiseitegelegte Stand kommt ganz zurück
    if (!eigenesDa()) { S.db = p.db; S.aktiv = p.aktiv; } else beiseiteDazu(p);
    standMerken(u.uid, beiseite);
  } else { ls.set("kb-konto", u.uid); S.konto = ls.get("kb-konto", ""); }
  return true;
}
function kontoWahl(D, getrennt) {
  if (kontoAnderswo()) return;
  if (!getrennt) { delete S.db.einst.gesundOk; /* die Zustimmung gilt je Konto */ const beiseite = ls.get("kb-beiseite", {}); beiseiteDazu(beiseite[D.u.uid]); standMerken(D.u.uid, beiseite); }
  else if (!kontoWechseln(D.vorher, D.u.uid)) { D.fehler = true; return render(); }
  S.dialog = null; kontoGemeldet(D.u);
}
function kontoWahlDialog(D) {
  return [h("h2", null, zwei("Anderes Google-Konto", "Different Google account")),
    h("p", null, zwei("Auf diesem Gerät liegen Trainings von einem anderen Konto. Was soll mit ihnen passieren?", "This device holds workouts from another account. What should happen to them?")),
    h("p", { class: "klein leise" }, zwei("Getrennt: Sie bleiben auf diesem Gerät und kommen wieder, sobald du dich mit dem anderen Konto anmeldest.", "Keep separate: they stay on this device and show up again when you sign in with the other account.")),
    D.fehler ? h("p", { class: "klein", role: "alert" }, zwei("Der Speicher ist voll. Sichere deine Daten und versuch es noch einmal.", "Storage is full. Back up your data and try again.")) : null,
    knopf(zwei("Getrennt halten", "Keep separate"), () => kontoWahl(D, true), "konto-getrennt", "haupt breit"),
    knopf(zwei("In dieses Konto übernehmen", "Move into this account"), () => kontoWahl(D, false), "konto-mit", "zweit breit"),
    knopf(zwei("Abbrechen", "Cancel"), () => { S.dialog = null; abmelden(); render(); }, "konto-nein", "zweit breit")];
}

/* Cloud */
const dok = (name) => FB.fs.doc(FB.db, "nutzer", S.nutzer.uid, "daten", "gym-" + name);
// Ein Eintrag als Feld für mergeFields. Mit FieldPath, weil Kennungen aus Sicherungen auch Punkte oder Schrägstriche haben können.
const feldPfad = (feld, id) => (FB.fs.FieldPath ? new FB.fs.FieldPath(feld, id) : feld + "." + id);
function nochDa(uid) { if (!S.nutzer || S.nutzer.uid !== uid || S.kontoWeg) throw Object.assign(new Error("abgemeldet"), { code: "abgemeldet" }); }
// Im Gym hängt eine Anfrage bei schlechtem Netz sonst minutenlang, und der nächste Abgleich wartete darauf. Kommt sie später doch durch, schadet das nicht.
function mitFrist(p) { let uhr; return Promise.race([p, new Promise((_, nein) => { uhr = setTimeout(() => nein(Object.assign(new Error("zu langsam"), { code: "deadline-exceeded" })), 45000); })]).finally(() => clearTimeout(uhr)); }
function netzDa() { if (navigator.onLine === false) throw Object.assign(new Error("ohne Netz"), { code: "unavailable" }); } // sicher ohne Netz: gleich sagen, statt es zehn Sekunden zu versuchen
async function lesen(name, uid) { const d = await mitFrist(FB.fs.getDoc(dok(name))); nochDa(uid); return d.exists() ? d.data() : null; }
// Lesen, einmischen, schreiben in einer Transaktion: Ändert ein anderes Gerät dazwischen etwas, fängt Firestore von vorn an.
// misch(r) mischt ein und gibt { felder, daten } zurück oder null, wenn es nichts zu schreiben gibt. Ohne Netz schlägt das fehl, statt alte Stände für später zu merken.
async function austauschen(name, uid, misch) {
  const ref = dok(name);
  await mitFrist(FB.fs.runTransaction(FB.db, async (tx) => { nochDa(uid); const d = await tx.get(ref); nochDa(uid);
    const x = misch(d.exists() ? d.data() : {}); if (x) tx.set(ref, sauber(x.daten), { mergeFields: x.felder }); }));
  nochDa(uid);
}
async function monateHolen(uid) { // alle Monats-Dokumente, auch wenn die Liste im Stamm lückenhaft ist
  const F = FB.fs; if (!F.documentId || !F.getDocs) return {};
  const s = await mitFrist(F.getDocs(F.query(F.collection(FB.db, "nutzer", uid, "daten"), F.where(F.documentId(), ">=", "gym-t-"), F.where(F.documentId(), "<", "gym-t-~")))); nochDa(uid);
  return Object.fromEntries(s.docs.map((d) => [d.id.slice(6), d.data()]));
}
const monateHier = () => [...new Set(Object.values(S.db.trainings).filter(Boolean).map((x) => monatVon(x.start)))];
// Stamm einmischen. fertigeMonate: gerade hochgeladene Monate, deren neue Zeit in mt gehört, damit andere Geräte sie laden.
function stammMischen(r, uid, fertigeMonate) {
  const felder = [], daten = {}, e = einstMischen(r.einst, uid, Array.isArray(r.einstK) ? r.einstK : []); let neu = e.neu; // zuerst: darin steht die Zustimmung zu Gesundheitsdaten (32-schutz.js)
  for (const feld of STAMM_FELDER) { const m = einmischen(feld, r[feld]); neu = neu || m.neu; if (feld === "koerper") m.raus = m.raus.filter((id) => gesundHoch(S.db.koerper[id], (r.koerper || {})[id])); if (m.raus.length) daten[feld] = {}; for (const id of m.raus) { felder.push(feldPfad(feld, id)); daten[feld][id] = S.db[feld][id]; } }
  const P = S.db.plan || null, p = planMischen(P, r.plan);
  if (p !== P) { neu = true; if (P && P.id === p.id) uebertragen(P, p); else S.db.plan = p; gesehen.plan1 = { id: p.id, seit: planSeit(p) }; zeitGesehen("plan", "", p.t || 0); }
  if (!gleich(S.db.plan || null, r.plan || null)) { if (r.plan && (S.db.plan.t || 0) <= (r.plan.t || 0)) zeitGesehen("plan", "", (S.db.plan.t = (r.plan.t || 0) + 1)); // damit ihn auch ältere App-Versionen nehmen
    felder.push("plan"); daten.plan = S.db.plan; }
  if (e.raus) { felder.push("einst"); daten.einst = einstFuerOben(S.db.einst, r.einst); }
  const monate = [...new Set([...(r.monate || []), ...monateHier()])]; if (monate.length !== (r.monate || []).length) { felder.push("monate"); daten.monate = monate; }
  const mt = { ...(r.mt || {}) }; let mtNeu = false; for (const m of fertigeMonate || []) if ((S.mt.m[m] || 0) > (mt[m] || 0)) { mt[m] = S.mt.m[m]; mtNeu = true; }
  if (mtNeu) { felder.push("mt"); daten.mt = mt; }
  if (neu) S.abglNeu = true;
  return felder.length ? { felder: ["t", ...felder], daten: { ...daten, t: jetzt() } } : null;
}
function monatMischen(m, r) { const e = einmischen("trainings", r && r.trainings); if (e.neu) S.abglNeu = true; return e.raus.filter((id) => monatVon(S.db.trainings[id].start) === m); }
const auswahl = (feld, ids) => Object.fromEntries(ids.map((id) => [id, S.db[feld][id]]));

async function abgleich() {
  if (!S.nutzer || S.kontoWeg || S.sync === "laeuft" || !FB.fs) return;
  const uid = S.nutzer.uid, lauf = (S.abglLauf = {}); clearTimeout(S.nochmalUhr); let gut = false;
  S.sync = "laeuft"; renderLeise();
  try {
    while (hochLauf) await hochLauf; nochDa(uid); netzDa();
    const r = (await lesen("stamm", uid)) || {}; if (stammMischen(r, uid)) S.offen.add("stamm");
    // Einmal am Tag alles ansehen, den aktuellen Monat immer (falls ein Gerät noch eine ältere Version ohne mt hat)
    const mt = r.mt || {}, kennt = S.mt.uid === uid, voll = !kennt || !(Math.abs(jetzt() - (S.mt.voll || 0)) < 86400000), heute = monatVon(jetzt()), bekannt = kennt ? { ...S.mt.m } : {};
    const schon = voll ? await monateHolen(uid) : {};
    for (const m of new Set([...(r.monate || []), ...Object.keys(schon), ...monateHier()])) {
      if (!voll && m !== heute && mt[m] && bekannt[m] === mt[m] && !S.offen.has("t-" + m)) continue; // unverändert seit dem letzten Abgleich
      const d = schon[m] || (await lesen("t-" + m, uid));
      if (monatMischen(m, d).length || (d && (d.t || 0) > (mt[m] || 0))) { S.offen.add("t-" + m); delete bekannt[m]; } else if (d) bekannt[m] = mt[m] || d.t || 1; // offen: hier ist etwas neuer, oder mt fehlt nach einem Abbruch
    }
    // Essen (ab 3.23): Einträge ohne Fotos in gym-essen, Fotos einzeln in gym-foto-<id> (lädt erst beim Anzeigen)
    const es = await lesen("essen", uid), em = einmischen("essen", es && es.essen); if (em.neu) S.abglNeu = true; if (em.raus.length) S.offen.add("essen");
    for (const e of lebend(S.db.essen)) if (e.foto && !fotoOben(uid).has(e.id)) S.offen.add("foto-" + e.id); // z. B. ohne Anmeldung fotografiert
    umziehen(); // ab 3.186: auch Sätze von einem Gerät mit altem Stand
    if (typeof importReparatur === "function") importReparatur(); /* ab 3.110: englische Import-Übungen auch nach dem Abgleich umziehen */
    S.mt = { uid, m: bekannt, voll: voll ? jetzt() : S.mt.voll }; S.abglNeu = false; offenMerken(); if (dbSpeichern()) ls.set("kb-mt", S.mt); // erst merken, was da ist, wenn es wirklich gespeichert ist
    gut = await hochladen(true); nochDa(uid);
    if (gut) { gymVeroeffentlichen(); // Wochenstand für Freunde (ab 3.7)
      if (!S.freunde || jetzt() - S.freunde.t > 600000) freundeLaden(); } // ab 3.178: neue Freunde sehen ältere Posts, auch wenn man den Reiter nie öffnet (feedSichtAbgleich)
  } catch (e) { if (S.abglNeu && S.abglLauf === lauf) { S.abglNeu = false; umziehen(); dbSpeichern(); } } // was schon da ist, bleibt
  if (S.abglLauf !== lauf) return; // inzwischen abgemeldet
  S.sync = gut ? "ok" : "fehler"; if (gut) S.nochmal = 0; else spaeterNochmal();
  renderLeise(); if (gut) gesundFragen(); // ab 3.256
}
// Nach einem Fehlschlag von selbst wieder versuchen, mit wachsendem Abstand, und sofort, wenn das Netz zurück ist
function spaeterNochmal() { clearTimeout(S.nochmalUhr); S.nochmal = Math.min((S.nochmal || 0) + 1, 5); S.nochmalUhr = setTimeout(() => { if (document.visibilityState === "visible") abgleich(); }, 20000 * 2 ** S.nochmal); }
window.addEventListener("online", () => { if (S.nutzer && (S.sync === "fehler" || S.offen.size)) abgleich(); });

let hochLauf = null; // immer nur eins gleichzeitig
async function hochladen(imAbgleich) {
  while (hochLauf) await hochLauf;
  if (!S.nutzer || S.kontoWeg || !FB.fs) return false;
  if (!imAbgleich && S.mt.uid !== S.nutzer.uid) return abgleich(); // neues Gerät: erst alles holen
  hochLauf = hochRunde(!!imAbgleich).catch(() => false); try { return await hochLauf; } finally { hochLauf = null; }
}
async function hochRunde(imAbgleich) {
  const uid = S.nutzer.uid, namen = [...S.offen], monate = [], fertig = new Set(); let fehler = null;
  S.offen.clear(); S.unterwegs = new Set(namen); // was währenddessen dazukommt, landet wieder in S.offen
  const wegFoto = (n) => { const e = S.db.essen[n.slice(5)]; return !!e && (!!e.weg || !e.foto); };
  const rang = (n) => (n === "stamm" ? 3 : !n.startsWith("foto-") ? 1 : wegFoto(n) ? 2 : 0); // neue Fotos vor dem Eintrag, gelöschte danach, der Stamm zuletzt, damit mt stimmt
  const tun = async (name) => {
    if (name === "essen") return austauschen(name, uid, (r) => { const m = einmischen("essen", r.essen); if (m.neu) S.abglNeu = true;
      return m.raus.length ? { felder: ["t", ...m.raus.map((id) => feldPfad("essen", id))], daten: { essen: auswahl("essen", m.raus), t: jetzt() } } : null; });
    if (name.startsWith("foto-")) { const id = name.slice(5), e = S.db.essen[id]; if (!e) return;
      const weg = wegFoto(name), b = weg ? null : await fotoIdb("get", id).catch(() => null); if (!weg && !b) return fotoObenMerken(uid, id); // nur Fotos von diesem Gerät
      nochDa(uid); const ref = dok(name); await mitFrist(FB.fs.runTransaction(FB.db, async (tx) => { nochDa(uid); if (weg) tx.delete(ref); else tx.set(ref, { bild: b, t: jetzt() }); })); nochDa(uid); return fotoObenMerken(uid, id, weg); }
    if (name === "stamm") { let oben; await austauschen(name, uid, (r) => { const x = stammMischen(r, uid, monate); if (x && x.felder.includes("einst")) einstVormerken(x, r); oben = sauber(einstFuerOben(S.db.einst, r.einst)); return x; }); S.db.abgl = { uid, einst: oben }; return; }
    const m = name.slice(2); let t = 0;
    await austauschen(name, uid, (r) => { const raus = monatMischen(m, r); t = r.t || 0; if (!raus.length) return null; t = Math.max(jetzt(), t + 1);
      return { felder: ["t", ...raus.map((id) => feldPfad("trainings", id))], daten: { trainings: auswahl("trainings", raus), t } }; });
    if (t) { S.mt.m[m] = t; monate.push(m); }
  };
  for (const name of namen.filter((n) => n !== "stamm").sort((a, b) => rang(a) - rang(b)).concat(["stamm"])) {
    if (name === "stamm" && !namen.includes(name) && !monate.length) continue;
    if (S.fotoHalt && S.fotoHalt.name === name && S.fotoHalt.rueck === S.rueck && wegFoto(name)) continue; // ab 3.220: solange „Rückgängig“ da ist (bleibt in offen)
    try { netzDa(); await tun(name); fertig.add(name); }
    catch (e) { fehler = e; if (!/invalid|resource|not-found|out-of-range/.test(String(e && e.code))) break; } // kein Netz: später. Nur dieses Dokument geht nicht (etwa zu groß): die anderen trotzdem
  }
  if (S.nutzer && S.nutzer.uid === uid) {
    for (const n of namen) if (!fertig.has(n) || (n.startsWith("t-") && !fertig.has("stamm") && monate.includes(n.slice(2)))) S.offen.add(n);
    S.unterwegs.clear(); offenMerken();
    const neu = S.abglNeu; S.abglNeu = false; if (neu) umziehen(); if (dbSpeichern()) ls.set("kb-mt", S.mt);
    if (!imAbgleich) { S.sync = fehler ? "fehler" : "ok"; if (fehler) spaeterNochmal(); else gymVeroeffentlichen(); renderLeise(); }
  }
  return !fehler;
}

// Zwei Fenster im selben Browser teilen sich den Speicher: Was das andere speichert, hier einmischen, sonst überschreibt das nächste Speichern es.
window.addEventListener("storage", (e) => {
  if (kontoAnderswo()) return; // ab 3.251
  if (!e.newValue || !S.db) return; let d; try { d = JSON.parse(e.newValue); } catch (x) { return; }
  if (e.key === "kb-aktiv") { if (d && !(istEintrag(d) && gutesTraining(d))) return; if (S.aktiv && d && S.aktiv.id === d.id) uebertragen(S.aktiv, d); else S.aktiv = d; return renderLeise(); }
  if (e.key !== "kb-db" || !istObjekt(d)) return;
  let neu = false; for (const feld of [...STAMM_FELDER, "trainings", "essen"]) neu = einmischen(feld, d[feld]).neu || neu;
  const p = planMischen(S.db.plan, d.plan); if (p && p !== S.db.plan) { S.db.plan = p; neu = true; }
  if (d.einst && (d.einst.t || 0) > (S.db.einst.t || 0)) { uebertragen(S.db.einst, d.einst); S.db.abgl = d.abgl; neu = true; }
  if (neu) { zeitenPruefen(); umziehen(); renderLeise(); }
});
