/* ---------- Start ---------- */
const VERSION = "3.234.0";
S.db = standLesen("kb-db", istEintrag) || leereDb();
for (const k of ["uebungen", "vorlagen", "trainings", "koerper", "essen", "notizen"]) S.db[k] = S.db[k] || {};
if (S.db.plan === undefined) S.db.plan = null;
S.db.einst = { ...EINST_START, ...(S.db.einst || {}) };
standPruefen(); // ab 3.208: Kaputtes beiseitelegen, bevor etwas damit rechnet
zeitenPruefen(); // ab 3.191: Ausgangsstand für „was hat sich geändert“
S.aktiv = standLesen("kb-aktiv", (x) => istEintrag(x) && gutesTraining(x)); umziehen(); // ab 3.186
if (!window.__kb_test && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) document.documentElement.classList.add("bewegt");
document.documentElement.lang = S.db.einst.sprache || "de"; UEBUNGEN["sz-schraeg-skull"].name_en = "Incline EZ-Bar Skull Crusher";
Object.assign(UEBUNGEN["kabelcurl-einarmig"], { name_en: "Single-Arm Cable Curl", v: "curl", vt: "Kabel einarmig", vte: "Cable, single-arm", vh: 0 });
// iPhone (ab 3.6): Safari zeigt :active beim Antippen nur, wenn die Seite auf Berührungen hört
document.addEventListener("touchstart", () => {}, { passive: true });
// Das erste Zeichnen steht seit 3.149 in 90-los.js, also nach allen Teilen.
// Übungskatalog (ab 3.0): über 700 Übungen, Exercise data by RepDB (repdb.co). Die 50 eigenen Kennungen bleiben, ihre Namen und Muskeln auch.
const KATALOG_DA = fetch("katalog.json").then((r) => r.json()).then((j) => { for (const z of j.uebungen) { const e = Object.fromEntries(j.felder.map((n, i) => [n, z[i]])); if (!UEBUNGEN[e.id]) KATALOG[e.id] = { ...e, katalog: true }; else Object.assign(UEBUNGEN[e.id], { name_en: e.name_en, v: e.v, vt: e.vt, vte: e.vte, vh: e.vh, vn: e.vn, vne: e.vne, selten: e.selten, alt: e.alt }); }
  const roh = (id) => UEBUNGEN[id] || KATALOG[id]; // Varianten (ab 3.8): Hauptvariante zuerst, dann nach Gerät
  for (const u of [...Object.values(UEBUNGEN), ...Object.values(KATALOG)]) if (u.v && !u.aus) (VARIANTEN[u.v] = VARIANTEN[u.v] || []).push(u.id);
  for (const k in VARIANTEN) VARIANTEN[k].sort((a, b) => (roh(b).vh || 0) - (roh(a).vh || 0) || String(roh(a).vt).localeCompare(String(roh(b).vt), "de"));
  importReparatur(); /* ab 3.110 */ render(); }).catch(() => {});
