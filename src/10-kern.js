/* ---------- Kraftbuch: Kern (Daten, Übungen, Rechnen, Anmeldung; Speichern und Abgleich in 11-abgleich.js) ----------
   Daten: S.db = { uebungen (eigene), vorlagen, trainings, einst }, jedes Element mit id und t (Zeit der letzten Änderung).
   Gelöschtes bleibt als { id, weg: true, t }, damit das Löschen auf andere Geräte kommt. Das laufende Training liegt in S.aktiv. */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
const jetzt = () => Date.now();
const neueId = () => jetzt().toString(36) + Math.random().toString(36).slice(2, 7);
const lsGesperrt = new Set(); // ab 3.208: beschädigter Stand, von dem es keine Kopie gibt, wird nicht überschrieben (28-pruefen.js)
const ls = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { if (lsGesperrt.has(k)) return false; try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; /* voll oder gesperrt */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch (e) {} },
};
const zahl = (x) => { if (x == null || String(x).trim() === "") return NaN; const n = Number(String(x).trim().replace(",", ".")); return isFinite(n) ? n : NaN; };
// ab 3.169: Datum und Zahlen in der Sprache der Oberfläche (render() setzt <html lang> nach einst.sprache)
const englisch = () => document.documentElement.lang === "en", gebiet = () => (englisch() ? "en-GB" : "de-DE");
const tagWort = (i) => (englisch() ? "Day " : "Tag ") + (i + 1); // ab 3.197: „Tag“ blieb im Englischen stehen (auch ein englisches Wort)
const kgEingabe = (n) => (Math.round(n * 100) / 100).toLocaleString(gebiet(), { maximumFractionDigits: 2, useGrouping: false }); // für Eingabefelder, ohne Tausenderzeichen
const kgText = (n) => (Math.round(n * 100) / 100).toLocaleString(gebiet(), { maximumFractionDigits: 2 });
// ab 3.111 (Fabian: Kollege in Serbien hat Geräte mit Pfund): Pfund nur als Eingabe/Anzeige im Training, je Übung umschaltbar (einst.lb = { übungId: true }); gespeichert wird immer kg
const LB = 0.45359237, istLb = (u) => !!(S.db.einst.lb && S.db.einst.lb[u]);
const kgZuLb = (kg) => Math.round(kg / LB * 10) / 10, lbZuKg = (lb) => Math.round(lb * LB * 100) / 100;
// ab 3.167: Anzeige in der Einheit der Übung, auch in Kraftrechner, Tipp und Rückmeldung. „rund“ rundet Schätzwerte auf halbe Schritte.
const gewZahl = (uid, kg) => (istLb(uid) ? kgZuLb(kg) : kg);
const gewEinheit = (uid) => (istLb(uid) ? "lb" : "kg");
const gewText = (uid, kg, rund) => { const w = gewZahl(uid, kg); return kgText(rund ? Math.round(w * 2) / 2 : w) + " " + gewEinheit(uid); };
const dauerText = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " min"; };
const uhr = (s) => { s = Math.max(0, Math.ceil(s)); const zwei = (n) => String(n).padStart(2, "0"), m = Math.floor(s / 60); return (m < 60 ? m : Math.floor(m / 60) + ":" + zwei(m % 60)) + ":" + zwei(s % 60); }; // ab 3.160 mit Stunden: „1610:01“ war unlesbar
const datumText = (t, lang) => new Date(t).toLocaleDateString(gebiet(), lang ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" });

/* Übungen: Gruppe und Gerät. Das Gerät bestimmt den Gewichtssprung der Steigerungsempfehlung. */
const GRUPPEN = ["Brust", "Rücken", "Beine", "Schultern", "Arme", "Bauch", "Ganzkörper", "Dehnen", "Ausdauer"];
const GERAETE = { lh: "Langhantel", kh: "Kurzhantel", ma: "Maschine", ka: "Kabel", kg: "Körpergewicht", sm: "Multipresse", kb: "Kettlebell", band: "Band", so: "Sonstiges", ca: "Ausdauergerät", sz: "SZ-Stange" };
const UEBUNGEN = Object.fromEntries([
  ["bankdruecken", "Bankdrücken", "Brust", "lh"], ["schraegbank", "Schrägbankdrücken", "Brust", "lh"], ["kh-bank", "Kurzhantel-Bankdrücken", "Brust", "kh"],
  ["kh-schraeg", "Schrägbankdrücken mit Kurzhanteln", "Brust", "kh"], ["butterfly", "Butterfly an der Maschine", "Brust", "ma"], ["crossover", "Kabelzug-Crossover", "Brust", "ka"],
  ["brustpresse", "Brustpresse", "Brust", "ma"], ["schraeg-brustpresse", "Schrägbank-Brustpresse", "Brust", "ma"], ["pullover-maschine", "Pullover-Maschine", "Rücken", "ma"],
  // ab 3.200: häufige Geräte, die RepDB nicht hat (ohne Bild)
  ["belt-squat", "Belt Squat", "Beine", "ma"], ["pendulum-squat", "Pendulum Squat", "Beine", "ma"],
  ["dips", "Dips", "Brust", "kg"], ["liegestuetze", "Liegestütze", "Brust", "kg"],
  ["kreuzheben", "Kreuzheben", "Rücken", "lh"], ["lh-rudern", "Langhantelrudern", "Rücken", "lh"], ["klimmzuege", "Klimmzüge", "Rücken", "kg"],
  ["latziehen", "Latziehen", "Rücken", "ka"], ["kabelrudern", "Rudern am Kabel", "Rücken", "ka"], ["kh-rudern", "Einarmiges Kurzhantelrudern", "Rücken", "kh"],
  ["tbar", "T-Bar-Rudern", "Rücken", "lh"], ["hyperext", "Hyperextensions", "Rücken", "kg"], ["facepull", "Face Pulls", "Rücken", "ka"],
  ["kniebeugen", "Kniebeugen", "Beine", "lh"], ["frontkniebeugen", "Frontkniebeugen", "Beine", "lh"], ["beinpresse", "Beinpresse", "Beine", "ma"],
  ["rdl", "Rumänisches Kreuzheben", "Beine", "lh"], ["ausfall", "Ausfallschritte", "Beine", "kh"], ["bulgarisch", "Bulgarische Split-Kniebeugen", "Beine", "kh"],
  ["beinstrecker", "Beinstrecker", "Beine", "ma"], ["beinbeuger", "Beinbeuger", "Beine", "ma"], ["hipthrust", "Hip Thrust", "Beine", "lh"],
  ["waden", "Wadenheben", "Beine", "ma"], ["goblet", "Goblet Squat", "Beine", "kh"],
  ["schulterdruecken", "Schulterdrücken", "Schultern", "lh"], ["kh-schulter", "Kurzhantel-Schulterdrücken", "Schultern", "kh"], ["seitheben", "Seitheben", "Schultern", "kh"],
  ["seitheben-kabel", "Seitheben am Kabel", "Schultern", "ka"], ["reverse-fly", "Reverse Butterfly", "Schultern", "ma"], ["arnold", "Arnold Press", "Schultern", "kh"],
  ["lh-curls", "Langhantelcurls", "Arme", "lh"], ["kh-curls", "Kurzhantelcurls", "Arme", "kh"], ["hammercurls", "Hammercurls", "Arme", "kh"],
  ["kabelcurls", "Bizepscurls am Kabel", "Arme", "ka"], ["trizeps-kabel", "Trizepsdrücken am Kabel", "Arme", "ka"], ["stirndruecken", "Stirndrücken", "Arme", "lh"], ["sz-schraeg-skull", "Stirndrücken mit SZ-Stange auf der Schrägbank", "Arme", "sz"],
  ["trizeps-ueberkopf", "Trizepsstrecken über Kopf", "Arme", "kh"], ["enges-bank", "Enges Bankdrücken", "Arme", "lh"],
  ["crunches", "Crunches", "Bauch", "kg"], ["beinheben", "Hängendes Beinheben", "Bauch", "kg"], ["kabelcrunch", "Kabel-Crunch", "Bauch", "ka"], ["abroller", "Ab-Roller", "Bauch", "kg"],
  ["kh-rdl", "Rumänisches Kreuzheben mit Kurzhanteln", "Beine", "kh"], ["vorgebeugt-seitheben", "Vorgebeugtes Seitheben", "Schultern", "kh"], ["kh-waden", "Wadenheben mit Kurzhanteln", "Beine", "kh"],
  ["kabelcurl-einarmig", "Einarmiger Bizepscurl am Kabel", "Arme", "ka"], // ab 3.17 (Fabian), Variante von Bizepscurl
].map(([id, name, gruppe, geraet]) => [id, { id, name, gruppe, geraet }]));
for (const [id, en] of [["schraeg-brustpresse", "Incline Chest Press Machine"], ["pullover-maschine", "Pullover Machine"], ["belt-squat", "Belt Squat"], ["pendulum-squat", "Pendulum Squat"]]) UEBUNGEN[id].name_en = en;
UEBUNGEN["sz-schraeg-skull"].alt = "Skullcrusher mit SZ-Stange auf der Schrägbank"; // ab 3.162 früherer Name (die übrigen stehen in werkzeug/namen_alt.json)
/* Muskeln für „Sätze pro Muskel“: Hauptmuskel zählt einen Satz, Hilfsmuskel einen halben */
const MUSKELN = [["brust", "Brust"], ["lat", "Breiter Rücken"], ["oben", "Oberer Rücken"], ["unten", "Unterer Rücken"], ["sv", "Vordere Schulter"], ["ss", "Seitliche Schulter"], ["sh", "Hintere Schulter"],
  ["bizeps", "Bizeps"], ["trizeps", "Trizeps"], ["quad", "Vorderer Oberschenkel"], ["ham", "Hinterer Oberschenkel"], ["po", "Gesäß"], ["waden", "Waden"], ["bauch", "Bauch"]];
const MUSKEL_NAME = Object.fromEntries(MUSKELN);
const MUSKEL_VON = {
  "sz-schraeg-skull": "trizeps|", "kabelcurl-einarmig": "bizeps|",
  bankdruecken: "brust|trizeps sv", schraegbank: "brust sv|trizeps", "kh-bank": "brust|trizeps sv", "kh-schraeg": "brust sv|trizeps", butterfly: "brust|sv", crossover: "brust|sv",
  brustpresse: "brust|trizeps sv", "schraeg-brustpresse": "brust sv|trizeps", "pullover-maschine": "lat|brust trizeps", "belt-squat": "quad po|ham", "pendulum-squat": "quad po|", dips: "brust trizeps|sv", liegestuetze: "brust|trizeps sv", kreuzheben: "po ham unten|quad oben", "lh-rudern": "lat oben|sh bizeps unten",
  klimmzuege: "lat|bizeps oben", latziehen: "lat|bizeps oben", kabelrudern: "oben lat|bizeps sh", "kh-rudern": "lat oben|bizeps sh", tbar: "oben lat|bizeps sh", hyperext: "unten po|ham",
  facepull: "sh oben|", kniebeugen: "quad po|unten", frontkniebeugen: "quad|po oben", beinpresse: "quad po|", rdl: "ham po|unten", "kh-rdl": "ham po|unten", ausfall: "quad po|ham",
  bulgarisch: "quad po|ham", beinstrecker: "quad|", beinbeuger: "ham|", hipthrust: "po|ham", waden: "waden|", "kh-waden": "waden|", goblet: "quad po|",
  schulterdruecken: "sv|trizeps ss", "kh-schulter": "sv|trizeps ss", seitheben: "ss|", "seitheben-kabel": "ss|", "reverse-fly": "sh|oben", "vorgebeugt-seitheben": "sh|oben", arnold: "sv ss|trizeps",
  "lh-curls": "bizeps|", "kh-curls": "bizeps|", hammercurls: "bizeps|", kabelcurls: "bizeps|", "trizeps-kabel": "trizeps|", stirndruecken: "trizeps|", "trizeps-ueberkopf": "trizeps|",
  "enges-bank": "trizeps brust|sv", crunches: "bauch|", beinheben: "bauch|", kabelcrunch: "bauch|", abroller: "bauch|lat",
};
const GRUPPE_MUSKELN = { Brust: "brust|trizeps sv", "Rücken": "lat oben|bizeps", Beine: "quad po|ham", Schultern: "sv ss|trizeps", Arme: "bizeps trizeps|", Bauch: "bauch|" };
// ab 3.198: Adduktoren und Unterarme stehen an der Übung und in der Suche. Ab 3.238 auch in „Sätze pro Muskel“ der letzten 7 Tage, ohne
// Richtwert und nur mit Sätzen. Nicht in MUSKELN aufnehmen: Plan, Vorschläge und Muskelkarte rechnen ohne sie.
const WEITERE_MUSKELN = { add: "Adduktoren", unterarm: "Unterarme" };
const weitereMuskeln = (uid) => (KATALOG[uid] && !MUSKEL_VON[uid] ? KATALOG[uid].haupt.split(" ").map((k) => WEITERE_MUSKELN[k]).filter(Boolean) : []);
function weitereAnteile(uid) {
  const k = !MUSKEL_VON[uid] && KATALOG[uid], nur = (s) => String(s || "").split(" ").filter((x) => WEITERE_MUSKELN[x]);
  return { haupt: nur(k && k.haupt), hilf: nur(k && k.hilf) };
}
// ab 3.242: Eigene Übungen haben nur eine Gruppe. „Beine“ zählte jeden eigenen Beinbeuger als Oberschenkelvorderseite, „Schultern“ eigenes
// Reverse Fly als Drücken. Deshalb zuerst nach dem Namen schauen.
const EIGEN_MUSKELN = { Beine: [[/beuger|leg ?curl|ham(string)? ?curl|nordic/, "ham|"], [/beinstreck|leg ?ext/, "quad|"], [/waden|calf/, "waden|"], [/addukt|adduct/, "|"],
    [/abdu[kc]t|hip ?thrust|glute|ges(ä|ae)(ß|ss)|kick ?back/, "po|ham"], [/rdl|rum(ä|ae)n|romanian|kreuzheb|deadlift|good ?morning/, "po ham|unten"]],
  Schultern: [[/reverse|face ?pull|rear|hintere/, "sh|oben"]], "Rücken": [[/hyper|rückenstreck|back ?ext/, "unten po|ham"]] };
function eigenMuskeln(u) { const n = String(u.name || "").toLowerCase(), t = (EIGEN_MUSKELN[u.gruppe] || []).find(([re]) => re.test(n)); return t ? t[1] : GRUPPE_MUSKELN[u.gruppe]; }
function muskelnVon(uid) {
  const k = !MUSKEL_VON[uid] && KATALOG[uid], m = (MUSKEL_VON[uid] || (k ? k.haupt + "|" + k.hilf : eigenMuskeln(uebung(uid))) || "|").split("|"), gilt = (x) => !!MUSKEL_NAME[x];
  return { haupt: m[0].split(" ").filter(gilt), hilf: (m[1] || "").split(" ").filter(gilt) };
}
// Fotos je Übung (Start- und Endposition), trägt bauen.py ein. Ohne Foto zeigt die App ein Symbol.
const BILDER = {};
const I18N_EN = {}; // beim Bauen eingesetzt (ab 3.4): Wörterbuch deutsch → englisch
const VARIANTEN = {}; // ab 3.8: Gruppe → Kennungen, Hauptvariante zuerst (werkzeug/katalog.py, Felder v, vt, vh, vn)
const KATALOG = {}; // ab 3.0: über 700 Übungen von RepDB (katalog.json), lädt beim Start. BILDER: 2 Start und Ende, 1 ein Bild
// Ordner „abb“ (ab 3.1): neue Adresse, damit iPhones keine alten Fotos aus dem Zwischenspeicher zeigen. Alle Bilder im selben Zeichenstil von RepDB.
const BILD_STAND = "?9"; // ab 3.14 einheitliche Bilder, neuer Stand umgeht den 30-Tage-Zwischenspeicher
const bildVon = (uid) => (BILDER[uid] ? ["abb/" + uid + "-0.webp" + BILD_STAND, "abb/" + uid + (BILDER[uid] === 2 ? "-1" : "-0") + ".webp" + BILD_STAND, "abb/" + uid + "-k.webp" + BILD_STAND] : null); // Start, Ende, Vorschau
const VORLAGEN_START = [
  ["start-push", "Push", [["bankdruecken", 3, 8, 150], ["schulterdruecken", 3, 8, 120], ["kh-schraeg", 3, 10, 90], ["seitheben", 3, 12, 60], ["trizeps-kabel", 3, 12, 60]]],
  ["start-pull", "Pull", [["kreuzheben", 3, 5, 180], ["klimmzuege", 3, 8, 120], ["lh-rudern", 3, 8, 120], ["facepull", 3, 15, 60], ["kh-curls", 3, 10, 60]]],
  ["start-beine", "Beine", [["kniebeugen", 3, 6, 180], ["rdl", 3, 8, 120], ["beinpresse", 3, 10, 90], ["beinbeuger", 3, 12, 60], ["waden", 3, 15, 60]]],
];
const EINST_START = { pause: 90, schritt: 2.5, stange: 20, szStange: 10, reserve: true, pauseAuto: true, scheiben: [20, 15, 10, 5, 2.5, 1.25], khSchritt: 2.5, wach: true, sprache: "de" };
// Pause je Übung (ab 2.3, Fabian): große Grundübungen 2:30, andere Grundübungen 2:00, Isolationsübungen 1:15. Grundlage: Bei Grundübungen
// bringen längere Pausen (etwa 2 bis 3 Minuten) mehr Kraft und Muskelaufbau als 1 Minute (Schoenfeld et al. 2016; Grgic et al. 2017).
const GRUND_GROSS = new Set(["kreuzheben", "kniebeugen", "frontkniebeugen", "beinpresse", "rdl", "kh-rdl", "bankdruecken", "schraegbank", "lh-rudern", "hipthrust", "bulgarisch", "tbar"]);
const GRUND = new Set([...GRUND_GROSS, "kh-bank", "kh-schraeg", "brustpresse", "dips", "liegestuetze", "klimmzuege", "latziehen", "kabelrudern", "kh-rudern", "ausfall", "goblet", "schulterdruecken", "kh-schulter", "arnold", "enges-bank", "schraeg-brustpresse", "belt-squat", "pendulum-squat"]);
const pauseFuer = (u) => { const k = KATALOG[u];
  if (S.db.einst.pauseAuto === false || (!UEBUNGEN[u] && !k)) return S.db.einst.pause || 90;
  if (k) return k.art !== "v" ? 75 : (k.geraet === "lh" || k.geraet === "sm") && /quad|ham|po|brust|lat/.test(k.haupt) ? 150 : 120;
  return GRUND_GROSS.has(u) ? 150 : GRUND.has(u) ? 120 : 75; };
const pauseVon = (x) => x.pause || pauseFuer(x.u);
// Wiederholungs- oder Zeitbereich je Übung (ab 3.1): große Grundübungen 6 bis 10, andere Grundübungen 8 bis 12, Isolation 10 bis 15, Bauch 12 bis 20,
// Halteübungen 20 bis 45 Sekunden, Dehnen 30 bis 60 Sekunden, Ausdauer 10 bis 20 Minuten
const EINHEIT_NAME = { wdh: "Wiederholungen", s: "Sekunden", min: "Minuten" };
function standardBereich(u) {
  const e = uebung(u), k = KATALOG[u], name = (e.name || "") + " " + ((k && k.name_en) || "");
  if (e.gruppe === "Ausdauer") return { ziel: 10, bis: 20, einheit: "min" };
  if (e.gruppe === "Dehnen") return { ziel: 30, bis: 60, einheit: "s" };
  if (/halten|\bhold\b|plank|unterarmstütz|seitstütz|wall sit|shoulderstand|single-leg stand/i.test(name)) return { ziel: 20, bis: 45, einheit: "s" }; // ab 3.26: „stütz“ traf auch Liegestütz und Brustgestütztes Rudern
  if (e.gruppe === "Bauch") return { ziel: 12, bis: 20, einheit: "wdh" };
  if (GRUND_GROSS.has(u)) return { ziel: 6, bis: 10, einheit: "wdh" };
  if (GRUND.has(u) || (k && k.art === "v")) return { ziel: 8, bis: 12, einheit: "wdh" };
  return { ziel: 10, bis: 15, einheit: "wdh" };
}
// Machbare Gewichte (ab 3.1, Fabian: „Keine 25-kg-Scheiben, die nächste Kurzhantel ist 2,5 kg schwerer“). Einstellungen in „Mehr“.
/* ab 3.202: Stufen je Übung (einst.schrittJe[uid], immer in kg). Kabelzug und Maschinen springen oft um 5 oder 7 kg, sonst schlug die
   App Gewichte vor, die es am Gerät nicht gibt. Ohne Angabe gilt der Sprung der Geräteart. */
const eigenerSchritt = (uid) => (uid && +(S.db.einst.schrittJe || {})[uid]) || 0;
const gewichtsSchritt = (g, uid) => { if (eigenerSchritt(uid)) return eigenerSchritt(uid); const E = S.db.einst, kleinste = Math.min(...((E.scheiben && E.scheiben.length) ? E.scheiben : [1.25]));
  return g === "kh" || g === "kb" ? E.khSchritt || 2.5 : g === "lh" || g === "sm" || g === "sz" ? Math.max(E.schritt || 2.5, 2 * kleinste) : E.schritt || 2.5; };
// Gewicht der leeren Stange (ab 3.17: SZ-Stange eigenes Gewicht, Standard 10 kg, Fabian: „SZ-Stange hat keine 20 kg“)
// ab 3.165: die Multipresse hat ein eigenes Gewicht (einst.smStange), je Gym/Gerät auch ein anderes (einst.smOrte[ort]); 0 ist erlaubt (Gegengewicht).
// Ohne Angabe gilt wie bisher die Langhantel. In Pfund-Übungen wird die unveränderte 20- oder 15-kg-Stange zur 45- oder 35-lb-Stange.
const hatStange = (g) => g === "lh" || g === "sm" || g === "sz";
function stangeVon(g, uid) {
  if (!hatStange(g)) return 0;
  const E = S.db.einst, kg = g === "sz" ? E.szStange ?? 10 : g === "sm" ? (E.smOrte || {})[uid ? ortAktuell(uid) : ""] ?? E.smStange ?? E.stange ?? 20 : E.stange ?? 20;
  return uid && istLb(uid) ? (kg === 20 ? lbZuKg(45) : kg === 15 ? lbZuKg(35) : kg) : kg;
}
function naechstesGewicht(kg, g, stufen, uid) { // auf das nächste machbare Gewicht runden und um stufen Schritte verschieben
  const basis = stangeVon(g, uid);
  const lbS = eigenerSchritt(uid) ? kgZuLb(eigenerSchritt(uid)) : 5; // ab 3.202
  if (uid && istLb(uid) && hatStange(g)) { const b = kgZuLb(basis); return lbZuKg(Math.max(b, Math.round((Math.round((kgZuLb(kg) - b) / lbS) + stufen) * lbS * 100) / 100 + b)); } // Pfund-Scheiben: 5-lb-Schritte ab der Stange
  if (uid && istLb(uid)) { const lb = kgZuLb(kg) / lbS, n = stufen > 0 ? Math.floor(lb + 0.02) : stufen < 0 ? Math.ceil(lb - 0.02) : Math.round(lb); return lbZuKg(Math.max(0, Math.round((n + stufen) * lbS * 100) / 100)); } // ab 3.167: auch ohne Stange in 5-lb-Schritten
  const s = gewichtsSchritt(g, uid), r = (kg - basis) / s, n = stufen > 0 ? Math.floor(r + 0.02) : stufen < 0 ? Math.ceil(r - 0.02) : Math.round(r); // ab 3.195 wie bei Pfund: nach 12 kg kommen 12,5 kg, nicht 15
  return Math.max(basis, Math.round(((n + stufen) * s + basis) * 100) / 100);
}
// Richtwerte Arbeitssätze pro Muskel und Woche (ab 2.3): Studien sehen meist 10 bis 20 Sätze als guten Bereich (Schoenfeld, Ogborn & Krieger 2017;
// Baz-Valle et al. 2022). Muskeln, die bei Grundübungen stark mitarbeiten (vordere Schulter, unterer Rücken), brauchen weniger eigene Sätze. Hilfsmuskeln zählen halb.
const RICHTWERT = { brust: [10, 20], lat: [10, 20], oben: [8, 16], unten: [4, 10], sv: [4, 12], ss: [8, 20], sh: [6, 16], bizeps: [8, 16], trizeps: [8, 16], quad: [10, 20], ham: [8, 16], po: [8, 16], waden: [8, 16], bauch: [6, 16] };

const S = { db: null, aktiv: null, ansicht: "training", para: {}, timer: null, nutzer: null, sync: "aus", fehler: null, wahl: null };
function leereDb() {
  const vorlagen = {};
  for (const [id, name, ue] of VORLAGEN_START) vorlagen[id] = { id, name, t: 1, uebungen: ue.map(([u, saetze, ziel, pause]) => ({ u, saetze, ziel, pause })) };
  return { v: 1, uebungen: {}, vorlagen, trainings: {}, koerper: {}, essen: {}, notizen: {}, plan: null, einst: { ...EINST_START, t: 0 } };
}
const lokal = (e) => (S.db && S.db.einst.sprache === "en" && e && e.name_en ? { ...e, name: e.name_en, name_de: e.name, vn: e.vne || e.vn, vt: e.vte || e.vt } : e); // Übungsname in der gewählten Sprache (ab 3.4)
const uebung = (id) => lokal(UEBUNGEN[id] || (S.db.uebungen[id] && !S.db.uebungen[id].weg ? S.db.uebungen[id] : null) || KATALOG[id] || { id, name: "Unbekannte Übung", gruppe: "", geraet: "kg" });
// Varianten (ab 3.8): In Listen steht je Gruppe nur die erste (Hauptvariante); gewählt wird die Variante in der Übung.
const verborgeneVariante = (u) => !!(u.v && VARIANTEN[u.v] && VARIANTEN[u.v].length > 1 && VARIANTEN[u.v][0] !== u.id);
const variantenVon = (u) => (u && u.v && VARIANTEN[u.v] && VARIANTEN[u.v].length > 1 ? VARIANTEN[u.v].map(uebung) : []);
const listenName = (u) => (variantenVon(u).length && u.vn) || u.name;
function bevorzugteVariante(id) { // zuletzt trainierte Variante der Gruppe, sonst die gewählte
  const ids = variantenVon(uebung(id)).map((u) => u.id);
  if (!ids.length) return id;
  for (const tr of trainingsNeu()) { const x = tr.uebungen.find((y) => ids.includes(y.u)); if (x) return x.u; }
  return id;
}
const alleUebungen = () => [...Object.values(UEBUNGEN).filter((u) => !verborgeneVariante(u)), ...Object.values(S.db.uebungen).filter((u) => !u.weg && !istUmgezogen(u.id)), ...Object.values(KATALOG).filter((u) => !u.aus && !verborgeneVariante(u))].map(lokal).sort((a, b) => listenName(a).localeCompare(listenName(b), "de")); // ab 3.28 eine alphabetische Liste
const lebend = (obj) => Object.values(obj).filter((x) => x && !x.weg);
// ab 3.62: zwischengespeichert, solange sich die Trainings nicht ändern (Schlüssel: Objekt, Anzahl, Summe aus t und start). Nicht verändern, nur lesen.
let trCache = { db: null, key: "", liste: [] }, trFest = false; // ab 3.226: beim Zeichnen ändert sich nichts, dort nur einmal prüfen (render)
function trainingsNeu() { // neueste zuerst
  const T = S.db.trainings; if (trFest && trCache.db === T) return trCache.liste;
  let n = 0, sum = 0; for (const k in T) { const tr = T[k]; n++; sum += (tr.t || 0) + (tr.start || 0) + (tr.weg ? 1 : 0); }
  const key = n + ":" + sum; if (trCache.db === T && trCache.key === key) return trCache.liste;
  trCache = { db: T, key, liste: lebend(T).sort((a, b) => b.start - a.start) }; return trCache.liste;
}

/* Rechnen. Aufwärmsätze (art "w") zählen nicht für Volumen, Rekorde und Empfehlung. */
const zaehlt = (s) => s.ok && s.art !== "w" && s.kg >= 0 && s.wdh > 0;
const e1rm = (kg, wdh) => (wdh <= 1 ? kg : kg * (1 + wdh / 30)); // Epley-Formel
// ab 3.151: An der Assistenzmaschine ist das Gewicht eine Hilfe, weniger ist besser. Gespeichert wird weiter, was an der Maschine steht.
const HILFE = new Set(["assisted-dips", "assisted-pull-ups"]);
const istHilfe = (uid) => HILFE.has(uid);
// Vergleichswert für „welcher Satz war stärker“, größer ist besser. Mit Hilfe: Epley auf Körpergewicht minus Hilfe (letzter Eintrag, sonst 75 kg).
// Nur zum Vergleichen, nie als Zahl anzeigen.
function leistung(uid, kg, wdh) {
  if (!istHilfe(uid)) return e1rm(kg, wdh);
  let koerper = 75, wann = -Infinity;
  for (const e of Object.values((S.db && S.db.koerper) || {})) if (e && !e.weg && e.kg > 0 && e.datum > wann) { wann = e.datum; koerper = e.kg; }
  return Math.max(1, koerper - kg) * (1 + wdh / 30);
}
// Rekord eines Satzes: Vor 3.151 gemerkte Rekorde an Assistenzmaschinen galten für mehr Hilfe und zählen nicht.
// ab 3.196: Für gespeicherte Trainings wird der Rekord aus dem Verlauf neu gerechnet (rekordMarken). Der beim Abhaken gemerkte s.rekord stimmte
// nach Bearbeiten, Löschen, Nachtragen oder Import nicht mehr und gilt nur noch im laufenden Training.
const istRekord = (uid, s) => { const m = rekordMarken(); if (m.has(s)) return m.get(s);
  return !!s.rekord && (!istHilfe(uid) || s.rekord.every((r) => r === "weniger Hilfe" || r === "Wiederholungen")); };
let rekCache = { liste: null, m: new WeakMap() }, rekFrisch = false; // einmal je Durchlauf prüfen, sonst wird die Übersicht mit vielen Trainings träge
function rekordMarken() { // je Satz: war er damals ein Rekord? Dieselben Regeln wie satzAbhaken, älteste Trainings zuerst
  if (rekFrisch) return rekCache.m;
  const liste = trainingsNeu(); rekFrisch = true; queueMicrotask(() => { rekFrisch = false; }); if (rekCache.liste === liste) return rekCache.m;
  const m = new WeakMap(), stand = new Map();
  for (let i = liste.length - 1; i >= 0; i--) {
    const da = new Set();
    for (const x of liste[i].uebungen) {
      const k = x.u + "|" + ortVon(x), hilfe = istHilfe(x.u); let r = stand.get(k);
      if (!r) stand.set(k, (r = { kg: 0, e1rm: 0, vol: 0, min: Infinity, wdh: 0, frueher: false }));
      for (const s of x.saetze) {
        let neu = false;
        if (zaehlt(s)) {
          const e = e1rm(s.kg, s.wdh);
          neu = r.frueher && (hilfe ? s.kg < r.min || (s.kg === r.min && s.wdh > r.wdh) : s.kg > 0 && (s.kg > r.kg || e > r.e1rm + 0.01 || s.kg * s.wdh > r.vol));
          if (s.kg < r.min) { r.min = s.kg; r.wdh = s.wdh; } else if (s.kg === r.min) r.wdh = Math.max(r.wdh, s.wdh);
          r.kg = Math.max(r.kg, s.kg); r.e1rm = Math.max(r.e1rm, e); r.vol = Math.max(r.vol, s.kg * s.wdh);
        }
        m.set(s, neu); if (s.ok) da.add(r);
      }
    }
    for (const r of da) r.frueher = true;
  }
  rekCache = { liste, m }; return m;
}
/* ab 3.155: Eine Zählregel. Eingetragen wird das Gewicht einer Hantel und die Wiederholungen je Seite. Beim bewegten Gewicht zählt beides mit.
   ab 3.171 (Fabian: „Ja“): Auch ältere und importierte Trainings (ohne tr.je) rechnen so. Nur die Auswertung, gespeichert bleibt alles.
   Wer früher anders eingetragen hat, schaltet es in Einstellungen › Training ab (einst.altJe = false).
   Rekorde und Kurven je Übung bleiben bei der eingetragenen Zahl (dort ist der Faktor immer gleich). */
const EINSEITIG = new Set(["kh-rudern", "ausfall", "bulgarisch", "seitheben-kabel", "kabelcurl-einarmig"]); // eigene Übungen, der Katalog bringt u.einseitig mit
const EINE_HANTEL = /goblet|pullover|overhead-tricep|trizeps-ueberkopf|dumbbell-tricep-extension|russian-twist|halo|svend|somersault|sumo|hip-thrust|swing(?!-snatch)|side-bend|windmill|turkish|suitcase|concentration|one-arm|single-arm|kickstand|pistol|kettlebell-deadlift|kettlebell-squat|bottoms-up|kettlebell-tibialis|overhead-carry|overhead-hold|rack-hold|offset|dumbbell-wrist-curl|side-lying-lateral/;
const jeSeite = (uid) => { const u = uebung(uid); return EINSEITIG.has(uid) || !!u.einseitig || /einarm|einbein|one[- ]arm|single[- ](arm|leg)/i.test(u.name); };
const zweiHanteln = (uid) => { const g = uebung(uid).geraet; return (g === "kh" || g === "kb") && (uid.startsWith("double-") || (!EINE_HANTEL.test(uid) && uid !== "kh-rudern" && !/einarm|one[- ]arm|single[- ]arm/i.test(uebung(uid).name))); };
const satzVolumen = (tr, uid, s) => s.kg * s.wdh * (tr.je || S.db.einst.altJe !== false ? (jeSeite(uid) ? 2 : 1) * (zweiHanteln(uid) ? 2 : 1) : 1);
function zaehlRegel(uid) { // kurz für die Übungskarte, leer wenn nichts unklar ist
  const u = uebung(uid), e = standardBereich(uid).einheit, hantel = (u.geraet === "kh" || u.geraet === "kb") && zweiHanteln(uid);
  return [hantel ? (u.geraet === "kb" ? "Gewicht je Kettlebell" : "Gewicht je Hantel") : null, jeSeite(uid) && e !== "min" ? (e === "s" ? "Sekunden je Seite" : "Wiederholungen je Seite") : null].filter(Boolean);
}
function volumen(tr) { let v = 0; for (const x of tr.uebungen) if (!istHilfe(x.u)) for (const s of x.saetze) if (zaehlt(s)) v += satzVolumen(tr, x.u, s); return v; }
// Rekorde einer Übung aus allen fertigen Trainings, optional ohne ein bestimmtes Training
// ab 3.123 (Fabian: anderes Gym oder andere Maschine → andere Gewichte): optionales Gym/Gerät je Übung (einst.ort[uid] aktuell, x.ort im Training).
// Rekorde, Verlauf, Empfehlung und Stillstand rechnen nur mit Trainings desselben Ortes; ohne Angabe gilt "" (alle bisherigen Trainings).
const ortAktuell = (uid) => ((S.db.einst.ort || {})[uid] || "").trim();
const ortVon = (x) => (x.von ? ortAktuell(x.u) : (x.ort || "").trim()); // ab 3.186: Zusammengelegtes zählt immer mit, sonst fehlte es in Kurve und Bestwerten
function rekorde(uid, ohne, ort) {
  const r = { kg: 0, e1rm: 0, satzVol: 0, wdh: 0, satz: null, wo: {} }, hilfe = istHilfe(uid); let best = 0; // wo: Training je Bestwert, ab 3.244
  if (hilfe) r.kg = null; // mit Hilfe: die wenigste; kein Maximum, kein Volumen
  for (const tr of trainingsNeu()) {
    if (tr.id === ohne) continue;
    for (const x of tr.uebungen) if (x.u === uid && (ort === undefined || ortVon(x) === ort)) for (const s of x.saetze) if (zaehlt(s)) {
      if (hilfe) { if (r.kg == null || s.kg < r.kg) r.wo.kg = tr; if (s.wdh > r.wdh) r.wo.wdh = tr; r.kg = r.kg == null ? s.kg : Math.min(r.kg, s.kg); r.wdh = Math.max(r.wdh, s.wdh); const l = leistung(uid, s.kg, s.wdh); if (l > best) { best = l; r.satz = { kg: s.kg, wdh: s.wdh }; r.wo.satz = tr; } continue; }
      if (s.kg > r.kg) r.wo.kg = tr; if (e1rm(s.kg, s.wdh) > r.e1rm) r.wo.e1rm = tr; r.kg = Math.max(r.kg, s.kg); r.e1rm = Math.max(r.e1rm, e1rm(s.kg, s.wdh)); if (s.kg * s.wdh > r.satzVol) { r.satzVol = s.kg * s.wdh; r.satz = { kg: s.kg, wdh: s.wdh }; r.wo.satz = tr; } r.wdh = Math.max(r.wdh, s.wdh);
    }
  }
  return r;
}
// ab 3.164 (Wunsch bei Hevy: „Vorher“ aus derselben Vorlage): Dieselbe Übung einmal schwer (5 bis 8) und einmal leicht (10 bis 15) wird getrennt verglichen.
// Entscheidend ist der Wiederholungsbereich, nicht die Vorlage. Bereiche, die sich nur an einer Zahl berühren, gelten als verschieden.
function bereichPasst(y, wie) {
  if (!wie || !y.ziel || !wie.ziel) return true;
  const a = y.ziel, b = Math.max(a, y.bis || a), c = wie.ziel, d = Math.max(c, wie.bis || c);
  return a === b || c === d ? a <= d && c <= b : Math.max(a, c) < Math.min(b, d);
}
// ab 3.211: Ein Training, in dem die Übung nur aufgewärmt wurde, ist nicht „das letzte Mal“. Sonst fehlten beim nächsten Mal Vorschlag und Gewicht.
const arbeitssatz = (s) => s.ok && s.art !== "w";
// Das letzte fertige Training mit dieser Übung (für „Vorher“ und die Empfehlung). Mit „wie“ (ziel, bis) zuerst eines im passenden Bereich.
function letzteMit(uid, ohne, ort, wie) {
  let sonst = null;
  for (const tr of trainingsNeu()) if (tr.id !== ohne) {
    const alle = tr.uebungen.filter((y) => y.u === uid && (ort === undefined || ortVon(y) === ort) && y.saetze.some(arbeitssatz));
    if (!alle.length) continue;
    const x = alle.find((y) => bereichPasst(y, wie)); if (x) return { tr, x };
    sonst = sonst || { tr, x: alle[0] };
  }
  return sonst;
}
// ab 3.167: Dieselbe Übung in mehreren Wiederholungsbereichen (Einteilung wie bei „Zuletzt“, bereichPasst). Ergibt nur dann Gruppen, wenn mindestens
// zwei Bereiche je zwei Trainings haben (mit „ab“: in dieser Zeit), sonst null: Wer immer gleich trainiert, merkt nichts.
// Einträge ohne Bereich (etwa importiert) zählen zum häufigsten. Neueste Gruppe zuerst.
function bereiche(uid, ort, ab) {
  const g = [], ohne = [];
  for (const tr of trainingsNeu()) for (const x of tr.uebungen) if (x.u === uid && (ort === undefined || ortVon(x) === ort) && x.saetze.some(zaehlt)) {
    if (!x.ziel) { ohne.push(x); continue; }
    let z = g.find((y) => bereichPasst(x, y.wie));
    if (!z) g.push(z = { wie: { ziel: x.ziel, bis: Math.max(x.ziel, x.bis || x.ziel) }, xs: new Set(), tage: new Set(), zuletzt: tr.start });
    z.xs.add(x); if (!ab || tr.start >= ab) z.tage.add(tr.id);
  }
  if (g.filter((z) => z.tage.size >= 2).length < 2) return null;
  const haupt = g.reduce((a, z) => (z.xs.size > a.xs.size ? z : a)); for (const x of ohne) haupt.xs.add(x);
  const e = { wdh: "Wdh", s: "Sek", min: "Min" }[standardBereich(uid).einheit];
  for (const z of g) z.name = (z.wie.bis > z.wie.ziel ? z.wie.ziel + "–" + z.wie.bis : z.wie.ziel) + " " + e;
  return g;
}
// Verlauf je Training für die Kurve: bester geschätzter Maximalwert, schwerster Satz, Volumen der Übung
function verlaufUebung(uid, ort, nur) {
  const aus = [];
  for (const tr of trainingsNeu().slice().reverse()) {
    let best = 0, kg = 0, vol = 0, n = 0, wdh = 0; const hilfe = istHilfe(uid); // mit Hilfe: e1rm ist nur der Vergleichswert, kg die wenigste Hilfe
    for (const x of tr.uebungen) if (x.u === uid && (ort === undefined || ortVon(x) === ort) && (!nur || nur.has(x))) for (const s of x.saetze) if (zaehlt(s)) { best = Math.max(best, leistung(uid, s.kg, s.wdh)); kg = hilfe ? (n ? Math.min(kg, s.kg) : s.kg) : Math.max(kg, s.kg); if (!hilfe) vol += s.kg * s.wdh; wdh = Math.max(wdh, s.wdh); n++; }
    if (n) aus.push({ t: tr.start, id: tr.id, e1rm: best, kg, vol, wdh });
  }
  return aus;
}
// ab 3.283 (Fabian, Kurve mit Zacken): einzelne Tage weit unter dem Niveau davor UND danach (unter 70 Prozent), etwa ein leichter Tag oder nur
// Aufwärmgewicht. Die Einträge bleiben, die Linie lässt sie aus. Das neueste Training zählt immer, ein echter Rückgang also auch.
function leichteTage(werte) {
  const aus = new Set();
  werte.forEach((w, i) => { const davor = werte.slice(Math.max(0, i - 3), i), danach = werte.slice(i + 1, i + 4); if (davor.length && danach.length && w < 0.7 * Math.min(Math.max(...davor), Math.max(...danach))) aus.add(i); });
  return aus;
}
const ohneLeichte = (liste, wert) => { const l = leichteTage(liste.map(wert)); return l.size ? liste.filter((_, i) => !l.has(i)) : liste; };
// ab 3.196: Ohne Zusatzgewicht (Klimmzüge, Liegestütze) und bei Zeit-Übungen sagt ein „geschätztes Maximum“ in kg nichts (überall 0 kg).
// Dort zählen die Wiederholungen oder die Zeit des besten Satzes.
const nurWdh = (uid) => !istHilfe(uid) && (standardBereich(uid).einheit !== "wdh" || !trainingsNeu().some((tr) => tr.uebungen.some((x) => x.u === uid && x.saetze.some((s) => zaehlt(s) && s.kg > 0))));
const wdhEinheit = (uid) => ({ wdh: "Wdh.", s: "s", min: "min" })[standardBereich(uid).einheit];
// Nächstes Ziel je Übung (doppelte Progression, ab 3.1 mit Rückschritt-Erkennung und machbaren Gewichten). Erst Wiederholungen bis zum oberen Ende
// des Bereichs, dann das nächste machbare Gewicht und zurück zum unteren Ende. Mehr Wiederholungen wirken für Muskelaufbau ähnlich wie mehr Gewicht
// (Plotkin et al. 2022). Viel Luft (im Schnitt 3 oder mehr Wiederholungen in Reserve) erlaubt einen größeren Schritt, weniger als beim Training davor
// bei gleichem Gewicht spricht gegen eine Steigerung (Helms et al. 2016).
function letzteZwei(uid, ohne, wie) { const aus = []; for (const tr of trainingsNeu()) { if (aus.length > 1) break; if (tr.id === ohne || tr.leicht) continue; /* ab 3.54: leichte Woche zählt nicht für die Steigerung */ const x = tr.uebungen.find((y) => y.u === uid && ortVon(y) === ortAktuell(uid) && bereichPasst(y, wie) && y.saetze.some(arbeitssatz)); if (x) aus.push({ tr, x }); } return aus; }
// ab 3.164: Diesen Bereich noch nie trainiert, die Übung aber schon: Gewicht aus dem letzten Mal umrechnen (Epley, 2 Wiederholungen Reserve), lieber etwas zu leicht.
function bereichWechsel(x, ohne) {
  const l = letzteZwei(x.u, ohne)[0], std = standardBereich(x.u); if (!l || !x.ziel || std.einheit !== "wdh" || istHilfe(x.u)) return null;
  const arbeit = l.x.saetze.filter((s) => s.ok && s.art !== "w" && s.kg > 0 && s.wdh > 0); if (!arbeit.length) return null;
  const best = arbeit.reduce((a, s) => (e1rm(s.kg, s.wdh) > e1rm(a.kg, a.wdh) ? s : a)), kg = naechstesGewicht(e1rm(best.kg, best.wdh) / (1 + (x.ziel + 2) / 30), uebung(x.u).geraet, 0, x.u);
  if (!(kg > 0)) return null;
  const bereich = x.bis > x.ziel ? x.ziel + " bis " + x.bis : String(x.ziel);
  return { text: "Mit " + bereich + " Wiederholungen hast du diese Übung noch nicht gemacht. Zuletzt " + gewText(x.u, best.kg) + " × " + best.wdh + ", heute also etwa " + gewText(x.u, kg) + ".", kg, wdh: x.ziel, ohneQuelle: true };
}
// ab 3.195 (Prüfung mit erfundenen Nutzern über 12 Wochen): Ist der nächste Schritt groß (Seitheben 5 → 7,5 kg sind 50 Prozent), reichen die Wiederholungen
// dort oft nicht einmal für die Hälfte des Bereichs. Dann erst mehr Wiederholungen, bis nach Epley mit dem neuen Gewicht etwa das untere Ende (minus 2) geht,
// höchstens 30. Ab etwa 30 Prozent des Maximums wächst der Muskel ähnlich, wenn der Satz anstrengend ist (Schoenfeld u. a. 2021). Bei kleinen Schritten ändert das nichts.
const VIELE_WDH = 30;
function sprungWdh(uid, kg, neu, ziel, ab = ziel - 2) { // so viele Wiederholungen mit kg sollten vor dem Sprung auf neu gehen; 0 = keine Vorgabe
  if (istHilfe(uid) || uebung(uid).geraet === "kg" || !(kg > 0) || !(neu > kg)) return 0; // mit Körpergewicht ist der Schritt immer klein
  return Math.min(VIELE_WDH, Math.ceil(30 * (e1rm(neu, Math.max(1, ab)) / kg - 1) - 0.01));
}
// Längste Zeit ganz ohne Training seit einem Zeitpunkt, in Tagen (ab 3.195: Urlaub, krank)
function trainingsLuecke(seit) {
  let bis = jetzt(), max = 0;
  for (const tr of trainingsNeu()) { if (tr.start > bis || tr.mobility) continue; max = Math.max(max, bis - tr.start); bis = tr.start; if (tr.start <= seit) break; }
  return max / 864e5;
}
// Beginn des Trainings nach der letzten Pause von mindestens 3 Wochen (0 = keine): Der Vergleich mit davor sagt nichts über Stillstand
function seitPause(zeit) {
  let spaeter = null;
  for (const tr of trainingsNeu()) { if (tr.start > zeit || tr.mobility) continue; if (spaeter && spaeter - tr.start >= 21 * 864e5) return spaeter; spaeter = tr.start; }
  return 0;
}
// Pyramide (ab 3.241, Fabian: „entscheide alleine, das Optimalste“): Stieg das Gewicht letztes Mal absichtlich von Satz zu Satz (40, 50, 60 kg), bekommt jeder Satz
// sein eigenes Gewicht. Vorher stand überall das schwerste. Absichtlich heißt: mindestens 3 Arbeitssätze mit mindestens 3 verschiedenen Gewichten, nie leichter,
// am Ende mindestens 10 Prozent schwerer, und entweder fielen die Wiederholungen dabei oder es war beim Mal davor schon so. Aufwärm- und Dropsätze zählen nicht.
// Kein Zeichen von Absicht: Jeder Schritt war der, den die App nach 4 in Reserve selbst vorschlägt (eine Stufe, beim ersten Mal bis ein Viertel mehr), oder der letzte
// Satz war ein Fehlversuch.
function pyramideVon(l, v, ziel) {
  const steigt = (y) => { const a = y ? y.x.saetze.filter((s) => s.ok && s.art !== "w" && s.art !== "d") : [], kg = a.map((s) => s.kg || 0), n = kg.length;
    return new Set(kg).size >= 3 && kg.every((k, i) => !i || k >= kg[i - 1]) && kg[n - 1] >= kg[0] * 1.1 - 0.01 ? a : null; };
  const a = l && !istHilfe(l.x.u) ? steigt(l) : null; if (!a) return null;
  const letzt = a[a.length - 1]; if (letzt.wdh < ziel / 2) return null;
  const g = uebung(l.x.u).geraet, vonApp = (s, i) => { const d = a[i - 1]; return !i || s.kg === d.kg || (d.rir >= 4 && s.kg <= Math.max(naechstesGewicht(d.kg, g, 1, l.x.u), v ? 0 : d.kg * 1.25)); };
  return (steigt(v) || letzt.wdh < Math.max(...a.map((s) => s.wdh))) && !a.every(vonApp) ? a : null;
}
// Steigern wie sonst (ein Satz oben, die anderen mindestens in der Mitte), dann jeder Satz eine Stufe. Von hinten nach vorn, damit es eine Pyramide bleibt.
// Ein Satz, für den der Schritt noch zu groß ist (kleine Hanteln), bleibt und bekommt Wiederholungen. Sätze unter der Hälfte des schwersten sind Einstieg und bleiben gleich.
function pyramideEmpfehlung(uid, a, v, ziel, bis) {
  const g = uebung(uid).geraet, top = a[a.length - 1].kg, einstieg = (s) => g !== "kg" && (s.kg || 0) < top / 2, z = a.filter((s) => !einstieg(s)), mitte = Math.ceil((ziel + bis) / 2);
  const hoch = z.some((s) => s.wdh >= bis) && z.every((s) => s.wdh >= mitte), plan = a.map((s) => ({ kg: s.kg || 0, wdh: s.wdh })), liste = () => plan.map((s) => gewText(uid, s.kg)).join(", ");
  let mehrKg = false;
  for (let i = a.length - 1; i >= 0; i--) { const s = a[i], kg = s.kg || 0, neu = naechstesGewicht(kg, g, 1, uid), kann = s.wdh + (s.rir || 0), noetig = sprungWdh(uid, kg, neu, ziel); if (einstieg(s)) continue;
    const passt = !a[i + 1] || neu < plan[i + 1].kg || (kg === a[i + 1].kg && neu === plan[i + 1].kg);
    if (hoch && passt && (kann >= sprungWdh(uid, kg, neu, ziel, ziel) || (s.wdh >= bis && noetig <= Math.max(bis, kann)))) { mehrKg = true; plan[i] = { kg: neu, wdh: g === "kg" ? ziel : Math.max(ziel, Math.min(bis, Math.floor(30 * (e1rm(kg, s.wdh) / neu - 1) + 0.01))) }; }
    else plan[i].wdh = Math.max(s.wdh, Math.min(s.wdh + 1, hoch ? Math.max(bis, noetig) : bis)); }
  const basis = a.map((s) => ({ kg: s.kg || 0, wdh: s.wdh })), fertig = (text, mehr) => ({ text, kg: plan[plan.length - 1].kg, wdh: plan[plan.length - 1].wdh, pyramide: plan, basis, mehr });
  if (mehrKg) return fertig("Letztes Mal Pyramide geschafft (" + a.map((s) => s.wdh).join(", ") + "). Heute " + liste() + ", danach wieder steigern.", false);
  const alt = v ? v.x.saetze.filter((s) => s.ok && s.art !== "w" && s.art !== "d") : [], summe = (l) => l.reduce((p, s) => p + s.wdh, 0);
  if (alt.length === a.length && alt.every((s, i) => s.kg === a[i].kg) && summe(a) < summe(alt) && (a.some((s) => s.rir === 0 || s.art === "f") || summe(a) < summe(alt) * 0.85)) {
    alt.forEach((s, i) => { plan[i].wdh = s.wdh; }); return { ...fertig("Letztes Mal weniger als beim Training davor. Bleib bei " + liste() + " und versuch die Wiederholungen von davor zu schaffen.", false), wieVor: alt.map((s) => s.wdh) }; }
  return fertig("Pyramide wie letztes Mal: " + liste() + ". Schaff je Satz eine Wiederholung mehr. " + (bis > ziel ? "Wenn ein Satz " + bis + " und die anderen mindestens " + mitte + " haben, " : "Wenn alle Sätze " + bis + " haben, ") + "geht es hoch.", true);
}
function empfehlung(x, ohne) { const e = empfehlungRoh(x, ohne); if (e && !e.quelle && !e.ohneQuelle) e.quelle = "Plotkin u. a. 2022"; return e; }
function empfehlungRoh(x, ohne) {
  const [l, v] = letzteZwei(x.u, ohne, x); if (!l) return bereichWechsel(x, ohne);
  const std = standardBereich(x.u), z0 = x.ziel || l.x.ziel, ziel = z0 || std.ziel, bis = Math.max(ziel || 0, x.bis || l.x.bis || (z0 ? 0 : std.bis)), alle = l.x.saetze.filter((s) => s.ok && s.art !== "w");
  if (!ziel || !alle.length) return null;
  // ab 3.195: Drop-Sätze sind absichtlich leichter und hielten sonst die Steigerung auf
  const ohneDrop = alle.filter((s) => s.art !== "d"), hilfe = istHilfe(x.u); let arbeit = ohneDrop.length ? ohneDrop : alle, top = (hilfe ? Math.min : Math.max)(...arbeit.map((s) => s.kg || 0));
  // ab 3.195: Ein Versuch mit viel zu viel Gewicht (nicht einmal die halbe Zielzahl) ist nicht das neue Arbeitsgewicht, wenn es leichter im Bereich klappte
  if (!hilfe && std.einheit === "wdh" && arbeit.every((s) => (s.kg || 0) < top || s.wdh < ziel / 2)) { const rest = arbeit.filter((s) => (s.kg || 0) < top), gut = rest.filter((s) => s.wdh >= ziel); if (gut.length) { arbeit = rest; top = Math.max(...gut.map((s) => s.kg || 0)); } }
  const geraet = uebung(x.u).geraet, last = (kg) => gewText(x.u, kg) + (hilfe ? " Hilfe" : ""), e = EINHEIT_NAME[std.einheit], bereich = (bis > ziel ? ziel + " bis " + bis : String(ziel)) + " " + e;
  const rir = arbeit.map((s) => s.rir).filter((r) => r != null), schnitt = rir.length ? rir.reduce((a, b) => a + b, 0) / rir.length : null;
  if (std.einheit !== "wdh") return arbeit.every((s) => s.wdh >= bis) ? { text: "Letztes Mal alle Sätze mit " + bis + " " + e + ". Heute eine schwerere Variante oder etwas länger.", kg: top || null, wdh: bis }
    : { text: "Heute je Satz etwas länger als letztes Mal, bis alle Sätze " + bereich + " haben.", kg: top || null, mehr: true };
  // ab 3.195: nach 4 Wochen ohne jedes Training vorsichtig einsteigen. Kraft hält etwa 3 Wochen, nach rund 7 Wochen fehlen im Schnitt 14,5 Prozent (McMaster u. a. 2013,
  // Leistungssportler), danach kommt sie schnell wieder (Halonen u. a. 2024).
  const tage = trainingsLuecke(l.tr.start), pyr = pyramideVon(l, v, ziel);
  if (tage >= 28) { const lang = tage >= 84, wochen = Math.floor(tage / 7), an = lang ? 0.8 : 0.9;
    const kg = !(top > 0) ? null : hilfe ? naechstesGewicht(top / an, geraet, 0, x.u) : Math.min(top, naechstesGewicht(top * an, geraet, 0, x.u));
    if (pyr) { const plan = pyr.map((s) => ({ kg: Math.min(s.kg || 0, naechstesGewicht((s.kg || 0) * an, geraet, 0, x.u)), wdh: Math.min(s.wdh, ziel) }));
      return { text: "Pause von " + wochen + " Wochen: Fang mit " + plan.map((s) => gewText(x.u, s.kg)).join(", ") + " an, etwas leichter als zuletzt. Die Kraft kommt meist schnell zurück.", kg: plan[plan.length - 1].kg, wdh: ziel, pyramide: plan, basis: plan, vorsicht: true, quelle: "McMaster u. a. 2013, Halonen u. a. 2024" }; }
    return { text: "Pause von " + wochen + " Wochen: " + (kg == null ? "Fang mit weniger Wiederholungen an als zuletzt" : kg === top ? "Fang bei " + last(kg) + " mit wenigen Wiederholungen an" : "Fang mit " + last(kg) + " an, " + (hilfe ? "etwas mehr Hilfe" : "etwas leichter") + " als zuletzt") + ". Die Kraft kommt meist schnell zurück.", kg, wdh: ziel, vorsicht: true, quelle: "McMaster u. a. 2013, Halonen u. a. 2024" }; }
  if (pyr) return pyramideEmpfehlung(x.u, pyr, v, ziel, bis); // ab 3.241
  // ab 3.236 (Fabian: ja zu „schon bei etwa 10, 9, 8“): Mehr Gewicht, sobald ein Satz das obere Ende und die anderen mindestens die Mitte schaffen. Vorher mussten alle
  // Sätze oben sein, daran hing man oft wochenlang nur wegen des letzten. Leichtere Sätze zählen dafür nur am oberen Ende. Bei großen Schritten (kleine Hanteln)
  // gilt es erst, wenn mit dem neuen Gewicht das untere Ende zu erwarten ist, sonst ginge es danach gleich wieder zurück. Feste Zahl (5 × 5): wie bisher alle Sätze.
  const alleOben = arbeit.every((s) => s.wdh >= bis), mitte = Math.ceil((ziel + bis) / 2), beimTop = arbeit.filter((s) => (s.kg || 0) === top), bester = Math.max(...beimTop.map((s) => s.wdh + (s.rir || 0)));
  const frueh = top > 0 ? sprungWdh(x.u, top, naechstesGewicht(top, geraet, 1, x.u), ziel, ziel) : 0; // so viele schafft dafür der beste Satz (samt Reserve)
  const fastOben = !alleOben && top > 0 && bester >= frueh && beimTop.some((s) => s.wdh >= bis) && arbeit.every((s) => s.wdh >= ((s.kg || 0) === top ? mitte : bis));
  const geschafft = alleOben ? "Letztes Mal alle Sätze mit " + bis + " geschafft" : "Letztes Mal oben im Bereich angekommen (" + arbeit.map((s) => s.wdh).join(", ") + ")";
  if (alleOben || fastOben) {
    if (hilfe && top > 0) { const leicht = schnitt != null && schnitt >= 3, neu = naechstesGewicht(top, geraet, leicht ? -2 : -1, x.u);
      return { text: geschafft + (leicht ? " und noch viel Luft gehabt" : "") + ". Heute " + (neu > 0 ? "nur noch " + last(neu) : "ohne Hilfe") + " mit " + ziel + " Wiederholungen, danach wieder steigern.", kg: neu, wdh: ziel, quelle2: leicht ? "Refalo u. a. 2023" : null }; }
    if (top === 0) return { text: "Letztes Mal alle Sätze mit " + bis + " geschafft. Heute 1 bis 2 Wiederholungen mehr oder eine schwerere Variante.", kg: null, wdh: bis + 1, mehr: true, grenze: 999 };
    const kann = Math.max(...arbeit.filter((s) => s.kg === top).map((s) => s.wdh + (s.rir || 0))), eins = naechstesGewicht(top, geraet, 1, x.u), noetig = sprungWdh(x.u, top, eins, ziel);
    if (noetig > bis && kann < noetig) return { text: "Letztes Mal alle Sätze mit " + bis + " geschafft. Der nächste Schritt auf " + last(eins) + " ist aber groß (" + Math.round((eins / top - 1) * 100) + " Prozent). Bleib bei " + last(top) + " und schaff je Satz eine Wiederholung mehr, bis etwa " + noetig + ".", kg: top, mehr: true, grenze: noetig, quelle: "Schoenfeld u. a. 2021" };
    const zwei = naechstesGewicht(top, geraet, 2, x.u), leicht = schnitt != null && schnitt >= 3 && kann >= sprungWdh(x.u, top, zwei, ziel), neu = leicht ? zwei : eins;
    return { text: geschafft + (leicht ? " und noch viel Luft gehabt" : "") + ". Heute " + gewText(x.u, neu) + " mit " + ziel + " Wiederholungen, danach wieder steigern.", kg: neu, wdh: ziel, quelle2: leicht ? "Refalo u. a. 2023" : null };
  }
  const leichterKg = (stufen, anteil) => !hilfe ? naechstesGewicht(top * anteil, geraet, stufen, x.u) : anteil < 1 ? Math.max(naechstesGewicht(top * 1.1, geraet, 0, x.u), naechstesGewicht(top, geraet, 1, x.u)) : naechstesGewicht(top, geraet, -stufen, x.u);
  if (top === 0) return { text: "Schaff je Satz eine Wiederholung mehr als letztes Mal, bis alle Sätze " + bereich + " haben.", kg: null, mehr: true };
  // ab 3.195: gleich viele Sätze vergleichen. Wer nur 2 statt 3 Sätze gemacht hat (wenig Zeit), hat nicht schlechter trainiert.
  const beiTop = (y) => (y ? y.saetze.filter((s) => s.ok && s.art !== "w" && s.kg === top).map((s) => s.wdh) : []), a1 = beiTop(l.x), a0 = beiTop(v && v.x), gleich = Math.min(a1.length, a0.length), summe = (a) => a.slice(0, gleich).reduce((p, n) => p + n, 0), alt = summe(a0), zuletzt = summe(a1);
  const zurueck = alt > 0 && zuletzt < alt && (arbeit.some((s) => s.rir === 0 || s.art === "f") || zuletzt < alt * 0.85);
  if (zurueck && arbeit.every((s) => s.wdh < ziel) && leichterKg(0, 0.9) !== top) { const leichter = leichterKg(0, 0.9);
    return { text: "Weniger geschafft als beim Training davor und unter dem Bereich. Heute " + last(leichter) + (hilfe ? " (etwas mehr Hilfe)" : " (etwa 10 Prozent weniger)") + ", danach wieder steigern.", kg: leichter, wdh: ziel }; }
  if (zurueck) return { text: "Letztes Mal weniger als beim Training davor. Bleib bei " + last(top) + " und versuch die Wiederholungen von davor zu schaffen.", kg: top, wieVor: a0 };
  // ab 3.195: Ist der Schritt zurück groß (kleine Hanteln) und fehlen nur wenige Wiederholungen, beim Gewicht bleiben, sonst springt es ewig hin und her
  const grob = !hilfe && Math.max(...arbeit.map((s) => s.wdh)) >= ziel - 3 && leichterKg(-1, 1) < top * 0.87;
  if (arbeit.every((s) => s.wdh < ziel) && schnitt === 0 && !grob && leichterKg(-1, 1) !== top) { const leichter = leichterKg(-1, 1);
    return { text: "Alle Sätze unter " + ziel + " und am Limit. Heute " + last(leichter) + ", damit du in den Bereich " + bereich + " kommst.", kg: leichter, wdh: ziel, quelle2: "Refalo u. a. 2023" }; }
  if (schnitt != null && schnitt >= 3 && arbeit.some((s) => s.wdh < bis)) return { text: "Letztes Mal im Schnitt " + kgText(Math.round(schnitt * 10) / 10) + " Wiederholungen in Reserve, also noch viel Luft. Bleib bei " + last(top) + " und geh je Satz näher ans Limit (1 bis 2 in Reserve), dann klappt die Steigerung schneller.", kg: top, mehr: true, quelle2: "Refalo u. a. 2023" }; /* ab 3.91 */
  if (bis > ziel && arbeit.every((s) => s.wdh >= ziel)) return { text: "Bleib bei " + last(top) + " und schaff je Satz eine Wiederholung mehr. " + (arbeit.length > 1 && frueh <= bis ? "Wenn ein Satz " + bis + " und die anderen mindestens " + mitte + " haben, " : "Wenn alle Sätze " + bis + " haben, ") + (hilfe ? "gibt es weniger Hilfe." : "geht es hoch."), kg: top, mehr: true };
  return { text: "Ziel noch nicht ganz erreicht. Bleib bei " + last(top) + " und schaff je Satz eine Wiederholung mehr, bis alle Sätze " + bereich + " haben.", kg: top, mehr: true };
}

// Feed und Freunde (ab 3.20) je Konto im Browser, damit die Reiter sofort etwas zeigen und im Hintergrund aktualisieren
function cacheSetzen(k, daten) { if (S.nutzer) ls.set(k, { uid: S.nutzer.uid, daten }); }
function cacheHolen(k) { const c = ls.get(k, null), ich = ichVorab(); return c && ich && c.uid === ich.uid ? c.daten : null; }
// Ab 3.26 (Fabian: „soll sich wie eine echte App anfühlen, auch offline“): Beim Start ist die Anmeldung erst nach einem Moment bekannt.
// Bis dahin gilt die zuletzt angemeldete Person (uid und Name aus kb-angemeldet), damit Feed, Freunde und Profil sofort aus dem Speicher erscheinen.
function ichVorab() { if (S.nutzer) return S.nutzer; const a = ls.get("kb-angemeldet", false); return a && a.uid ? a : null; }

/* Anmeldung über Firebase, der Abgleich selbst steht in 11-abgleich.js (ab 3.30 eigenes Projekt „fabians-kraftbuch“, Dokumente nutzer/<uid>/daten/gym-…; vorher gemeinsam mit dem Klausurtrainer) */
const FB = { laden: null };
// ab 3.228: Ohne Netz oder im toten WLAN geöffnet, scheiterte oder hing die Anmeldung an dieser einen Datei, obwohl sie gespeichert ist. Erst kurz das Netz, dann der Speicher.
async function cloudLesen() {
  try { return await (await fetch("cloud.json", { cache: "no-store", signal: AbortSignal.timeout ? AbortSignal.timeout(3000) : undefined })).json(); }
  catch (e) { return (await fetch("cloud.json")).json(); }
}
function fbLaden() {
  if (FB.laden) return FB.laden;
  FB.laden = (async () => {
    const roh = await cloudLesen();
    if (!roh || !roh.apiKey) throw new Error("ohne Firebase");
    const { alt, ...cfg } = roh; FB.alt = alt || null; // alt = altes gemeinsames Projekt, nur für die einmalige Übernahme (41-uebernahme.js)
    const v = "./firebase/12.19.0/";
    const [a, au, fs] = await Promise.all([import(v + "firebase-app.js"), import(v + "firebase-auth.js?v=2"), import(v + "firebase-firestore.js?v=2")]);
    Object.assign(FB, { a, au, fs, app: a.initializeApp(cfg) });
    FB.auth = au.getAuth(FB.app); FB.db = fs.getFirestore(FB.app);
    au.getRedirectResult(FB.auth).catch((e) => { S.fehler = "Anmeldung hat nicht geklappt (" + (e && e.code || "Fehler") + ")."; render(); });
    au.onAuthStateChanged(FB.auth, kontoGemeldet);
    return FB;
  })();
  FB.laden.catch(() => { FB.laden = null; FB.fehl = (FB.fehl || 0) + 1; });
  return FB.laden;
}
// ab 3.110.1 (Fabian: im Gym trotz Netz „Die Anmeldung lädt gerade nicht“, KI ging nicht): Schlug das Laden einmal fehl (Funkloch beim Öffnen), merkt sich
// Safari das Fehlschlagen der Firebase-Module bis zum Neuladen der Seite. Darum: bei Netz stiller Neuversuch, nach dem zweiten Fehlschlag einmal neu laden.
function fbNeuVersuch(neuLaden) {
  if (FB.auth || FB.laden || !navigator.onLine) return;
  fbLaden().catch(() => {
    if (!neuLaden && (FB.fehl || 0) < 2) return;
    const t = Number(sessionStorage.getItem("kb-fbneu") || 0); if (Date.now() - t < 120000) return;
    if (S.aktiv && !neuLaden) return; // mitten im Training nicht von selbst neu laden
    sessionStorage.setItem("kb-fbneu", String(Date.now())); sichern(); location.reload();
  });
}
window.addEventListener("online", () => fbNeuVersuch(false));
// Ab 3.247: Bei einem zweiten Google-Konto erst fragen (kontoPruefen), bis dahin gilt niemand als angemeldet und nichts geht in die Cloud.
function kontoGemeldet(u) {
  const dran = !u || kontoPruefen(u);
  if (!u && S.dialog && S.dialog.art === "konto-wahl") S.dialog = null;
  S.nutzer = (dran && u) || null; ls.set("kb-angemeldet", S.nutzer ? { uid: u.uid, displayName: u.displayName || "" } : false);
  if (S.nutzer) { Promise.resolve(abgleich()).then(() => uebernahmeNachlauf()).then(() => willkommenPruefen()); einladungAnnehmen(); } else { S.uebernahme = null; abgemeldet(); }
  render();
}
function anmelden() {
  S.fehler = null;
  if (FB.auth && FB.auth.currentUser && !S.nutzer) return kontoGemeldet(FB.auth.currentUser); // Frage weggetippt: noch einmal stellen
  if (!FB.auth) { fbLaden().then(() => { S.fehler = "Bitte noch einmal tippen."; render(); }, () => { S.fehler = "Die Anmeldung lädt gerade nicht. Bist du online?"; render(); if ((FB.fehl || 0) >= 2 && navigator.onLine) fbNeuVersuch(true); }); return; }
  FB.au.signInWithPopup(FB.auth, new FB.au.GoogleAuthProvider()).catch((e) => {
    const code = (e && e.code) || "";
    // Fenster blockiert oder hier nicht möglich (manche Web-Apps auf dem Home-Bildschirm): ganze Seite zu Google und zurück
    if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(code)) return FB.au.signInWithRedirect(FB.auth, new FB.au.GoogleAuthProvider()).catch((f) => { S.fehler = "Anmeldung hat nicht geklappt (" + ((f && f.code) || "Fehler") + ")."; render(); });
    S.fehler = code === "auth/unauthorized-domain" ? "Diese Adresse ist in Firebase noch nicht für die Anmeldung freigegeben." : /popup-closed|cancelled/.test(code) ? null : "Anmeldung hat nicht geklappt (" + (code || "Fehler") + "). Versuch es noch einmal.";
    render();
  });
}
function abmelden() { if (FB.auth) FB.au.signOut(FB.auth); }
// Ab 3.20 (Fabian: „Manchmal bugged die App beim Eintragen, die Tastatur geht nach einem Moment wieder zu“): render() baut alles neu,
// ein Neuzeichnen im Hintergrund (Abgleich fertig, Pause vorbei) nahm dem Eingabefeld den Fokus. Solange getippt wird, wartet es bis zum Verlassen des Felds.
function tipptGerade() { const el = document.activeElement; return !!(el && el.closest && el.closest("#app") && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !/^(checkbox|radio|button|submit|range|file)$/.test(el.type)))); }
// ab 3.271 (Fabians Aufnahme vom iPhone: beim Scrollen mit offener Tastatur wanderten „Weiter / Satz fertig“ und der Kopf mit): iOS verschiebt dann nicht die Seite, sondern den Ausschnitt
// über allem Festen, und meldet das erst hinterher. Nachführen per Skript hinkt darum immer. Im Training scrollt jetzt, solange ein Feld offen ist, #app selbst in einem Rahmen genau so hoch
// wie der freie Platz (.rahmen in stil.css). Die Seite hat dann nichts zu scrollen, Kopf und Leiste stehen still. Nur iPhone, nur schmal. Scrollen im Training daher immer über seitenRoll/rollen.
let rahmenEl = null, rahmenRoll = 0, rahmenUhr = 0, rahmenGeht = false, fokusRuhig = (f) => f.focus();
const textFeld = (el) => !!(el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !/^(checkbox|radio|button|submit|range|file|date|time|month|week|datetime-local|color)$/.test(el.type))));
const trainingsFeld = (el) => textFeld(el) && !!el.closest("#app .im-training");
function seitenRoll() { return rahmenEl ? rahmenEl.scrollTop : window.scrollY; }
function rollen(top, behavior) { (rahmenEl || window).scrollBy({ top, behavior: behavior || "auto" }); }
function rahmenAn() {
  if (rahmenEl || !rahmenGeht || innerWidth >= 700 || S.dialog) return; const app = document.getElementById("app"), y = window.scrollY;
  if (!app.rahmenHorcht) { app.rahmenHorcht = true; app.addEventListener("scroll", () => { if (!rahmenEl) return; rahmenRoll = Date.now(); window.dispatchEvent(new Event("rahmenscroll")); }, { passive: true }); }
  document.documentElement.classList.add("rahmen"); rahmenEl = app; app.scrollTop = y;
}
function rahmenAus() { if (!rahmenEl) return; const y = rahmenEl.scrollTop; rahmenEl = null; document.documentElement.classList.remove("rahmen"); window.scrollTo(0, y); }
// zurück zur normalen Seite: gleich, wenn das Training weg ist oder ein Fenster aufgeht, sonst erst, wenn die Tastatur unten ist und nichts mehr rollt
function rahmenPruefen() {
  clearTimeout(rahmenUhr); if (!rahmenEl) return;
  if (S.dialog || !rahmenEl.querySelector(".im-training")) return rahmenAus();
  if (trainingsFeld(document.activeElement)) return;
  if (document.documentElement.classList.contains("tastatur") || window.innerHeight - window.visualViewport.height > 120 || fingerDran() || Date.now() - rahmenRoll < 250) { rahmenUhr = setTimeout(rahmenPruefen, 150); return; }
  rahmenAus();
}
// iPhone-Tastatur (3.20): Dialoge passen sich dem sichtbaren Bereich an, damit das Eingabefeld der KI über der Tastatur bleibt.
if (typeof window !== "undefined" && window.visualViewport) {
  const vv = window.visualViewport, wurzel = document.documentElement, grob = matchMedia("(pointer: coarse)"); let tastWar = false, tastUhr = 0, zuBis = 0, voll = 0, breit = 0; // voll = Höhe ohne Tastatur, neu nach Drehen
  // ab 3.262 (Fabian: „dann entsteht auf einmal eine Lücke zwischen der Tastatur und dem Fenster, auf Instagram sieht das cleaner aus“): --tast = Höhe der Tastatur.
  // Gemessen im iPhone-Simulator (iOS 26.5, App vom Home-Bildschirm): innerHeight schrumpft bei offener Tastatur manchmal mit, darum gilt die größte Höhe ohne Tastatur.
  // „tast-geht“ läuft kurz beim Auf- und Zugehen (stil.css bewegt die Fenster mit).
  const zahlFeld = (el) => +/^(numeric|decimal|tel)$/.test((el && el.getAttribute("inputmode")) || ""), frei = []; // frei = sichtbare Höhe bei offener Tastatur, je Art
  const anpassen = () => { const seite = document.body.offsetHeight, /* zuerst lesen: mittendrin rechnete der Browser mit halb gesetzten Werten */ r = wurzel.style, hoch = vv.height * (vv.scale || 1); if (vv.width !== breit) { breit = vv.width; voll = 0; } if (!tipptGerade() && Date.now() >= zuBis && window.innerHeight - hoch < 1) voll = 0; voll = Math.max(voll, hoch, grob.matches ? window.innerHeight : 0);
    const tief = (grob.matches ? voll : window.innerHeight) - hoch, auf = tief > 120 && !(Date.now() < zuBis); r.setProperty("--vv-h", (auf || tief <= 120 ? vv.height : voll) + "px"); r.setProperty("--vv-top", vv.offsetTop + "px"); r.setProperty("--tast", (auf ? tief : 0) + "px");
    // ab 3.268: --grund-ende/--grund-h = wo in der Seite (nicht im Fenster) die Fläche hinter der Tastatur liegt (stil.css, body::after). Höchstens bis zum Seitenende, sonst würde die Seite immer länger.
    const oben = vv.pageTop === undefined ? window.scrollY + vv.offsetTop : vv.pageTop, ab = oben + vv.height, ende = auf ? Math.max(ab, Math.min(oben + voll, seite)) : oben + voll; r.setProperty("--grund-ende", ende + "px"); r.setProperty("--grund-h", (auf ? ende - ab : 0) + "px");
    if (auf && tipptGerade()) frei[zahlFeld(document.activeElement)] = vv.height;
    if (auf !== tastWar) { tastWar = auf; wurzel.classList.add("tast-geht"); clearTimeout(tastUhr); tastUhr = setTimeout(() => wurzel.classList.remove("tast-geht"), 450); }
    // ab 3.110.1 (Fabian: Tab-Leiste schwebte bei offenem Ziffernblock mitten im Bild): bei offener Tastatur sitzt die untere Leiste unten im sichtbaren Bereich, Tabs und KI-Knopf ausgeblendet
    wurzel.classList.toggle("tastatur", auf); wurzel.classList.toggle("tast-fokus", tipptGerade() && /^(numeric|decimal)$/.test(document.activeElement.getAttribute("inputmode") || ""))  /* ab 3.110.2: auch wenn Safari die Fensterhöhe selbst verkleinert */; };
  // ab 3.185: das Feld, in das getippt wird, bleibt über den Leisten sichtbar (nur beim Antippen und beim Aufgehen der Tastatur, nicht beim Scrollen)
  const feldZeigen = () => { anpassen(); if (vv.height > voll - 120) return; /* keine Tastatur: nichts verschieben */ const el = document.activeElement, u = document.querySelector("#app .unten"), blatt = el && el.closest && tipptGerade() && el.closest(".dialog");
    if (blatt) { if (wurzel.classList.contains("tast-geht")) return; /* erst, wenn das Fenster steht */ const mehr = el.getBoundingClientRect().bottom + 12 - vv.offsetTop - vv.height; if (mehr > 0 && blatt.scrollHeight > blatt.clientHeight + 1) blatt.scrollBy({ top: mehr, behavior: "smooth" }); return; } // ab 3.267: im Fenster scrollt das Fenster, nicht die Seite
    if (!u || !el || !el.matches || !el.matches(".satz input.zahl-eingabe") || !wurzel.classList.contains("tast-fokus") || !grob.matches) return;
    if (rahmenEl) { const q = el.getBoundingClientRect(), k = document.querySelector(".training-kopf"), auf = k ? k.getBoundingClientRect().bottom + 8 - q.top : 0; if (auf > 0) return rollen(-auf, "smooth"); }
    const leiste = (rahmenEl ? rahmenEl.getBoundingClientRect().top : vv.offsetTop) + vv.height - u.offsetHeight; /* im Rahmen ab dessen Oberkante: iOS verschiebt dort die Seite, die Zahlen von visualViewport passen dann nicht zu den gemessenen */ /* ab 3.189: gerechnet statt gemessen, mit „Bewegung reduzieren“ stand die Leiste beim Messen noch an der alten Stelle */
    const zuviel = el.getBoundingClientRect().bottom + 8 - leiste; if (zuviel > 0) rollen(zuviel, rahmenEl ? "smooth" : "auto"); };
  // ab 3.267: iOS schiebt beim Antippen eines Felds die ganze Seite hoch, das Fenster rutschte unter die Uhr und darunter blieb eine Lücke. Bekommt das Feld den Fokus,
  // während es kurz oben steht, lässt iOS das bleiben (ähnlich react-aria). Nur in Fenstern und nur bei einem kurzen Tipp: Wischen, Halten und die Cursor-Stelle bleiben beim System.
  if (window.CSS && CSS.supports("-webkit-touch-callout", "none") || window.__kb_ios) { let tipp = null; rahmenGeht = true;
    const feldBei = (e) => { const f = e.target.closest && e.target.closest("textarea, input"); return f && f !== document.activeElement && !f.disabled && !f.readOnly && textFeld(f) && (f.closest(".dialog") || (innerWidth < 700 && trainingsFeld(f) && !document.querySelector(".wisch-offen"))) ? f : null; };
    fokusRuhig = (f) => { if (trainingsFeld(f)) rahmenAn(); const st = f.style, war = [st.transform, st.opacity, st.transition];
      // ab 3.269: nicht mehr 2000 px darüber. War die Seite dahinter gescrollt, holte iOS das Feld von dort und riss Feed und Fenster mit (im Simulator gefilmt). iOS stellt das Feld in die
      // Mitte über der Tastatur; steht es beim Fokus schon dort, bewegt sich nichts. Höhe vom letzten Mal, beim ersten Mal geschätzt.
      const q = f.getBoundingClientRect(), z = zahlFeld(f), mitte = (frei[z] || (voll || vv.height) * (z ? .57 : .54)) / 2;
      st.transition = "none"; st.opacity = ".1"; st.transform = "translateY(" + Math.round(mitte - (q.top + q.bottom) / 2 + (rahmenEl ? rahmenEl.getBoundingClientRect().top : vv.offsetTop)) + "px)"; f.focus();
      requestAnimationFrame(() => { [st.transform, st.opacity, st.transition] = war; if (rahmenEl) feldZeigen(); /* erst jetzt steht das Feld an seinem echten Platz */ }); };
    document.addEventListener("touchstart", (e) => { const t = e.touches[0]; tipp = e.touches.length === 1 && t ? { f: feldBei(e), x: t.clientX, y: t.clientY, t: Date.now() } : null; }, { capture: true, passive: true });
    document.addEventListener("touchend", (e) => { const a = tipp, t = e.changedTouches[0]; tipp = null; if (!a || !a.f || !t || e.defaultPrevented || feldBei(e) !== a.f || Date.now() - a.t > 400 || Math.hypot(t.clientX - a.x, t.clientY - a.y) > 10) return;
      e.preventDefault(); fokusRuhig(a.f); }, { capture: true, passive: false }); }
  document.addEventListener("focusin", () => { if (tipptGerade()) zuBis = 0; if (trainingsFeld(document.activeElement)) rahmenAn(); setTimeout(feldZeigen, 50); });
  document.addEventListener("focusout", () => { if (rahmenEl) { clearTimeout(rahmenUhr); rahmenUhr = setTimeout(rahmenPruefen, 760); } setTimeout(() => { if (tastWar && !tipptGerade()) { zuBis = Date.now() + 700; setTimeout(anpassen, 720); } anpassen(); }); /* ab 3.267: gleich mit der Tastatur herunter, iOS meldet die neue Höhe erst später */ setTimeout(anpassen, 50); });
  vv.addEventListener("resize", () => { feldZeigen(); setTimeout(feldZeigen, 480); }); vv.addEventListener("scroll", anpassen); window.addEventListener("scroll", anpassen, { passive: true }); /* ab 3.110.2 */ feldZeigen();
}
// Ab 3.25 (Fabian: „manchmal verschwinden die Kommentare und Posts, bis man wieder auf den Reiter geht“): Safari meldet kein focusout,
// wenn das Feld beim Neuzeichnen entfernt wird. Dann blieb renderWartet hängen und schluckte jedes spätere leise Neuzeichnen. Jetzt wird nachgesehen.
// ab 3.28 (Fabian: „wenn man auf etwas drückt, scheint die App zu hängen, und teilweise schließt sich das Fenster wieder“): Lädt im Hintergrund etwas
// nach, während ein Finger auf dem Bildschirm liegt, baute render() den Knopf unter dem Finger neu. Safari verwirft dann den Tipp oder gibt ihn an
// den Hintergrund des Blatts weiter, der das Blatt schließt. Jetzt wartet leises Neuzeichnen, bis der Finger weg und der Klick durch ist.
let fingerBis = 0, fingerAuf = 0;
if (typeof document !== "undefined") {
  document.addEventListener("touchstart", () => { fingerAuf = performance.now(); }, { passive: true, capture: true });
  const los = () => { fingerAuf = 0; fingerBis = performance.now() + 450; };
  document.addEventListener("touchend", los, { passive: true, capture: true }); document.addEventListener("touchcancel", los, { passive: true, capture: true });
  document.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" || e.pointerType === "pen") fingerBis = performance.now() + 450; }, { passive: true, capture: true }); // Maus: kein Warten
}
let rollBis = 0; // ab 3.146: auch während die Seite nach dem Loslassen noch ausrollt, nicht neu zeichnen (das stoppte den Schwung)
if (typeof window !== "undefined") for (const art of ["scroll", "rahmenscroll"]) window.addEventListener(art, () => { const t = performance.now(); if (fingerBis && (t < fingerBis + 1500 || t < rollBis + 100)) rollBis = t + 200; }, { passive: true });
const fingerDran = () => (fingerAuf && performance.now() - fingerAuf < 1500) || performance.now() < fingerBis || performance.now() < rollBis; // performance.now: unabhängig von der Uhrzeit // höchstens 1,5 s, falls ein touchend verloren geht
function renderLeise() {
  if (fingerDran()) { if (S.renderNachFinger) return; S.renderNachFinger = true;
    const warten = () => { if (fingerDran()) return setTimeout(warten, 120); S.renderNachFinger = false; renderLeise(); }; return setTimeout(warten, 120); }
  if (!tipptGerade()) { S.renderWartet = false; return render(); }
  if (S.renderWartet) return; S.renderWartet = true;
  const pruefen = () => { if (!leiseFertig()) setTimeout(pruefen, 400); }; setTimeout(pruefen, 400);
}
// ab 3.28 ein fester Zuhörer für focusout statt einer je Aufruf (ein früher Aufruf konnte sonst den späteren um bis zu 0,4 s verzögern)
function leiseFertig() { if (!S.renderWartet) return true; if (tipptGerade()) return false; S.renderWartet = false; render(); return true; }
if (typeof document !== "undefined") document.addEventListener("focusout", () => setTimeout(leiseFertig, 0));
