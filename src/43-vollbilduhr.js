/* Uhr über den ganzen Bildschirm (ab 3.259, Fabian: „wenn man gerade bei einer Übung ist, soll man dann wirklich nur das sehen“).
   Satzpause und Stoppuhr im Aussehen des Gemini-Entwurfs (dunkel, Gold, Strichkranz), in jedem Design gleich.
   „Training ansehen“ macht sie klein (S.timer.klein bzw. S.aktiv.stoppuhr.klein, gilt für diese eine Uhr, übersteht Neuladen).
   In den Tests aus, außer window.__kb_voll ist gesetzt. */
const VOLL_UMFANG = 2 * Math.PI * 63;
function vollArt() {
  if (!S.aktiv || S.ansicht !== "training" || S.dialog || (window.__kb_test && !window.__kb_voll)) return null;
  if (S.aktiv.stoppuhr && !S.aktiv.stoppuhr.klein && S.aktiv.uebungen[S.aktiv.stoppuhr.xi]) return "stopp";
  return S.timer && !S.timer.klein ? "pause" : null;
}
function vollKlein(klein) {
  if (S.aktiv && S.aktiv.stoppuhr) { S.aktiv.stoppuhr.klein = klein; aktivSichern(); }
  else if (S.timer) { S.timer.klein = klein; timerMerken(); }
  render();
}
const vollWort = (de, en) => (S.db.einst.sprache === "en" ? en : de);
function vollKranz() {
  const t = document.createElement("template");
  const kreis = (r, farbe, breite, mehr) => '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="' + farbe + '" stroke-width="' + breite + '"' + (mehr || "") + "/>";
  const oben = ' transform="rotate(-90 90 90)"';
  t.innerHTML = '<svg class="voll-kranz" viewBox="0 0 180 180" aria-hidden="true">' + kreis(82, "#22211D", 1) +
    kreis(74, "#2B2A25", 4, ' stroke-dasharray="1.1 6.649" stroke-dashoffset="0.55"' + oben) +
    kreis(74, "#4D4A43", 7, ' stroke-dasharray="1.6 37.146" stroke-dashoffset="0.8"' + oben) +
    kreis(63, "#24231F", 5.5) + kreis(63, "currentColor", 5.5, ' class="voll-bogen" stroke-linecap="round" stroke-dasharray="0 ' + VOLL_UMFANG + '"' + oben) +
    '<circle class="voll-spitze" cx="90" cy="27" r="3.6" fill="currentColor"/></svg>';
  return t.content.firstChild;
}
function vollUhr(art, meldung) {
  const A = S.aktiv, pause = art === "pause";
  const xi = pause ? (A.letzter && A.uebungen[A.letzter[0]] ? A.letzter[0] : Math.max(0, A.uebungen.findIndex((x) => x.saetze.some((s) => !s.ok)))) : A.stoppuhr.xi;
  const x = A.uebungen[xi], n = pause ? naechsterSatz() : null, fertig = pause && S.timer.fertig;
  const knopf2 = (k, text, tun, name, extra) => h("button", { type: "button", class: "voll-knopf" + (extra ? " " + extra : ""), "data-k": k, onclick: tun, "aria-label": name || null }, text);
  const rir = S.rirFrage && A.uebungen[S.rirFrage.xi] && A.uebungen[S.rirFrage.xi].saetze[S.rirFrage.si];
  const ziel = pause ? 0 : stoppZiel(xi);
  return h("div", { class: "voll" + (fertig ? " fertig" : ""), "data-k": "voll", role: "dialog", "aria-modal": "true", "aria-label": pause ? "Pausenzeit" : "Stoppuhr" },
    h("div", { class: "voll-mitte" },
      h("header", { class: "voll-kopf" },
        h("div", { class: "voll-wer" },
          x ? h("span", { class: "voll-stelle", translate: "no" }, vollWort("Übung " + (xi + 1) + " von " + A.uebungen.length, "Exercise " + (xi + 1) + " of " + A.uebungen.length)) : null,
          x ? h("h2", null, uebung(x.u).name) : null,
          x ? h("span", { class: "voll-stelle", translate: "no" }, vollWort(x.saetze.filter((s) => s.ok).length + " von " + x.saetze.length + " Sätzen fertig", x.saetze.filter((s) => s.ok).length + " of " + x.saetze.length + " sets done")) : null),
        knopf2("voll-klein", "Training ansehen", () => vollKlein(true), null, "klein")),
      h("div", { class: "voll-uhr", role: "timer" }, vollKranz(),
        h("div", { class: "voll-zahlen" },
          h("span", { class: "voll-wort" }, pause ? "Pause" : "Stoppuhr"),
          h("strong", { class: "voll-zeit", "data-k": "voll-zeit" }, ""),
          pause ? h("span", { class: "voll-von", translate: "no" }, vollWort("von ", "of ") + uhr(S.timer.dauer / 1000)) : ziel ? h("span", { class: "voll-von", translate: "no" }, vollWort("Ziel ", "Goal ") + uhr(ziel)) : null)),
      h("div", { class: "voll-tasten" }, pause ? [
        knopf2("voll-minus", "−15", () => timerPlus(-15), "15 Sekunden weniger"),
        knopf2("voll-plus", "+15", () => timerPlus(15), "15 Sekunden mehr"),
        knopf2("voll-weiter", "Weiter", () => { stoppeTimer(); render(); }, null, "haupt")]
        : knopf2("voll-stopp", "Stopp, Satz fertig", () => stoppuhr(xi, A.stoppuhr.si), null, "haupt ganz")),
      rir ? reserveFrage(S.rirFrage.xi, S.rirFrage.si, "voll-") : null,
      meldung,
      n ? h("div", { class: "voll-naechst", "data-k": "voll-naechst" }, h("span", { class: "voll-stelle" }, "Als Nächstes"), h("b", null, n.name), n.wert ? h("span", { class: "voll-wert" }, n.wert) : null) : null));
}
// Bogen und Zeit der großen Uhr; schreibt nur bei Änderung (Akku)
function vollZeichnen() {
  const el = document.querySelector("[data-k=voll]"); if (!el || !S.aktiv) return;
  const t = el.querySelector("[data-k=voll-zeit]"), l = S.aktiv.stoppuhr; let text, anteil;
  if (l && !l.klein) { const sek = (jetzt() - l.start) / 1000, z = stoppZiel(l.xi); text = uhr(Math.floor(sek)); anteil = z ? Math.min(1, Math.floor(sek) / z) : (Math.floor(sek) % 60) / 60; el.classList.toggle("fertig", !!z && sek >= z); }
  else if (S.timer) { const rest = Math.max(0, Math.ceil((S.timer.ende - jetzt()) / 1000)); text = S.timer.fertig ? enText("Weiter geht's") : uhr(rest); anteil = S.timer.fertig ? 1 : Math.min(1, rest * 1000 / S.timer.dauer); el.classList.toggle("fertig", !!S.timer.fertig); }
  else return;
  textSetzen(t, text); t.classList.toggle("lang", text.length > 5);
  const strich = (anteil * VOLL_UMFANG).toFixed(1) + " " + VOLL_UMFANG.toFixed(1), bogen = el.querySelector(".voll-bogen");
  if (bogen.getAttribute("stroke-dasharray") === strich) return;
  bogen.setAttribute("stroke-dasharray", strich);
  const w = anteil * 2 * Math.PI, p = el.querySelector(".voll-spitze");
  p.setAttribute("cx", (90 + 63 * Math.sin(w)).toFixed(2)); p.setAttribute("cy", (90 - 63 * Math.cos(w)).toFixed(2));
}
if (typeof document !== "undefined") document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented && !S.dialog && document.querySelector("[data-k=voll]")) { e.preventDefault(); vollKlein(true); } });
