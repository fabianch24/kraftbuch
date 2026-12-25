/* Großer Bildschirm (ab 3.206, PC und Tablet quer). Erst ab 1000 px Breite und 600 px Höhe, am Handy (auch quer) ändert sich nichts.
   Reiter stehen links, Übersichten in zwei Spalten, Verlauf und Übungen als Liste neben den Einzelheiten. Die Spalten rutschen per CSS
   selbst untereinander, wenn der Platz nicht reicht. Funktionen statt const: diese Datei wird vor dem ersten Zeichnen nur deklariert. */
const BREIT_FRAGE = "(min-width: 1000px) and (min-height: 600px)";
function breit() { return !!(window.matchMedia && matchMedia("(min-width: 1000px) and (min-height: 600px)").matches); }
if (window.matchMedia) { const m = matchMedia(BREIT_FRAGE); if (m.addEventListener) m.addEventListener("change", () => render()); }
// Zwei Spalten am großen Bildschirm, sonst alles untereinander wie bisher. Bliebe eine Spalte leer (noch keine Daten), auch untereinander.
function spalten(links, rechts) {
  const voll = (x) => [x].flat(Infinity).some(Boolean);
  return breit() && voll(links) && voll(rechts) ? h("div", { class: "spalten" }, h("div", { class: "spalte" }, links), h("div", { class: "spalte" }, rechts)) : [links, rechts];
}
// Liste links, Einzelheiten rechts. Die Liste scrollt für sich und behält beim Neuzeichnen ihre Stelle.
function nebeneinander(liste, detail, wahl) {
  const l = h("div", { class: "md-liste", "data-k": "md-liste" }, liste), m = wahl && l.querySelector('[data-k="' + wahl + '"]');
  if (m) m.setAttribute("aria-current", "true");
  return h("div", { class: "md" }, l, h("div", { class: "md-detail", "data-k": "md-detail" }, detail));
}
// Aus der Liste heraus bleibt man in der Liste: Training bzw. Übung erscheint rechts daneben.
function breitZiel(ansicht, para, o) {
  if (ansicht === "tr" && S.ansicht === "verlauf") return ["verlauf", { teil: "verlauf", id: para.id }, { ...o, oben: true }];
  if (ansicht === "uebung" && S.ansicht === "uebungen") return ["uebungen", { suche: S.para.suche, gruppe: S.para.gruppe, id: para.id }, { ...o, oben: true }];
  return [ansicht, para, o];
}
function verlaufBreit(kopf) {
  const alle = trainingsNeu(); if (!breit() || !alle.length) return [kopf, viewVerlauf()];
  const tr = S.db.trainings[S.para.id]; if (!tr || tr.weg) S.para.id = alle[0].id;
  return [kopf, nebeneinander(viewVerlauf(), viewTraining(), "tr-" + S.para.id)];
}
function uebungenBreit() {
  const liste = viewUebungen(); if (!breit()) return liste;
  if (!S.para.id || !uebung(S.para.id)) { const t = trainingsNeu()[0]; S.para.id = t && t.uebungen[0] ? t.uebungen[0].u : "bankdruecken"; }
  const detail = viewUebung(), auswahl = liste[3] && liste[3].querySelector('[data-k="uebung-' + S.para.id + '"]');
  if (auswahl) auswahl.setAttribute("aria-current", "true");
  return nebeneinander(liste, detail);
}
// Tastatur am PC: Enter geht ins nächste Feld (Umschalt+Enter zurück). Beim Nachtragen führt es bis „+ Satz“, dort legt Enter den Satz an.
// Im laufenden Training hakt Enter bei den Wiederholungen den Satz ab.
if (typeof document !== "undefined") document.addEventListener("keydown", (e) => {
  const el = e.target; if (e.key !== "Enter" || e.isComposing || !el || !el.matches || !breit()) return;
  const feld = (s) => document.querySelector(s);
  const hin = (z) => { if (z) { z.focus(); if (z.select) z.select(); } }; // Inhalt markiert: gleich drüberschreiben
  if (el.matches(".satz-edit input, [data-k^=edit-satz-dazu-]")) {
    e.preventDefault();
    if (el.tagName === "BUTTON") { const xi = el.getAttribute("data-k").split("-").pop(); el.click();
      const neu = [...document.querySelectorAll('[data-k="edit-ue-' + xi + '"] .satz-edit input')], erstes = neu[neu.length - 2] || neu[neu.length - 1]; hin(erstes); return; }
    const alle = [...document.querySelectorAll(".satz-edit input, [data-k^=edit-satz-dazu-]")], z = alle[alle.indexOf(el) + (e.shiftKey ? -1 : 1)]; hin(z);
  } else if (el.matches(".satz input.zahl-eingabe") && matchMedia("(pointer: fine)").matches) {
    e.preventDefault();
    const [art, xi, si] = el.getAttribute("data-k").split("-");
    if (art === "kg") { const w = feld('[data-k="wdh-' + xi + "-" + si + '"]'); hin(w); return; }
    const ok = feld('[data-k="ok-' + xi + "-" + si + '"]'); if (!ok) return; ok.click();
    const z = [...document.querySelectorAll(".satz input.zahl-eingabe:not(:disabled)")].find((i) => { const [, a, b] = i.getAttribute("data-k").split("-"); return +a > +xi || (+a === +xi && +b > +si); }); hin(z);
  }
});
// Kurven am großen Bildschirm mit mehr Zeichenfläche, damit Schrift und Punkte nicht mitwachsen.
function diagrammBreite() { return S.ansicht === "uebung" || window.innerWidth >= 1400 ? 620 : 420; }
