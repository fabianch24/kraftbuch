/* Uhr über den ganzen Bildschirm (ab 3.260, Fabian: „wenn man gerade bei einer Übung ist, soll man dann wirklich nur das sehen“).
   Ab 3.262 nur bei Übungen auf Zeit (Plank, Ausdauer), die Satzpause bleibt die kleine Leiste. Fein gezeichnet, Gold auf Dunkel,
   in jedem Design gleich. Oben steht nichts: dort verwischt das iPhone (Fabian, Bild vom 30.12.).
   „Training ansehen“ macht sie klein (S.aktiv.stoppuhr.klein, gilt für diese eine Uhr, übersteht Neuladen).
   In den Tests aus, außer window.__kb_voll ist gesetzt. */
const VOLL_UMFANG = 2 * Math.PI * 80;
function vollDa() {
  const A = S.aktiv, l = A && A.stoppuhr;
  return !!(l && !l.klein && A.uebungen[l.xi] && S.ansicht === "training" && !S.dialog && (!window.__kb_test || window.__kb_voll));
}
function vollKlein(klein) {
  if (!S.aktiv || !S.aktiv.stoppuhr) return;
  S.aktiv.stoppuhr.klein = klein; aktivSichern(); render();
}
const vollWort = (de, en) => (S.db.einst.sprache === "en" ? en : de);
function vollKranz() {
  const t = document.createElement("template");
  const kreis = (r, farbe, breite, mehr) => '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="' + farbe + '" stroke-width="' + breite + '"' + (mehr || "") + "/>";
  const oben = ' transform="rotate(-90 90 90)"', teil = 2 * Math.PI * 87 / 60;
  t.innerHTML = '<svg class="voll-kranz" viewBox="0 0 180 180" aria-hidden="true">' +
    kreis(87, "#4A4739", 3.5, ' stroke-dasharray="0.45 ' + (teil - 0.45).toFixed(3) + '"' + oben) +
    kreis(80, "#24231F", 1.5) + kreis(80, "currentColor", 2.5, ' class="voll-bogen" stroke-linecap="round" stroke-dasharray="0 ' + VOLL_UMFANG + '"' + oben) +
    '<circle class="voll-spitze" cx="90" cy="10" r="3" fill="currentColor"/></svg>';
  return t.content.firstChild;
}
function vollUhr(meldung) {
  const A = S.aktiv, l = A.stoppuhr, x = A.uebungen[l.xi], ziel = stoppZiel(l.xi);
  return h("div", { class: "voll", "data-k": "voll", role: "dialog", "aria-modal": "true", "aria-label": "Stoppuhr" },
    h("div", { class: "voll-mitte" },
      h("header", { class: "voll-kopf" },
        h("h2", null, uebung(x.u).name),
        h("span", { class: "voll-stelle", translate: "no" }, vollWort("Satz " + (l.si + 1) + " von " + x.saetze.length, "Set " + (l.si + 1) + " of " + x.saetze.length)),
        x.saetze.length > 1 && x.saetze.length <= 12 ? h("div", { class: "voll-saetze", "aria-hidden": "true" }, x.saetze.map((s, i) => h("i", { class: s.ok ? "ok" : i === l.si ? "dran" : "" }))) : null),
      h("div", { class: "voll-uhr", role: "timer" }, vollKranz(),
        h("div", { class: "voll-zahlen" },
          h("strong", { class: "voll-zeit", "data-k": "voll-zeit" }, ""),
          ziel ? h("span", { class: "voll-von", translate: "no" }, vollWort("Ziel ", "Goal ") + uhr(ziel)) : null)),
      meldung,
      h("div", { class: "voll-tasten" },
        h("button", { type: "button", class: "voll-stopp", "data-k": "voll-stopp", onclick: () => stoppuhr(l.xi, l.si) }, "Stopp, Satz fertig"),
        h("button", { type: "button", class: "voll-zurueck", "data-k": "voll-klein", onclick: () => vollKlein(true) }, "Training ansehen"))));
}
// Bogen und Zeit der großen Uhr; schreibt nur bei Änderung (Akku)
function vollZeichnen() {
  const el = document.querySelector("[data-k=voll]"), l = S.aktiv && S.aktiv.stoppuhr; if (!el || !l) return;
  const sek = Math.floor((jetzt() - l.start) / 1000), z = stoppZiel(l.xi), anteil = z ? Math.min(1, sek / z) : (sek % 60) / 60;
  const t = el.querySelector("[data-k=voll-zeit]"), text = uhr(sek);
  textSetzen(t, text); t.classList.toggle("lang", text.length > 5); el.classList.toggle("fertig", !!z && sek >= z);
  const strich = (anteil * VOLL_UMFANG).toFixed(1) + " " + VOLL_UMFANG.toFixed(1), bogen = el.querySelector(".voll-bogen");
  if (bogen.getAttribute("stroke-dasharray") === strich) return;
  bogen.setAttribute("stroke-dasharray", strich);
  const w = anteil * 2 * Math.PI, p = el.querySelector(".voll-spitze");
  p.setAttribute("cx", (90 + 80 * Math.sin(w)).toFixed(2)); p.setAttribute("cy", (90 - 80 * Math.cos(w)).toFixed(2));
}
if (typeof document !== "undefined") document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented && !S.dialog && document.querySelector("[data-k=voll]")) { e.preventDefault(); vollKlein(true); } });
