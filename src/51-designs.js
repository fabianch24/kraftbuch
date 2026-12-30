/* ---------- Designs zur Auswahl (ab 3.261, Fabian: „mehrere Designs aussuchen, unabhängig von der Farbe“) ----------
   Einstellungen › Sprache und Aussehen. einst.design = "edel" (Entwurf von Gemini), "kraft" oder "stimmung"; fehlt es, gilt das bisherige („klassisch“).
   Aussehen in src/designs.css (hängt an data-design und data-dunkel am html-Element), hier nur, was anders aufgebaut ist: Kopf und Plan-Karte
   der Startseite, das Wochenbild und die Striche „Übung 2 von 7“ im Training. Alle data-k bleiben dieselben wie im klassischen Design.
   Farbe je Design: jedes hat seine eigene (Original), eine andere Wahl steht in einst["farbe_" + design] und ändert das klassische nicht. */
const DESIGNS = [["klassisch", "Klassisch", "Classic", "#2F6BEA"], ["edel", "Edel", "Refined", "#E8B858"], ["kraft", "Kraft", "Power", "#2459F5"], ["stimmung", "Stimmung", "Mood", "#3BA9AE"]];
const DESIGN_GRUND = { klassisch: ["#F5F4F0", "#0F1114"], edel: ["#F6F2E9", "#0C0C0B"], kraft: ["#F3F3F0", "#0A0A0B"], stimmung: ["#E9F2F2", "#0A161C"] };
const designJetzt = () => { const d = S.db && S.db.einst && S.db.einst.design; return DESIGNS.some((x) => x[0] === d) ? d : "klassisch"; };
const istDunkel = () => { const m = ((S.db && S.db.einst) || {}).modus; return m === "dunkel" || (m !== "hell" && !!window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches); };
const farbSchluessel = () => (designJetzt() === "klassisch" ? "farbe" : "farbe_" + designJetzt());
function farbListe() { // die Farbe, die ein Design von sich aus hat, steht als „Original“ vorn und fehlt dafür im Rest
  const d = designJetzt(); if (d === "klassisch") return FARBEN;
  const eigen = { kraft: "blau", stimmung: "tuerkis" }[d];
  return [["original", zwei("Original", "Original"), DESIGNS.find((x) => x[0] === d)[3]], ...FARBEN.filter((f) => f[0] !== eigen)];
}
if (window.matchMedia) { const m = matchMedia("(prefers-color-scheme: dark)"); if (m.addEventListener) m.addEventListener("change", () => { if (S.db) aussehenSetzen(); }); }

/* Einstellungen: vier kleine Bildschirme zum Antippen */
function designWahl(E, setz) {
  const jetzig = designJetzt(), probe = (d) => h("span", { class: "probe p-" + d + (istDunkel() ? " dunkel" : ""), "aria-hidden": "true" },
    d === "kraft" ? h("i", { class: "p-block" }, h("b", null, "Ganz-", h("br"), "körper"), h("i", { class: "p-knopf" })) : [h("b", null, "Training"), h("i", { class: "p-ring" }), h("i", { class: "p-karte" }, h("i"), h("i"), h("i", { class: "p-knopf" }))],
    d === "kraft" ? h("i", { class: "p-balken" }, h("i"), h("i"), h("i")) : null);
  return h("div", { class: "design-wahl", role: "group", "aria-label": "Design", translate: "no" }, DESIGNS.map(([d, de, en]) =>
    h("button", { type: "button", "data-k": "design-" + d, "aria-pressed": jetzig === d ? "true" : "false", onclick: () => setz("design", d) }, probe(d), h("span", { class: "design-name" }, zwei(de, en)))));
}

