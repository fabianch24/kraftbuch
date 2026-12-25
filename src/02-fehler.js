/* ---------- Fehler auffangen und „Problem melden“ (ab 3.208) ----------
   Läuft als einer der ersten Teile, damit auch ein Fehler beim Start keinen weißen Bildschirm hinterlässt. Deshalb nur einfaches DOM und
   nichts aus späteren Teilen voraussetzen (alles in try). Nichts wird von selbst verschickt. */
const zweiSprachen = (de, en) => (document.documentElement.lang === "en" ? en : de);
let letzterFehler = null;
const VERSION_FRUEH = ""; // setzt bauen.py aus 40-start.js, damit auch ein Fehler beim Start die Version nennt
// Fehlermeldungen können Inhalte enthalten (etwa ein Stück der gespeicherten Daten). Alles in Anführungszeichen, Adressen und Mails fliegen raus.
function fehlerSauber(text) {
  return String(text || "").replace(/(reading |setting |property )?(["'`„“])((?:(?!\2)[^\n]){0,80})\2?/g, (m, vor, z, innen) => (vor ? vor + "'" + innen.replace(/[^\w$]/g, "") + "'" : "…"))
    .replace(/\b\w+:\/\/\S+/g, "…").replace(/\S+@\S+/g, "…").replace(/\s+/g, " ").slice(0, 160);
}
function fehlerMerken(e) {
  try {
    const name = (e && e.name) || "Error", stelle = /:(\d+):(\d+)/.exec((e && e.stack) || "");
    letzterFehler = { name, text: fehlerSauber(e && e.message !== undefined ? e.message : e), stelle: stelle ? stelle[1] + ":" + stelle[2] : "", am: Date.now() };
    letzterFehler.version = VERSION_FRUEH;
    localStorage.setItem("kb-fehler", JSON.stringify(letzterFehler));
    console.error(e);
  } catch (x) { /* nie selbst scheitern */ }
}
function meldungText() {
  let f = letzterFehler, version = VERSION_FRUEH, ansicht = "?", voll = false;
  try { f = f || JSON.parse(localStorage.getItem("kb-fehler") || "null"); } catch (e) {}
  try { ansicht = S.ansicht; voll = !!S.speicherVoll; } catch (e) {}
  const app = !!(navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches)), ja = (x) => (x ? zweiSprachen("ja", "yes") : zweiSprachen("nein", "no"));
  return [zweiSprachen("Was ist passiert? (bitte hier schreiben)", "What happened? (please write here)"), "", "",
    zweiSprachen("--- Technische Angaben, ohne Trainings, Namen oder Gesundheitsdaten ---", "--- Technical details, no workouts, names or health data ---"),
    "Version: " + version,
    zweiSprachen("Gerät und Browser: ", "Device and browser: ") + navigator.userAgent,
    zweiSprachen("Bildschirm: ", "Screen: ") + window.innerWidth + " × " + window.innerHeight + zweiSprachen(", als App: ", ", installed: ") + (window.KB_HUELLE ? "Store-App " + window.KB_HUELLE.plattform : ja(app)),
    zweiSprachen("Online: ", "Online: ") + ja(navigator.onLine !== false) + zweiSprachen(", Speicher voll: ", ", storage full: ") + ja(voll),
    zweiSprachen("Ansicht: ", "View: ") + ansicht,
    zweiSprachen("Letzter Fehler: ", "Last error: ") + (f ? f.name + ": " + f.text + (f.stelle ? " (" + f.stelle + ")" : "") + ", " + new Date(f.am).toISOString().slice(0, 16).replace("T", " ") + " UTC" + (f.version && f.version !== version ? ", Version " + f.version : "") : zweiSprachen("keiner", "none"))].join("\n");
}
const meldungAdresse = (an, text) => "mailto:" + an + "?subject=" + encodeURIComponent(zweiSprachen("Kraftbuch: Problem melden", "Kraftbuch: report a problem")) + "&body=" + encodeURIComponent(text);
// Sicherung ohne alles: die gespeicherten Texte so, wie sie im Browser liegen. Geht auch, wenn sonst nichts mehr geht.
function notfallDatei() {
  const roh = (k) => { try { const v = localStorage.getItem(k); try { return JSON.parse(v); } catch (e) { return v; } } catch (e) { return null; } };
  const db = roh("kb-db"), aus = db && typeof db === "object" ? { ...db, abgl: undefined } : { unlesbar: db };
  aus.laufendesTraining = roh("kb-aktiv"); aus.defekt = roh("kb-defekt");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(aus, null, 1)], { type: "application/json" }));
  a.download = "kraftbuch-notfall-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function notfallZeigen() {
  try {
    try { document.documentElement.lang = JSON.parse(localStorage.getItem("kb-db")).einst.sprache || "de"; } catch (e) {} // beim Start steht die Sprache noch nicht fest
    const app = document.getElementById("app"), el = (t, text, k, cls) => { const x = document.createElement(t); if (text) x.textContent = text; if (k) x.setAttribute("data-k", k); if (cls) x.className = cls; return x; };
    const intro = document.getElementById("intro"); if (intro) intro.remove();
    document.documentElement.classList.remove("gesperrt");
    const seite = el("main", "", "notfall", "seite"), karte = el("section", "", "", "karte stapel");
    karte.setAttribute("role", "alert");
    karte.append(el("h1", zweiSprachen("Da ist etwas schiefgegangen", "Something went wrong")),
      el("p", zweiSprachen("Deine Daten liegen weiter auf diesem Gerät. Sicher sie zur Vorsicht als Datei.", "Your data is still on this device. To be safe, save it as a file.")));
    const knopfN = (text, k, cls, was) => { const b = el("button", text, k, "knopf " + cls); b.type = "button"; b.addEventListener("click", was); karte.append(b); };
    knopfN(zweiSprachen("Neu laden", "Reload"), "notfall-neu", "haupt breit", () => location.reload());
    knopfN(zweiSprachen("Zum Start", "Go to start"), "notfall-start", "zweit breit", () => { try { sessionStorage.clear(); history.replaceState(null, "", location.pathname + location.search); } catch (e) {} location.reload(); });
    knopfN(zweiSprachen("Sicherung speichern", "Save backup"), "notfall-sicherung", "zweit breit", notfallDatei);
    let an = ""; try { an = KONTAKT; } catch (e) {}
    const text = meldungText(), det = el("details"), pre = el("pre", text, "notfall-text", "meldung-text");
    det.append(el("summary", zweiSprachen("Problem melden", "Report a problem"), "notfall-melden"), el("p", zweiSprachen("Diesen Text kannst du per E-Mail schicken an ", "You can email this text to ") + an), pre);
    if (an) { const a = el("a", zweiSprachen("E-Mail öffnen", "Open email"), "notfall-mail", "knopf zweit breit"); a.href = meldungAdresse(an, text); det.append(a); }
    karte.append(det); seite.append(karte); app.replaceChildren(seite);
  } catch (e) { console.error(e); }
}
const nurNetz = /fetch|network|load failed|aborted|offline/i; // Netzfehler sind keine Programmfehler
window.addEventListener("error", (e) => {
  if (!e.error) return; fehlerMerken(e.error);
  setTimeout(() => { const app = document.getElementById("app"); if (app && !app.firstChild) notfallZeigen(); }, 0);
});
window.addEventListener("unhandledrejection", (e) => { const r = e.reason; if (r && /^(TypeError|ReferenceError|RangeError|SyntaxError)$/.test(r.name) && !nurNetz.test(r.message)) fehlerMerken(r); });
