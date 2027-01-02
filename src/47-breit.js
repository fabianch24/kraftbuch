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
// ab 3.280 (Umbau): Startseite und Fortschritt stehen schon am Tablet hochkant (ab 768 Punkt Breite) in zwei Spalten
const ZWEI_FRAGE = "(min-width: 768px) and (min-height: 600px)"; // Handy quer bleibt einspaltig
if (window.matchMedia) { const m = matchMedia(ZWEI_FRAGE); if (m.addEventListener) m.addEventListener("change", () => render()); }
function zweiSpalten(links, rechts) {
  const voll = (x) => [x].flat(Infinity).some(Boolean);
  return window.matchMedia && matchMedia(ZWEI_FRAGE).matches && voll(links) && voll(rechts) ? h("div", { class: "spalten zwei" }, h("div", { class: "spalte" }, links), h("div", { class: "spalte" }, rechts)) : [links, rechts];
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
// Vorlagen am großen Bildschirm (ab 3.207): links alle Vorlagen, in der Mitte das Bearbeiten, rechts die Übungen zum Antippen.
function vorlageBreit(v, editor) {
  const alle = lebend(S.db.vorlagen).sort((a, b) => (a.ordner || "").localeCompare(b.ordner || "", "de") || (a.plan ? 0 : 1) - (b.plan ? 0 : 1) || a.name.localeCompare(b.name, "de"));
  const zeilen = []; let ordner = "";
  for (const x of alle) {
    if ((x.ordner || "") !== ordner) { ordner = x.ordner || ""; zeilen.push(h("h3", { class: "klein leise" }, ordner)); }
    zeilen.push(h("button", { type: "button", class: "vl-zeile", "data-k": "vl-" + x.id, "aria-current": x.id === v.id ? "true" : null, onclick: () => { if (x.id !== v.id) zeige("vorlage", { id: x.id, zurueck: S.para.zurueck }); } },
      h("span", { class: "fett" }, x.name), h("span", { class: "klein leise" }, x.uebungen.length + (x.uebungen.length === 1 ? " Übung" : " Übungen"))));
  }
  return h("div", { class: "vl" },
    h("nav", { class: "vl-liste md-liste", "data-k": "vl-liste", "aria-label": "Vorlagen" }, h("h2", null, "Vorlagen"), zeilen, knopf([ic("plus"), "Neue Vorlage"], neueVorlage, "vl-neu", "zweit breit")),
    h("div", { class: "vl-editor" }, editor),
    sammlungTeil(v));
}
// Die Sammlung neben der Vorlage: Antippen oder Enter in der Suche fügt die Übung sofort hinzu.
function sammlungTeil(v) {
  const F = S.sammlung || (S.sammlung = { suche: "", gruppe: null });
  const dazu = (u) => { const id = bevorzugteVariante(u.id);
    if (v.uebungen.some((x) => x.u === id)) { S.hinweis = "Steht schon in der Vorlage."; return render(); }
    vorlageDazu(v, [id]); S.para.offen = null; merkeAnsicht(); render(); };
  const zeile = (u) => { const drin = v.uebungen.some((x) => x.u === bevorzugteVariante(u.id));
    return h("button", { type: "button", class: "zeile ue-zeile" + (drin ? " an" : ""), "data-k": "sam-" + u.id, onclick: () => dazu(u) }, daumen(u.id),
      h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, listenName(u)), h("span", { class: "klein leise" }, listenUnter(u))), h("span", { class: "auswahl" }, drin ? ic("haken") : ic("plus"))); };
  const liste = h("div", { class: "wahl-liste sam-liste", "data-k": "sam-liste" });
  const fuellen = () => liste.replaceChildren(...mitMehr(uebungenTreffer(F.suche, F.gruppe), zeile, 40), ...uebersetzt([nichtsGefunden(F.suche, F.gruppe, () => { F.gruppe = null; render(); })].filter(Boolean)));
  fuellen();
  return h("section", { class: "vl-sammlung", "data-k": "sammlung" }, h("h2", null, "Übungen hinzufügen"),
    h("input", { class: "suche", type: "search", "data-k": "sam-suche", placeholder: "Übung suchen", value: F.suche, oninput: (e) => { F.suche = e.target.value; fuellen(); },
      onkeydown: (e) => { if (e.key !== "Enter") return; e.preventDefault(); const u = F.suche.trim() && uebungenTreffer(F.suche, F.gruppe)[0]; if (u) dazu(u); } }),
    h("div", { class: "chips", role: "group", "aria-label": "Muskelgruppe" }, ["Alle", ...sichtbareGruppen()].map((g) => h("button", { type: "button", "data-k": "sam-gruppe-" + g, "aria-pressed": (F.gruppe || "Alle") === g ? "true" : "false", onclick: () => { F.gruppe = g === "Alle" ? null : g; render(); } }, g))),
    liste);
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
