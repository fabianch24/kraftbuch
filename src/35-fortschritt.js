/* ---------- Fortschritt: Überblick (Woche, Muskeln, Kraft, Körpergewicht, Rekorde) und Verlauf ---------- */
const TAG = 86400000;
const svgEl = (tag, a, txt) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(a || {})) e.setAttribute(k, v); if (txt != null) e.textContent = txt; return e; };
// Montag der Woche, mittags gerechnet (sicher bei der Zeitumstellung)
function montag(t) { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
const tagSchluessel = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function serieWochen() { // Wochen am Stück mit mindestens einem Training, die laufende Woche zählt, sobald trainiert wurde
  const wochen = new Set(trainingsNeu().map((tr) => tagSchluessel(montag(tr.start)))), d = montag(jetzt());
  if (!wochen.has(tagSchluessel(d))) d.setDate(d.getDate() - 7);
  let n = 0; while (wochen.has(tagSchluessel(d))) { n++; d.setDate(d.getDate() - 7); }
  return n;
}
// Sätze pro Muskel ab einem Zeitpunkt: Hauptmuskel 1, Hilfsmuskel 0,5
function saetzeProMuskel(ab) {
  const n = Object.fromEntries(MUSKELN.map(([k]) => [k, 0])), quellen = {};
  for (const tr of trainingsNeu()) if (tr.start >= ab) for (const x of tr.uebungen) {
    const z = tr.mobility ? 0 : x.saetze.filter(zaehlt).length; if (!z) continue; // Mobility zählt nicht zu den Sätzen pro Muskel (ab 3.3)
    const m = muskelnVon(x.u), w = weitereAnteile(x.u), name = uebung(x.u).name;
    for (const k of m.haupt.concat(w.haupt)) { n[k] = (n[k] || 0) + z; (quellen[k] = quellen[k] || new Set()).add(name); }
    for (const k of m.hilf.concat(w.hilf)) { n[k] = (n[k] || 0) + z / 2; (quellen[k] = quellen[k] || new Set()).add(name); }
  }
  return { n, quellen };
}
function muskelBalken(n, quellen) {
  // Richtwert je Muskel als Band (ab 2.3, Fabian: „für verschiedene Muskelgruppen ist eine andere Zahl an Sätzen sinnvoll“)
  const max = Math.max(22, ...Object.values(n));
  return h("div", { class: "muskel-liste", "data-k": "muskel-balken" }, MUSKELN.map(([k, name]) => { const [a, b] = RICHTWERT[k] || [10, 20];
    return h("div", { class: "muskel-zeile", "data-k": "muskel-" + k, title: (quellen[k] ? [...quellen[k]].join(", ") + ". " : "") + "Richtwert " + a + " bis " + b + " Sätze pro Woche" },
      h("span", { class: "klein" }, name),
      h("span", { class: "balken" }, h("i", { style: "width:" + Math.min(100, (n[k] / max) * 100).toFixed(1) + "%" }), h("b", { class: "band", style: "left:" + (a / max * 100).toFixed(1) + "%;width:" + ((b - a) / max * 100).toFixed(1) + "%" })),
      h("span", { class: "klein zahl" }, h("span", { class: "fett" }, kgText(Math.round(n[k] * 2) / 2)), h("span", { class: "leise" }, " / " + a + "–" + b))); }),
    // ab 3.238: Adduktoren und Unterarme nur, wenn es Sätze gibt; ohne Richtwert-Band, dafür gibt es keine belastbare Zahl
    Object.entries(WEITERE_MUSKELN).filter(([k]) => n[k]).map(([k, name]) => h("div", { class: "muskel-zeile", "data-k": "muskel-" + k, title: quellen[k] ? [...quellen[k]].join(", ") : "" },
      h("span", { class: "klein" }, name),
      h("span", { class: "balken" }, h("i", { style: "width:" + Math.min(100, (n[k] / max) * 100).toFixed(1) + "%" })),
      h("span", { class: "klein zahl" }, h("span", { class: "fett" }, kgText(Math.round(n[k] * 2) / 2)), h("span", { style: "visibility:hidden", "aria-hidden": "true" }, " / 10–20")))),
    h("p", { class: "mini leise" }, "Striche: Richtwert pro Woche aus Studien (meist 10 bis 20 Sätze, Schoenfeld 2017, Baz-Valle 2022)."));
}
function wochenVerlauf(anzahl) {
  const d = montag(jetzt()), wochen = [];
  for (let i = 0; i < anzahl; i++) { const s = new Date(d); s.setHours(0, 0, 0, 0); wochen.unshift({ start: s.getTime(), saetze: 0 }); d.setDate(d.getDate() - 7); }
  for (const tr of trainingsNeu()) { const w = [...wochen].reverse().find((x) => tr.start >= x.start); if (w && !tr.mobility) for (const x of tr.uebungen) w.saetze += x.saetze.filter(zaehlt).length; }
  return wochen;
}
function saeulen(daten) {
  const B = breit() ? 440 : 340, H = breit() ? 190 : 150, l = 6, u = 22, o = 18, n = daten.length, max = Math.max(1, ...daten.map((d) => d.saetze)), b = (B - 2 * l) / n;
  const svg = svgEl("svg", { viewBox: "0 0 " + B + " " + H, class: "saeulen", role: "img", "aria-label": "Arbeitssätze pro Woche: " + daten.map((d) => d.saetze).join(", ") });
  daten.forEach((d, i) => {
    const hoch = (d.saetze / max) * (H - o - u), x = l + i * b + b * 0.18, w = b * 0.64;
    svg.append(svgEl("rect", { x: x.toFixed(1), y: (H - u - Math.max(hoch, 2)).toFixed(1), width: w.toFixed(1), height: Math.max(hoch, 2).toFixed(1), rx: 5, class: "saeule" + (i === n - 1 ? " jetzt" : "") }));
    if (d.saetze) svg.append(svgEl("text", { x: (x + w / 2).toFixed(1), y: (H - u - hoch - 5).toFixed(1), "text-anchor": "middle", class: "wert-klein" }, d.saetze));
    svg.append(svgEl("text", { x: (x + w / 2).toFixed(1), y: H - 6, "text-anchor": "middle", class: "achse" }, new Date(d.start).toLocaleDateString(gebiet(), { day: "numeric", month: "numeric" })));
  });
  return svg;
}
// Kleine Kurve ohne Achsen
function funkel(werte, klasse) {
  const B = 120, H = 36, min = Math.min(...werte), max = Math.max(...werte), sp = max - min || 1;
  const pfad = werte.map((v, i) => (i ? "L" : "M") + ((i / Math.max(1, werte.length - 1)) * (B - 4) + 2).toFixed(1) + " " + (H - 3 - ((v - min) / sp) * (H - 6)).toFixed(1)).join(" ");
  const svg = svgEl("svg", { viewBox: "0 0 " + B + " " + H, class: "funkel " + (klasse || ""), "aria-hidden": "true" }); svg.append(svgEl("path", { d: pfad })); return svg;
}
// ab 3.167: bei mehreren Wiederholungsbereichen zeigt die kleine Kurve nur den häufigsten, sonst sähe jeder leichte Tag wie ein Rückschritt aus.
function hauptBereich(u, ab) {
  const g = bereiche(u, undefined, ab); if (!g) return null;
  return g.reduce((a, z) => (z.tage.size > a.tage.size ? z : a)).xs;
}
function kraftKurven() {
  const ab = jetzt() - 90 * TAG, anzahl = {};
  for (const tr of trainingsNeu()) if (tr.start >= ab) for (const x of tr.uebungen) if (x.saetze.some(zaehlt)) anzahl[x.u] = (anzahl[x.u] || 0) + 1;
  return Object.entries(anzahl).sort((a, b) => b[1] - a[1]).map(([u]) => [u, verlaufUebung(u, undefined, hauptBereich(u, ab)).filter((p) => p.t >= ab)]).filter(([, v]) => v.length >= 2).slice(0, 4);
}
// Körpergewicht: geglätteter Verlauf, der Schwankungen durch Wasser und Essen abfedert (wie die Trendlinie in MacroFactor)
function gewichtTrend(liste) {
  let t = null, zuletzt = null;
  return liste.map((e) => { if (t == null) t = e.kg; else { const a = 1 - Math.exp(-Math.max(0.5, (e.datum - zuletzt) / TAG) / 10); t += a * (e.kg - t); } zuletzt = e.datum; return { ...e, trend: t }; });
}
const gewichte = () => lebend(S.db.koerper || {}).filter((e) => e.kg > 0).sort((a, b) => a.datum - b.datum);
function gewichtEintragen(wert) {
  const kg = zahl(wert); if (!(kg >= 20 && kg <= 400)) { S.hinweis = "Bitte ein Gewicht zwischen 20 und 400 kg eintragen."; return render(); }
  const d = new Date(); d.setHours(12, 0, 0, 0); const id = "kg-" + tagSchluessel(d);
  S.db.koerper[id] = { id, t: jetzt(), datum: d.getTime(), kg }; sichern(); S.hinweis = kgText(kg) + " kg für heute eingetragen."; render(); gesundFragen();
}
function gewichtKurve(daten) {
  const B = breit() ? diagrammBreite() : 340, H = breit() ? Math.round(B * 0.44) : 150, l = 40, r = 12, o = 12, u = 24, werte = daten.flatMap((d) => [d.kg, d.trend]), min = Math.min(...werte) - 0.5, max = Math.max(...werte) + 0.5, t0 = daten[0].datum, t1 = daten[daten.length - 1].datum;
  const x = (t) => l + (t1 === t0 ? (B - l - r) / 2 : ((t - t0) / (t1 - t0)) * (B - l - r)), y = (v) => o + (1 - (v - min) / (max - min)) * (H - o - u);
  const svg = svgEl("svg", { viewBox: "0 0 " + B + " " + H, class: "kurve", role: "img", "aria-label": "Körpergewicht, geglättet " + kgText(Math.round(daten[daten.length - 1].trend * 10) / 10) + " kg" });
  for (const v of [min + 0.5, (min + max) / 2, max - 0.5]) svg.append(svgEl("line", { x1: l, x2: B - r, y1: y(v).toFixed(1), y2: y(v).toFixed(1), class: "gitter" }), svgEl("text", { x: l - 6, y: (y(v) + 4).toFixed(1), "text-anchor": "end", class: "achse" }, kgText(Math.round(v * 10) / 10)));
  for (const d of daten) svg.append(svgEl("circle", { cx: x(d.datum).toFixed(1), cy: y(d.kg).toFixed(1), r: 2.6, class: "punkt-roh" }));
  svg.append(svgEl("path", { d: daten.map((d, i) => (i ? "L" : "M") + x(d.datum).toFixed(1) + " " + y(d.trend).toFixed(1)).join(" "), class: "linie" }));
  svg.append(svgEl("text", { x: l, y: H - 6, class: "achse" }, datumText(t0)), svgEl("text", { x: B - r, y: H - 6, "text-anchor": "end", class: "achse" }, datumText(t1)));
  return svg;
}
// Kalender (ab 3.17, Fabian: „Kalender wie bei Strong, wo man sehen kann, an welchen Tagen man trainiert hat“). Monat vor und zurück, Tippen öffnet das Training.
function kalender() {
  const heute = new Date(jetzt()), versatz = S.kalMonat || 0, erster = new Date(heute.getFullYear(), heute.getMonth() + versatz, 1, 12);
  const proTag = {}; for (const tr of trainingsNeu()) { const k = tagSchluessel(new Date(tr.start)); (proTag[k] = proTag[k] || []).push(tr); }
  const tageImMonat = new Date(erster.getFullYear(), erster.getMonth() + 1, 0).getDate(), leerVorne = (erster.getDay() + 6) % 7;
  const imMonat = Object.keys(proTag).filter((k) => k.startsWith(tagSchluessel(erster).slice(0, 7))).length;
  const zellen = [], laeufe = laufTage(), laufMonat = Object.keys(laeufe).filter((k) => k.startsWith(tagSchluessel(erster).slice(0, 7))).length;
  for (let i = 0; i < leerVorne; i++) zellen.push(h("span", { class: "kal-tag leer" }));
  for (let t = 1; t <= tageImMonat; t++) {
    const d = new Date(erster.getFullYear(), erster.getMonth(), t, 12), k = tagSchluessel(d), trs = proTag[k] || [], istHeute = k === tagSchluessel(heute);
    const name = d.toLocaleDateString(gebiet(), { weekday: "long", day: "numeric", month: "long" }) + (trs.length ? ": " + trs.map((x) => x.name).join(", ") : "") + (laeufe[k] ? zwei(", Lauf", ", run") : ""), lauf = laeufe[k] ? " lauf" : "";
    zellen.push(trs.length ? h("button", { type: "button", class: "kal-tag an" + lauf + (istHeute ? " heute" : "") + (trs.some((x) => x.mobility) && trs.every((x) => x.mobility) ? " mob" : ""), "data-k": "kal-" + k, "aria-label": name, title: name,
      onclick: () => zeige("tr", { id: (trs.find((x) => !x.mobility) || trs[0]).id }) }, String(t)) : lauf ? h("button", { type: "button", class: "kal-tag lauf" + (istHeute ? " heute" : ""), "data-k": "kal-" + k, "aria-label": name, title: name, onclick: () => { S.laufOffen = laeufe[k][0].id; S.laufMehr = Math.max(S.laufMehr || 20, laufListe().indexOf(laeufe[k][0]) + 1); zeige("laufen"); } }, String(t)) /* ab 3.234 */
      : h("span", { class: "kal-tag" + (istHeute ? " heute" : ""), "aria-label": name }, String(t)));
  }
  const monatName = erster.toLocaleDateString(gebiet(), { month: "long", year: "numeric" });
  return h("section", { class: "karte stapel", "data-k": "kalender" },
    h("div", { class: "zeile" }, h("button", { type: "button", class: "rund klein-rund", "data-k": "kal-zurueck", "aria-label": "Monat davor", onclick: () => { S.kalMonat = versatz - 1; render(); } }, ic("links")),
      h("h2", { class: "dehn mitte", "data-k": "kal-monat" }, monatName),
      h("button", { type: "button", class: "rund klein-rund", "data-k": "kal-vor", "aria-label": "Nächster Monat", disabled: versatz >= 0, onclick: () => { S.kalMonat = Math.min(0, versatz + 1); render(); } }, ic("rechts"))),
    h("div", { class: "kal-raster", role: "group", "aria-label": "Trainingstage im " + monatName }, tagKurz().map((w) => h("span", { class: "kal-kopf" }, w)), zellen),
    h("p", { class: "klein leise mitte", "data-k": "kal-zahl" }, imMonat === 1 ? "1 Trainingstag in diesem Monat" : imMonat + " Trainingstage in diesem Monat"),
    laufMonat ? h("p", { class: "klein leise mitte", "data-k": "kal-lauf" }, h("span", { class: "lauf-punkt", "aria-hidden": "true" }), zwei(laufMonat === 1 ? "1 Tag mit Lauf" : laufMonat + " Tage mit Lauf", laufMonat === 1 ? "1 day with a run" : laufMonat + " days with a run")) : null);
}
// Muskelkarte (ab 3.17, Fabian: „Trainingsvolumen als Muskel-Heatmap“): Vorder- und Rückseite, Farbe nach Sätzen der letzten 7 Tage im Vergleich zum Richtwert.
// Stufen: 0 keine Sätze, 1 unter der Hälfte des Richtwerts, 2 unter dem Richtwert, 3 im Richtwert, 4 darüber.
// Ab 3.19 (Fabian: „Muscle-Heatmap schöner machen“): Muskeln als weiche Formen (Catmull-Rom-Kurven) statt Rechtecke, linke Hälfte gespiegelt,
// Antippen zeigt Muskel, Sätze und Richtwert. Punkte je Muskel: [Ansicht, Liste x,y der linken Seite]; Mitte der Figur x = 60.
const KOERPER = {
  ss: [["v", [31, 38, 27, 43, 25, 51, 27, 56, 30, 50, 32, 43]], ["h", [31, 38, 27, 43, 25, 51, 27, 56, 30, 50, 32, 43]]],
  sv: [["v", [37, 37, 32, 39, 29, 45, 30, 53, 35, 49, 38, 43]]],
  brust: [["v", [58, 40, 50, 38, 42, 40, 38, 45, 39, 52, 44, 57, 52, 58, 58, 55]]],
  bizeps: [["v", [32, 55, 28, 58, 26, 66, 26, 74, 29, 77, 32, 70, 33, 61]]],
  bauch: [["v", [52, 61, 58, 61, 58, 69, 52, 70]], ["v", [52, 73, 58, 72, 58, 81, 52, 81]], ["v", [52, 84, 58, 84, 58, 94, 53, 93]], ["v", [40, 62, 46, 64, 48, 80, 47, 93, 43, 90, 41, 76]]],
  quad: [["v", [45, 108, 41, 122, 42, 140, 46, 153, 51, 155, 55, 143, 57, 125, 55, 110]]],
  waden: [["v", [44, 163, 43, 174, 45, 187, 48, 187, 50, 175, 49, 164]], ["h", [44, 160, 41, 170, 43, 182, 47, 187, 50, 178, 51, 165, 48, 159]]],
  oben: [["h", [60, 26, 53, 29, 43, 34, 50, 41, 56, 52, 60, 58]]],
  sh: [["h", [37, 37, 32, 39, 29, 46, 31, 52, 35, 48, 39, 42]]],
  lat: [["h", [42, 47, 38, 57, 40, 71, 46, 84, 53, 79, 56, 62, 51, 52]]],
  trizeps: [["h", [32, 53, 28, 56, 26, 64, 27, 74, 31, 77, 33, 67]]],
  unten: [["h", [59, 72, 54, 76, 52, 94, 56, 98, 59, 98]]],
  po: [["h", [44, 100, 41, 110, 44, 120, 52, 122, 59, 118, 59, 104, 52, 100]]],
  ham: [["h", [44, 124, 41, 140, 44, 154, 50, 156, 55, 146, 57, 128, 52, 123]]],
};
const KOERPER_GRUND = [ // Umriss (linke Hälfte, Rumpf und Beine werden gespiegelt), Arme und Kopf
  [60, 27, 52, 28, 42, 32, 36, 37, 35, 48, 37, 62, 40, 78, 40, 92, 42, 100, 50, 104, 60, 106],
  [36, 36, 29, 39, 25, 48, 23, 62, 21, 76, 19, 90, 17, 104, 20, 111, 24, 104, 27, 90, 30, 76, 33, 62, 35, 50],
  [42, 100, 39, 120, 39, 140, 41, 158, 42, 175, 43, 195, 48, 200, 53, 196, 54, 176, 56, 158, 58, 138, 59, 118, 60, 106],
];
// geschlossene, weiche Form durch die Punkte (Catmull-Rom als Bézier); halbe Formen, die an der Mitte enden, werden zur ganzen gespiegelt
function weicheForm(z, spiegeln) {
  let p = []; for (let i = 0; i < z.length; i += 2) p.push([z[i], z[i + 1]]);
  if (spiegeln && p[0][0] === 60 && p[p.length - 1][0] === 60) p = p.concat(p.slice(1, -1).reverse().map(([x, y]) => [120 - x, y]));
  const n = p.length, q = (i) => p[(i + n) % n], f = (v) => Math.round(v * 10) / 10;
  let d = "M" + f(p[0][0]) + " " + f(p[0][1]);
  for (let i = 0; i < n; i++) { const a = q(i - 1), b = q(i), c = q(i + 1), e = q(i + 2);
    d += "C" + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(f).join(" "); }
  return d + "Z";
}
const stufeVon = (k, n) => { const [a, b] = RICHTWERT[k] || [10, 20]; return !n ? 0 : n < a / 2 ? 1 : n < a ? 2 : n <= b ? 3 : 4; };
function muskelKarte(n) {
  const satzText = (k) => { const z = Math.round((n[k] || 0) * 2) / 2, [a, b] = RICHTWERT[k] || [10, 20];
    return MUSKEL_NAME[k] + ": " + kgText(z) + (z === 1 ? " Satz" : " Sätze") + " in 7 Tagen, Richtwert " + a + " bis " + b; };
  const anzeige = h("p", { class: "klein mitte muskel-info", "data-k": "muskel-info", "aria-live": "polite" }, S.muskelWahl ? satzText(S.muskelWahl) : "Tippe auf einen Muskel.");
  const figur = (seite, titel) => {
    const g = svgEl("g", { class: "figur" });
    g.append(svgEl("circle", { cx: 60, cy: 15, r: 10.5, class: "koerper-grund" }), svgEl("rect", { x: 55, y: 23, width: 10, height: 8, rx: 3, class: "koerper-grund" }));
    KOERPER_GRUND.forEach((z, i) => { g.append(svgEl("path", { d: weicheForm(z, i !== 1), class: "koerper-grund" }));
      if (i) g.append(svgEl("path", { d: weicheForm(z, false), class: "koerper-grund", transform: "matrix(-1 0 0 1 120 0)" })); });
    for (const [k, formen] of Object.entries(KOERPER)) for (const [s2, z] of formen) {
      if (s2 !== seite) continue;
      const st = stufeVon(k, n[k] || 0), mitte = z[0] === 60 && z[z.length - 2] === 60;
      for (const spiegel of mitte ? [false] : [false, true]) {
        const el = svgEl("path", { d: weicheForm(z, mitte), class: "muskel-form stufe-" + st + (S.muskelWahl === k ? " gewaehlt" : ""), "data-m": k, ...(spiegel ? { transform: "matrix(-1 0 0 1 120 0)" } : {}) });
        el.append(svgEl("title", null, satzText(k)));
        el.addEventListener("click", () => { S.muskelWahl = S.muskelWahl === k ? null : k; anzeige.textContent = S.muskelWahl ? satzText(k) : "Tippe auf einen Muskel.";
          for (const m of svg.querySelectorAll(".muskel-form")) m.classList.toggle("gewaehlt", m.getAttribute("data-m") === S.muskelWahl); });
        g.append(el);
      }
    }
    g.append(svgEl("text", { x: 60, y: 214, "text-anchor": "middle", class: "figur-titel" }, titel));
    return g;
  };
  const svg = svgEl("svg", { viewBox: "0 0 240 220", class: "muskelkarte", role: "img", "aria-label": "Muskelkarte: " + MUSKELN.map(([k, name]) => name + " " + kgText(Math.round((n[k] || 0) * 2) / 2)).join(", ") });
  const vorne = figur("v", "Vorne"), hinten = figur("h", "Hinten"); hinten.setAttribute("transform", "translate(120 0)"); svg.append(vorne, hinten);
  return h("div", { class: "stapel eng", "data-k": "muskelkarte" }, svg, anzeige,
    h("div", { class: "legende klein leise" }, [[0, "keine"], [1, "wenig"], [2, "unter Richtwert"], [3, "im Richtwert"], [4, "darüber"]].map(([s, t]) => h("span", null, h("i", { class: "stufe-" + s }), t))));
}
// ab 3.148 (Fabian: „zu voll, man findet nichts“): fünf kurze Reiter statt einer langen Seite mit Sprungmarken
const FS_TEILE = [["ueberblick", "Überblick"], ["muskeln", "Muskeln"], ["kraft", "Kraft"], ["koerper", "Körper"], ["verlauf", "Verlauf"]];
function viewFortschritt() {
  const teil = S.ansicht === "verlauf" ? "verlauf" : FS_TEILE.some((t) => t[0] === S.para.teil) ? S.para.teil : "ueberblick";
  const kopf = h("header", { class: "kopf mit-fragen" }, h("h1", null, "Fortschritt"), fragenKnopf(),
    h("div", { class: "segment fs-reiter", role: "group", "aria-label": "Ansicht" }, FS_TEILE.map(([k, t]) => h("button", { type: "button", "data-k": "fs-" + k, "aria-pressed": teil === k ? "true" : "false", onclick: () => zeige(k === "verlauf" ? "verlauf" : "fortschritt", { teil: k }) }, t))));
  if (teil === "verlauf") return verlaufBreit(kopf);
  if (teil === "muskeln") return [kopf, fsMuskeln()];
  if (teil === "kraft") return [kopf, fsKraft()];
  if (teil === "koerper") return [kopf, fsKoerper()];
  return [kopf, fsUeberblick()];
}
// ab 3.280 (Umbau Schritt 9): statt drei Kacheln und großem Kalender vier Dinge: Kraft, Dranbleiben, letzte Rekorde, Jahresrückblick.
// Der Kalender steht am Anfang vom Reiter „Verlauf“; „Woche im Vergleich“ und die Säulen öffnet eine Zeile als Blatt.
function fsUeberblick() {
  const alle = trainingsNeu(), monat = new Date(jetzt()).getMonth();
  const rueck = rueckblickKarte(), rueckOben = monat === 11 || monat === 0;
  const zeilen = [alle.length ? h("button", { type: "button", class: "gr-zeile", "data-k": "vergleich-auf", onclick: () => { S.dialog = { art: "vergleich" }; render(); } }, h("span", { class: "dehn" }, "Woche im Vergleich"), ic("rechts")) : null,
    rueckOben ? null : rueck].filter(Boolean);
  const links = [rueckOben && rueck ? h("div", { class: "gruppe" }, rueck) : null,
    alle.length ? null : leer("Nach deinem ersten Training siehst du hier deine Woche."),
    alle.length ? fsKraftKurz() : null, alle.length ? fsDranbleiben() : null];
  const rechts = [fsLetzteRekorde(), laufenKarte(), // ab 3.124 (nur mit Zusatz „Laufen“)
    zeilen.length ? h("div", { class: "gruppe" }, zeilen) : null];
  return [zweiSpalten(links, rechts)];
}
const fsTitel = (t, rechts) => h("div", { class: "zeile gruppe-titel-zeile" }, h("h2", { class: "gruppe-titel dehn" }, t), rechts ? h("span", { class: "gruppe-titel" }, rechts) : null);
function fsKraftKurz() {
  const kurven = kraftKurven(); if (!kurven.length) return h("p", { class: "klein leise gruppe-fuss" }, "Sobald du eine Übung öfter trainiert hast, siehst du hier deine Kraftkurven.");
  const vor4 = jetzt() - 28 * TAG, ab = jetzt() - 90 * TAG;
  return h("section", { class: "stapel eng", "data-k": "fs-kraft-kurz" }, fsTitel("Kraft", "in 4 Wochen"), h("div", { class: "gruppe" }, kurven.map(([u, v]) => {
    const ohne = nurWdh(u), hilfe = istHilfe(u), roh = verlaufUebung(u, undefined, hauptBereich(u, ab)), alle = ohne || hilfe ? roh : ohneLeichte(roh, (p) => p.kg), neu = alle[alle.length - 1], alt = [...alle].reverse().find((p) => p.t <= vor4) || alle[0];
    const wert = (p) => (ohne ? p.wdh : gewZahl(u, p.kg)), d = Math.round((wert(neu) - wert(alt)) * 2) / 2, e = ohne ? wdhEinheit(u) : gewEinheit(u);
    const r = rekorde(u), bester = ohne ? r.wdh + " " + e : kgText(Math.round(gewZahl(u, r.kg) * 2) / 2) + " " + e, gut = hilfe ? d <= 0 : d >= 0;
    return h("button", { type: "button", class: "gr-zeile kraft-kurz", "data-k": "kraft-" + u, onclick: () => zeige("uebung", { id: u }) },
      h("span", { class: "dehn stapel kraft-text" }, h("strong", null, uebung(u).name), h("span", { class: "klein leise" }, (hilfe ? "Wenigste Hilfe " : ohne ? "Bestwert " : "Höchstgewicht ") + bester)),
      funkel((ohne || hilfe ? v : ohneLeichte(v, (p) => p.kg)).map((p) => (ohne ? p.wdh : p.kg)), gut ? "hoch" : "runter"),
      h("span", { class: "kraft-diff zahl " + (!d ? "leise" : gut ? "plus" : "minus") }, d ? (d > 0 ? "+" : "−") + kgText(Math.abs(d)) + " " + e : "±0"));
  })));
}
// Zwölf Wochen als Punkte: eine Spalte je Woche, Montag oben. Antippen öffnet den Verlauf mit dem Kalender.
function fsDranbleiben() {
  const montagJetzt = montag(jetzt()), heute = tagSchluessel(new Date(jetzt())), tage = new Set(trainingsNeu().map((tr) => tagSchluessel(new Date(tr.start))));
  const d = new Date(montagJetzt); d.setDate(d.getDate() - 11 * 7);
  const punkte = []; let n = 0;
  for (let i = 0; i < 84; i++) { const k = tagSchluessel(d), an = tage.has(k); if (an) n++; punkte.push(h("i", { class: (an ? "an" : "") + (k === heute ? " heute" : "") + (k > heute ? " spaeter" : "") })); d.setDate(d.getDate() + 1); }
  const beginn = new Date(montagJetzt); beginn.setHours(0, 0, 0, 0); const vorher = new Date(beginn); vorher.setDate(vorher.getDate() - 7);
  const woche = (von, bis) => { const z = wochenZahlen(von, bis); return z.n + (z.n === 1 ? " Training · " : " Trainings · ") + z.saetze + (z.saetze === 1 ? " Satz" : " Sätze"); };
  return h("section", { class: "stapel eng" }, fsTitel("Dranbleiben", "12 Wochen"),
    h("button", { type: "button", class: "gruppe dran", "data-k": "dran-auf", "aria-label": n + " Trainingstage in 12 Wochen, Verlauf öffnen", onclick: () => zeige("verlauf", { teil: "verlauf" }) },
      h("span", { class: "dran-raster", "data-k": "dran-raster" }, punkte),
      h("span", { class: "gr-zeile" }, h("span", { class: "dehn" }, "Diese Woche"), h("span", { class: "gr-wert", "data-k": "dran-jetzt" }, woche(beginn.getTime(), jetzt() + 1))),
      h("span", { class: "gr-zeile" }, h("span", { class: "dehn" }, "Letzte Woche"), h("span", { class: "gr-wert", "data-k": "dran-vorher" }, woche(vorher.getTime(), beginn.getTime())))));
}
function fsLetzteRekorde() {
  const liste = [];
  for (const tr of trainingsNeu()) { for (const x of tr.uebungen) { const s = x.saetze.filter((y) => istRekord(x.u, y)).pop(); if (s) liste.push({ tr, x, s }); } if (liste.length >= 3) break; }
  if (!liste.length) return null;
  return h("section", { class: "stapel eng", "data-k": "fs-letzte-rekorde" }, fsTitel("Letzte Rekorde"), h("div", { class: "gruppe" }, liste.slice(0, 3).map(({ tr, x, s }) =>
    h("button", { type: "button", class: "gr-zeile rekord-zeile", "onclick": () => zeige("tr", { id: tr.id }) },
      h("span", { class: "dehn stapel kraft-text" }, h("strong", null, uebung(x.u).name), h("span", { class: "klein leise zahl" }, satzKurz(x.u, s).replace(/^([+]?[\d,]+) × /, "$1 kg × "))),
      h("span", { class: "gr-wert zahl" }, datumText(tr.start)), ic("rechts"))),
    h("button", { type: "button", class: "gr-zeile", "data-k": "rekorde-alle", onclick: () => zeige("fortschritt", { teil: "kraft" }) }, h("span", { class: "dehn" }, "Alle Bestwerte"), ic("rechts"))));
}
function fsRekorde30() { return trainingsNeu().filter((tr) => tr.start >= jetzt() - 30 * TAG).flatMap((tr) => tr.uebungen.flatMap((x) => x.saetze.filter((s) => istRekord(x.u, s)).map((s) => ({ tr, x, s })))); }
function fsMuskeln() {
  const { n, quellen } = saetzeProMuskel(jetzt() - 7 * TAG);
  return [spalten(
    h("section", { class: "karte stapel", "data-k": "fs-muskeln" }, h("h2", null, "Sätze pro Muskel"), h("p", { class: "klein leise" }, trainingsNeu().length ? "Letzte 7 Tage, Hilfsmuskeln zählen halb." : "Nach deinem ersten Training färben sich hier die trainierten Muskeln."),
      muskelKarte(n), muskelBalken(n, quellen), h("button", { type: "button", class: "text-knopf links", "data-k": "fs-volumen", onclick: () => zeige("studien", { thema: "volumen" }) }, ic("buch"), "Studien zum Trainingsvolumen")),
    [muskelVerlaufTeil(), // ab 3.52
    balanceTeil()])]; // ab 3.72
}
function fsKraft() {
  const kurven = kraftKurven(), rekorde30 = fsRekorde30();
  return [spalten([
    kurven.length ? h("section", { class: "karte stapel", "data-k": "fs-kraft" }, h("h2", null, "Kraft"), h("p", { class: "klein leise" }, "Geschätztes Maximum für 1 Wiederholung, 90 Tage." + (kurven.some(([u]) => nurWdh(u)) ? " Ohne Gewicht: bester Satz." : "")),
      kurven.map(([u, v]) => { if (nurWdh(u)) { const w = v.map((p) => p.wdh), d = w[w.length - 1] - w[0];
          return h("button", { type: "button", class: "zeile kraft-zeile", "data-k": "kraft-" + u, onclick: () => zeige("uebung", { id: u }) }, h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, uebung(u).name),
            h("span", { class: "klein leise" }, w[w.length - 1] + " " + wdhEinheit(u) + (d ? ", " + (d > 0 ? "+" : "") + d + " " + wdhEinheit(u) : ""))), funkel(w, d >= 0 ? "hoch" : "runter")); }
        const hilfe = istHilfe(u), wert = (p) => (hilfe ? p.kg : p.e1rm), linie = hilfe ? v : ohneLeichte(v, wert), a = gewZahl(u, wert(linie[0])), b = gewZahl(u, wert(v[v.length - 1])), d = Math.round((b - a) * 2) / 2, e = " " + gewEinheit(u), g = bereiche(u, undefined, jetzt() - 90 * TAG), gn = g && g.reduce((p, z) => (z.tage.size > p.tage.size ? z : p)).name;
        return h("button", { type: "button", class: "zeile kraft-zeile", "data-k": "kraft-" + u, onclick: () => zeige("uebung", { id: u }) }, h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, uebung(u).name),
          h("span", { class: "klein leise" }, kgText(Math.round(b * 2) / 2) + e + (hilfe ? " Hilfe" : "") + (d ? ", " + (d > 0 ? "+" : "") + kgText(d) + e : "") + (gn ? " · " + gn : ""))), funkel(linie.map(wert), (hilfe ? d <= 0 : d >= 0) ? "hoch" : "runter")); }))
      : leer("Sobald du eine Übung öfter trainiert hast, siehst du hier deine Kraftkurven."),
    zieleUebersicht(), // ab 3.47
    rekorde30.length ? h("section", { class: "karte stapel", "data-k": "fs-rekorde" }, h("h2", null, "Neue Rekorde"), h("ul", { class: "verlauf-liste" }, rekorde30.slice(0, 5).map(({ tr, x, s }) => h("li", null, h("span", { class: "gold" }, ic("pokal")), " " + uebung(x.u).name + ", " + satzKurz(x.u, s).replace(/^([+]?[\d,]+) × /, "$1 kg × ") + ", " + datumText(tr.start))))) : null,
    ], [bestwerteTeil(), // ab 3.76
    kraftNiveauTeil()])]; // ab 3.37
}
function fsKoerper() {
  const kg = gewichtTrend(gewichte());
  const eingabe = h("input", { class: "zahl-eingabe gewicht-eingabe", inputmode: "decimal", "data-k": "gewicht", placeholder: kg.length ? kgText(kg[kg.length - 1].kg) : "kg", "aria-label": "Körpergewicht heute in Kilogramm" });
  const letzt = kg[kg.length - 1], diff = kg.length > 1 ? Math.round((letzt.trend - kg[0].trend) * 10) / 10 : 0;
  return [spalten(
    h("section", { class: "karte stapel", "data-k": "fs-koerper" }, h("h2", null, "Körpergewicht"),
      letzt ? h("p", { class: "leise", "data-k": "gewicht-trend" }, "Geglättet " + kgText(Math.round(letzt.trend * 10) / 10) + " kg" + (kg.length > 1 ? ", seit " + datumText(kg[0].datum) + " " + (diff >= 0 ? "+" : "") + kgText(diff) + " kg" : ""))
        : h("p", { class: "klein leise" }, "Am besten morgens eintragen. Die Linie zeigt dann den Trend."),
      kg.length >= 2 ? gewichtKurve(kg.slice(-60)) : null,
      gewichtTempoTeil(kg), // ab 3.59
      h("div", { class: "zeile" }, eingabe, knopf("Eintragen", () => gewichtEintragen(eingabe.value), "gewicht-eintragen", "klein haupt")),
      koerperEintraege("gewicht", gewichte(), (e) => kgText(e.kg) + " kg"), gesundZeile()),
    [masseTeil(), // ab 3.38
    bilderTeil(), // ab 3.51
    healthTeil()])]; // ab 3.115
}