// Firebase vorladen, damit sich das Google-Fenster noch im Tippen öffnet. War die Person angemeldet, gleich abgleichen.
if (!window.__kb_test) {
  const laden = () => fbLaden().catch(() => { setTimeout(() => fbNeuVersuch(false), 8000); });
  if (ls.get("kb-angemeldet", false)) laden(); else if (window.requestIdleCallback) requestIdleCallback(laden, { timeout: 3000 }); else setTimeout(laden, 1500);
  if (!HUELLE && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
let wegSeit = null; // ab 3.190: nach Mitternacht zeigte „Essen heute“ noch die Mahlzeiten von gestern, bis man woanders hin tippte
document.addEventListener("visibilitychange", () => { wachHalten(); if (document.visibilityState === "visible") { if (wegSeit && wegSeit !== new Date(jetzt()).toDateString()) renderLeise(); tick(); fbNeuVersuch(false); if (S.nutzer && S.sync !== "laeuft") abgleich(); if (!window.__kb_test) updatePruefen(false); } else { wegSeit = new Date(jetzt()).toDateString(); spaeterLaden(); } });
if (!window.__kb_test) setTimeout(() => updatePruefen(false), 4000);
// ab 3.228: Ist das Netz wieder da, sofort abgleichen. Vorher wartete ein Training aus dem Funkloch bis zu zehn Minuten auf den nächsten Versuch.
window.addEventListener("online", () => { if (S.nutzer && S.sync !== "laeuft") abgleich(); });
window.__kb = { VERSION, tabelleSpeichern, importLesen, updatePruefen, updateLaden, S, starteTraining, trainingBeenden, uebungSchieben, sicherungSpeichern, hochladen, abgemeldet, zielVon, umziehen, enText, uebungZusammenlegen, uebungTrennen, zusammenVorschlaege, notizTexte, sicherungLaden, importText, uebungenTreffer, verlaufUebung, sichern, unzulaessig, kontoDatenLoeschen, einladen, healthBefehl, planAenderungen, FB, importReparatur, wochenRangliste, importLesen, importUebung, importSicher, importVorschlaege, uebung, essenPostVon, fotoDaten, essenMakrosSetzen, FOTOS, abgleich, renderLeise, aussehenSetzen, feedLaden, postVon, bildVerkleinern, gymStand, freundeLaden, gymBefreunden, einladungAusAdresse, render, zeige, rekorde, empfehlung, vorschlag, trainingRueckmeldung, stagnation, bereiche, satzKurz, naechstesGewicht, standardBereich, mische, planErstellen, planRueckmeldung, PLAN_STANDARD, planMuskeln, planKg, planGewicht, planAenderungen, muskelnVon, scheibenFuer, gewichtTrend, arbeitsGewicht, bilder: BILDER, rueckgaengig: () => rueckgaengig(), trEditUebungenDazu: (i) => trEditUebungenDazu(i), trNachtragen: (i) => trNachtragen(i) }; // für die Tests

// Updates (ab 3.29, Fabian: „wenn es Updates gibt, muss man die App schließen und wieder öffnen, und teilweise kommt selbst dann nicht das neue Update“).
// Grund: Der Service Worker zeigt die Seite sofort aus dem Speicher und holt die neue erst im Hintergrund, man war also immer ein Öffnen hinterher.
// Jetzt fragt die App beim Öffnen, beim Zurückkehren, beim Herunterziehen und über „Nach Update suchen“ (Einstellungen) die Seite frisch ab.
// ab 3.179: Gefragt wird nur noch die winzige version.json. Vorher lud jedes Öffnen die ganze Seite (rund 270 KB) und legte jedes Mal eine Kopie in den Speicher.
// Gibt es eine neue Version, leert sie den Seitenspeicher und lädt neu (Trainings und Einstellungen liegen im Browser und bleiben).
// ab 3.146 (Fabian: „dass da was lädt, was neu lädt“): Von selbst lädt die App nie mehr, während man sie ansieht. Eine neue Version wird im
// Hintergrund geholt und erst geladen, wenn man die App verlässt. Sofort geht es weiter über Herunterziehen und „Nach Update suchen“.
async function updatePruefen(sofort) {
  if (HUELLE) return false; // in der Store-App kommt Neues nur über den Store (Apple 2.5.2)
  try {
    const r = await fetch("version.json?v=" + Date.now(), { cache: "no-store" }); if (!r.ok) return false;
    const neu = (await r.json()).version; if (!neu || neu === VERSION) { if (sofort === "knopf") { S.hinweis = "Du hast die neueste Version (" + VERSION + ")."; render(); } return false; }
    S.neueVersion = neu;
    if (sofort && !(sofort === true && S.aktiv)) { await updateLaden(); return true; } // ab 3.228: Herunterziehen lädt nicht mitten im Training neu
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update().catch(() => {});
    return true;
  } catch (e) { return false; }
}
// Beim Verlassen neu laden, aber nur, wenn dabei nichts verloren geht. Die neue Seite liegt dann schon im Speicher, deshalb wird nichts gelöscht.
function spaeterLaden() {
  if (!S.neueVersion || S.aktiv || S.timer || S.dialog || S.trEdit || S.laufAuf || tipptGerade()) return;
  sichern(); location.reload();
}
// ab 3.228: Erst die neue Seite in den Speicher, dann neu laden. Vorher wurde der Speicher zuerst geleert: brach das Netz dann ab (Keller),
// ging die App gar nicht mehr auf, und die Anmelde-Bausteine kamen bis zur nächsten Version nicht zurück in den Speicher.
async function updateLaden() {
  S.hinweis = "Update wird geladen …"; renderLeise();
  if (!(await neueSeiteHolen())) { S.hinweis = "Das Netz reicht gerade nicht für das Update. Die App läuft so weiter."; render(); return; }
  sichern(); location.reload();
}
async function neueSeiteHolen() {
  const frist = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    const reg = window.caches && navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (!reg) return true; // ohne Speicher lädt Neuladen ohnehin aus dem Netz
    await Promise.race([reg.update().catch(() => {}), frist(8000)]);
    const w = reg.installing || reg.waiting;
    if (w) await Promise.race([frist(20000), new Promise((ok) => { const da = () => { if (w.state === "activated" || w.state === "redundant") ok(); }; w.addEventListener("statechange", da); da(); })]);
    for (const k of await caches.keys()) {
      if (!k.startsWith("kraftbuch-") || k === "kraftbuch-bilder-1") continue;
      const r = await (await caches.open(k)).match("./"), v = r && /const VERSION = "(\d[^"]*)"/.exec(await r.text());
      if (v && v[1] !== VERSION) return true;
    }
  } catch (e) { /* nicht sicher da: nicht neu laden */ }
  return false;
}