/* Startseite. Gibt null zurück, wenn das klassische Design gilt; sonst Kopf und Plan-Karte (plan: null = steckt schon im Kopf). */
function designStart(P, naechste) {
  const d = designJetzt(); if (d === "klassisch") return null;
  const datum = datumText(jetzt(), true), v = naechste && sanftVorlage(naechste);
  if (d === "kraft") return { kopf: h("header", { class: "kopf kraft-block", ...(v ? haltenVorlage(naechste) : {}) }, h("p", { class: "kraft-oben" }, h("span", null, datum), v ? h("span", { class: "kraft-dauer" }, dauerSchaetzung(v)) : null), ...(v ? kraftPlan(P, naechste, v) : [grossName("Training", "h1")])), plan: v ? null : undefined };
  const kopf = d === "edel" ? h("header", { class: "kopf" }, h("p", { class: "marke", translate: "no" }, ic("hantel"), "Kraftbuch"), h("h1", null, "Training"), h("p", { class: "klein leise" }, datum))
    : h("header", { class: "kopf mittig" }, h("h1", { class: "nur-vorlesen" }, "Training"), h("p", { class: "leise" }, datum));
  return { kopf, plan: v ? (d === "edel" ? edelPlan : stimmungPlan)(P, naechste, v) : undefined };
}
const planWann = () => (heuteTrainiert() ? "Nächstes Mal (heute schon trainiert)" : "Als Nächstes");
const planLink = () => h("button", { type: "button", class: "text-knopf hell", "data-k": "plan-ansehen", onclick: () => zeige("meinplan") }, "Ganzer Plan");
const planStart = (n, inhalt, klasse) => h("button", { type: "button", class: "knopf haupt breit " + klasse, "data-k": "naechstes-start", onclick: () => starteTraining(n) }, inhalt);
const satzZiel = (x) => x.saetze + " × " + (x.ziel ? (x.bis > x.ziel ? x.ziel + "–" + x.bis : x.ziel) : "–");
// Große Überschrift, die immer in die Breite passt: --z = längstes Wortstück. Zusammengesetzte Wörter bekommen eine Trennstelle („Ganz-körper“).
function grossName(name, tag) {
  const text = enText(name).replace(/(Ganz|Ober|Unter)(körper)/g, "$1\u00AD$2"), z = Math.max(...text.split(/[\s\u00AD-]+/).map((w) => w.length));
  return h(tag, { class: "gross-name" + (text.length > 20 ? " lang" : ""), translate: "no", style: "--z:" + Math.max(6, z) }, text);
}
function edelPlan(P, n, v) {
  return h("article", { class: "karte stapel edel-plan", "data-k": "naechstes", ...haltenVorlage(n) },
    h("div", { class: "zeile" }, h("span", { class: "kicker dehn" }, planWann()), planLink()), h("h2", { class: "gross-titel" }, n.name),
    h("p", { class: "klein leise" }, dauerSchaetzung(v) + (sanftFuer(n) ? " · sanfter Anfang" : "")), h("p", { class: "klein leise", "data-k": "naechstes-wann" }, planStelle(P, n)), pausenZeile(n),
    h("ol", { class: "edel-liste" }, v.uebungen.map((x, i) => h("li", null, h("span", { class: "nr", "aria-hidden": "true" }, String(i + 1).padStart(2, "0")), h("span", { class: "dehn" }, uebung(x.u).name), h("span", { class: "nr" }, satzZiel(x))))),
    planStart(n, [ic("start"), "Training starten"], ""), kurzKnopf(v), kurzWahl(v));
}
function kraftPlan(P, n, v) {
  return [grossName(n.name, "h1"), h("p", { class: "kraft-wann", "data-k": "naechstes-wann" }, (heuteTrainiert() ? zwei("Nächstes Mal, ", "Next time, ") : "") + enText(planStelle(P, n))), pausenZeile(n),
    h("ol", { class: "kraft-liste" }, v.uebungen.map((x) => h("li", null, uebung(x.u).name))),
    h("div", { "data-k": "naechstes" }, planStart(n, [h("span", { class: "dehn" }, "Training starten"), ic("rechts")], "kraft-start")),
    h("div", { class: "zeile kraft-neben" }, planLink(), h("span", { class: "dehn" }), kurzKnopf(v)), kurzWahl(v)];
}
function stimmungPlan(P, n, v) {
  return h("article", { class: "stimmung-plan", "data-k": "naechstes", ...haltenVorlage(n) }, h("p", { class: "leise klein" }, planWann()), h("h2", { class: "gross-titel" }, n.name),
    h("p", { class: "leise klein", "data-k": "naechstes-wann" }, planStelle(P, n)), h("p", { class: "leise klein" }, dauerSchaetzung(v) + (sanftFuer(n) ? " · sanfter Anfang" : "")), pausenZeile(n),
    h("p", { class: "held-uebungen" }, v.uebungen.map((x) => uebung(x.u).name).join(", ")), planStart(n, "Training starten", ""),
    h("div", { class: "zeile stimmung-neben" }, planLink(), kurzKnopf(v)), kurzWahl(v));
}

