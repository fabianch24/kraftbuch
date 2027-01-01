/* ---------- ab 3.272: Training als eigener Modus (Fabian: „soll sich wie eine echte iPhone-App anfühlen“) ----------
   Läuft ein Training und ist es offen, liegt es als Blatt über der App: keine untere Leiste, kein KI-Knopf, die Pause sitzt am unteren Rand.
   Verkleinert (S.trKlein) liegt die App wieder da, darunter eine schmale Leiste mit Name, Zeit und Pause. Das Training läuft weiter.
   S.trKlein wird nicht gespeichert: nach dem Neuladen ist das Training wieder offen. Funktionen statt const (vor dem ersten Zeichnen nur deklariert). */
function trainingOffen() { return !!S.aktiv && S.ansicht === "training" && !S.trKlein; }
function trainingOeffnen() { S.trKlein = false; zeige("training"); }
function trainingKlein() {
  const m = $app.querySelector("main.im-training"), u = $app.querySelector(".unten");
  if (m && blattBewegt()) blattAbbild(m, u, "blatt-geist weg");
  S.trKlein = true; S.stapel = []; zeige("training");
}
function blattBewegt() { return document.documentElement.classList.contains("bewegt") && !breit() && !matchMedia("(prefers-reduced-motion: reduce)").matches; }
// Abbild der alten Seite, damit beim Auf- und Zuschieben nichts ins Leere fährt. Ohne data-k und Rollen, damit nichts es anfasst oder vorliest.
function blattAbbild(main, unten, klasse) {
  const ohne = (el) => { for (const x of [el, ...el.querySelectorAll("*")]) for (const a of ["data-k", "data-sort", "data-lang", "data-wisch", "role", "id", "aria-label", "aria-modal"]) x.removeAttribute(a); return el; };
  const seite = ohne(main.cloneNode(true)); seite.classList.remove("rein", "blatt-auf"); seite.style.transform = "translateY(" + -seitenY() + "px)";
  const huelle = h("div", { class: klasse, "aria-hidden": "true" }, seite, unten ? ohne(unten.cloneNode(true)) : null);
  huelle.inert = true; document.body.append(huelle); setTimeout(() => huelle.remove(), 340);
}
// Kopf im Training: verkleinern, Name mit Dauer und Stelle, fertig
function trainingKopf(A) {
  const n = naechsterSatz(), von = A.uebungen.length, i = n ? n.xi + 1 : von;
  return h("header", { class: "kopf training-kopf" },
    h("div", { class: "tk-zeile" },
      h("button", { type: "button", class: "tk-ab", "data-k": "tr-klein", "aria-label": "Training verkleinern", onclick: trainingKlein }, ic("ab")),
      h("div", { class: "tk-mitte" },
        h("input", { class: "titel-eingabe", "data-k": "name", value: nameZeigen(A.name), "aria-label": "Name des Trainings", oninput: (e) => { A.name = e.target.value; ls.set("kb-aktiv", A); } }),
        h("p", { class: "tk-unter" }, h("span", { class: "zahl", "data-k": "dauer" }, uhr((jetzt() - A.start) / 1000)),
          von ? h("span", { "data-k": "tk-stelle" }, zwei(" · Übung " + i + " von " + von, " · Exercise " + i + " of " + von)) : null)),
      knopf("Fertig", () => { S.dialog = { art: "beenden" }; render(); }, "beenden", "klein tk-fertig")));
}
// Die schmale Leiste über der unteren Leiste, solange das Training läuft und nicht offen ist
function miniLeiste() {
  return h("button", { type: "button", class: "laeuft", "data-k": "zum-training", onclick: trainingOeffnen },
    h("span", { class: "punkt" }), h("span", { class: "dehn" }, S.aktiv.name),
    S.timer ? h("span", { class: "mini-pause" }, "Pause ", h("b", { class: "zahl", "data-k": "timer-zeit" }, "")) : null,
    h("span", { class: "zahl", "data-k": "dauer" }, uhr((jetzt() - S.aktiv.start) / 1000)));
}
