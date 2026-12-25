/* ab 3.193: bedienbar mit Tastatur und Vorlesefunktion.
   render() baut die Seite neu auf, dabei ging der Fokus jedes Mal verloren. Er wird jetzt an dieselbe Stelle (data-k) zurückgesetzt.
   Eingabefelder nur bei Bedienung mit der Tastatur, sonst ginge beim Antippen die Handy-Tastatur wieder auf. */
let mitTaste = false;
if (typeof document !== "undefined") {
  document.addEventListener("keydown", (e) => { if (e.key === "Tab" || e.key === "Enter" || e.key === " ") mitTaste = true; }, true);
  document.addEventListener("pointerdown", () => { mitTaste = false; }, true);
  document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === "z" || e.key === "Z") && S.rueck && Array.isArray(S.hinweis) && !(e.target.tagName && (fokusFeld(e.target) || e.target.isContentEditable))) { e.preventDefault(); rueckgaengig(); } }); // ab 3.220: am PC wie gewohnt mit Strg/Cmd+Z
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.isComposing && !e.defaultPrevented && S.dialog && S.dialogZu) { e.preventDefault(); S.dialogZu(); } });
}
const fokusFeld = (el) => /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|button|file)$/.test(el.type);
const fokusAuf = (el) => { if (el && !el.disabled && (mitTaste || !fokusFeld(el))) el.focus({ preventScroll: true }); return !!el && document.activeElement === el; };
function fokusMerken() {
  const el = typeof document !== "undefined" && document.activeElement;
  return el && el !== document.body && el.closest && el.closest("#app") ? { k: el.getAttribute("data-k") } : null;
}
// vorher: Ergebnis von fokusMerken() vor dem Neuzeichnen. neuAnsicht: die Ansicht hat gewechselt. dialogWar: vorher war ein Fenster offen.
function fokusSetzen(wurzel, vorher, neuAnsicht, dialogWar) {
  const fenster = wurzel.querySelector("[role=dialog]"), wahl = (k) => k && wurzel.querySelector('[data-k="' + CSS.escape(k) + '"]');
  if (fenster && !dialogWar) S.fensterVon = vorher && vorher.k; // hierhin zurück, wenn das Fenster zugeht
  if (document.activeElement && document.activeElement !== document.body) return;
  if (fenster) { fenster.tabIndex = -1; const el = dialogWar && vorher && wahl(vorher.k); if (!(el && fenster.contains(el) && fokusAuf(el))) fenster.focus({ preventScroll: true }); return; }
  if (dialogWar) { const von = S.fensterVon; S.fensterVon = null; if (fokusAuf(wahl(von))) return; }
  else if (!vorher) return;
  else if (fokusAuf(wahl(vorher.k))) return;
  if (neuAnsicht || dialogWar) { const m = wurzel.querySelector("main"); if (m) { m.tabIndex = -1; m.focus({ preventScroll: true }); } }
}
// Meldungen für die Vorlesefunktion (Hinweise, Pausenende). Das Feld bleibt stehen: in neu eingefügten Elementen wird oft nichts vorgelesen.
let ansageFeld = null, ansageUhr = null;
function ansageBereit() {
  if (!ansageFeld) { ansageFeld = document.createElement("div"); ansageFeld.id = "ansage"; ansageFeld.className = "nur-vorlesen"; ansageFeld.setAttribute("role", "status"); ansageFeld.setAttribute("aria-live", "polite"); ansageFeld.setAttribute("translate", "no"); document.body.append(ansageFeld); }
  return ansageFeld;
}
function ansage(text) { const el = ansageBereit(); el.textContent = ""; clearTimeout(ansageUhr); ansageUhr = setTimeout(() => { el.textContent = enText(text); }, 80); }
if (typeof document !== "undefined" && document.body) ansageBereit();