/* Wochenbild statt des Rings (wochenKarte in 43-extras.js). null = klassischer Ring */
function wochenBild(n, ziel, tage) {
  const d = designJetzt(); if (d === "klassisch") return null;
  const name = { role: "img", "aria-label": n + " von " + ziel + " Trainings diese Woche" };
  if (d === "kraft") return h("div", { class: "kraft-woche", ...name }, h("span", { class: "kraft-zahl", "aria-hidden": "true" }, h("b", null, String(n)), "/" + ziel), h("span", { class: "wochen-balken" }, Array.from({ length: Math.max(ziel, 1) }, (_, i) => h("i", { class: i < n ? "an" : "" }))));
  const kreis = (cx, cy, r, klasse, mehr) => svgEl("circle", { cx, cy, r, class: klasse, ...mehr });
  if (d === "edel") { // Zifferblatt: ein Bogen je Training, innen feine Teilstriche
    const svg = svgEl("svg", { viewBox: "0 0 132 132", "aria-hidden": "true", class: "uhr-bild" }), r = 55, u = 2 * Math.PI * r, luecke = ziel > 1 ? 13 : 0, stueck = u / ziel - luecke;
    svg.append(kreis(66, 66, 45, "striche"));
    for (let i = 0; i < ziel; i++) svg.append(kreis(66, 66, r, "bogen" + (i < n ? " an" : ""), { "stroke-dasharray": stueck.toFixed(1) + " " + (u - stueck).toFixed(1), transform: "rotate(" + (-90 + (360 * (i + luecke / (2 * u / ziel))) / ziel).toFixed(1) + " 66 66)" }));
    return h("div", { class: "ring-box", ...name }, svg, h("span", { class: "ring-zahl zahl" }, h("b", null, String(n)), "/" + ziel));
  }
  // Stimmung: die sieben Tage liegen auf einem Kreis, trainierte Tage leuchten
  const svg = svgEl("svg", { viewBox: "0 0 342 304", "aria-hidden": "true", class: "tage-kreis" }); svg.append(kreis(171, 150, 118, "bahn"));
  tage.forEach((t, i) => { const w = (i / 7) * 2 * Math.PI, x = Math.sin(w), y = -Math.cos(w), cx = 171 + 118 * x, cy = 150 + 118 * y;
    if (t.an) svg.append(kreis(cx, cy, 16, "schein")); else if (t.lauf) svg.append(kreis(cx, cy, 11, "lauf-ring"));
    svg.append(kreis(cx, cy, t.an || t.heute ? 9 : 6, "tag" + (t.an ? " an" : "") + (t.heute ? " heute" : "")), svgEl("text", { x: 171 + 144 * x, y: 155 + 141 * y, "text-anchor": "middle", class: t.heute || t.an ? "an" : "" }, tagKurz()[i])); });
  return h("div", { class: "ring-box", ...name }, svg, h("span", { class: "ring-zahl zahl" }, h("b", null, String(n)), " / " + ziel));
}

/* Training: Striche für die Übungen, dazu Klassen „dran“ an Karte und Satz (nur Aussehen) */
function designSchritte(A) {
  if (designJetzt() === "klassisch" || A.uebungen.length < 2) return null;
  const n = naechsterSatz(), j = n ? n.xi : -1;
  return h("div", { class: "schritte", "aria-hidden": "true" }, j >= 0 ? h("span", { class: "schritt-text" }, zwei("Übung " + (j + 1) + " von " + A.uebungen.length, "Exercise " + (j + 1) + " of " + A.uebungen.length)) : null,
    h("span", { class: "schritt-striche" }, A.uebungen.map((x, i) => h("i", { class: i === j ? "jetzt" : x.saetze.length && x.saetze.every((s) => s.ok) ? "fertig" : "" }))));
}

// ab 3.264: Der Streifen unter der Statusleiste (#oben, fein.css) hat die Farbe des Seitengrunds, im Design „Kraft“ oben auf der Startseite die der Farbfläche.
// iOS liest die Farbe nur neu, wenn das feste Element neu dazukommt, darum bei jedem Wechsel austauschen statt umfärben.
let obenWar = "";
function obenFarbe() {
  const o = document.getElementById("oben"), b = document.querySelector(".kraft-block"); if (!o) return;
  document.body.classList.toggle("runter", !!b && b.getBoundingClientRect().bottom < o.offsetHeight);
  const f = getComputedStyle(o).backgroundColor; if (f === obenWar) return;
  if (obenWar) o.replaceWith(o.cloneNode()); obenWar = f;
}
window.addEventListener("scroll", () => { if (document.querySelector(".kraft-block")) obenFarbe(); }, { passive: true });
if (window.matchMedia) { const m = matchMedia("(prefers-color-scheme: dark)"); if (m.addEventListener) m.addEventListener("change", () => setTimeout(obenFarbe, 60)); }
