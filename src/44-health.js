/* ---------- Apple Health über die Kurzbefehle-App (ab 3.115, Fabian: „Apple Health irgendwie mit dem Kraftbuch verbinden“) ----------
   Kein Server, kein Schlüssel, kein Entwicklerkonto: Die Web-App kann Health nicht selbst lesen. Ein Kurzbefehl liest Health und öffnet
   …/#health=kg:82,4;schritte:8200;puls:58;schlaf:7,2;kcal:450;datum:2026-12-18 . Das Kraftbuch liest das beim Start (und bei hashchange),
   speichert es unter S.db.koerper (kg-… wie das Gewicht, hl-… für Schritte, Ruhepuls, Schlaf, aktive kcal) und räumt die Adresse auf.
   Rückweg: Nach dem Training öffnet ein Knopf shortcuts://run-shortcut?name=Kraftbuch%20Training&input=text&text=<JSON>; der Kurzbefehl legt das Training in Health an.
   Nur Funktionen, keine const/let/var oben (läuft nach 40-start.js). */
function healthGrenzen() { return { kg: [20, 400], schritte: [0, 100000], puls: [25, 150], schlaf: [0, 24], kcal: [0, 20000] }; }
function healthZahl(v) { // Kurzbefehle liefern je nach Einstellung „8.200“, „82,4 kg“ oder „8200“
  let t = String(v).replace(/\s/g, "").match(/\d[\d.,]*/)[0];
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, "");
  return zahl(t);
}
function healthLesen(text) { // "kg:82,4;schritte:8200;datum:2026-12-18" → { werte, datum } oder null
  const w = {}, G = healthGrenzen(); let datum = null;
  for (const teil of String(text || "").split(/[;&]/)) {
    const i = teil.indexOf(":"); if (i < 0) continue; const k = teil.slice(0, i).trim().toLowerCase(), v = teil.slice(i + 1).trim();
    if (k === "datum") { const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) { const d = new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0, 0); if (!isNaN(d) && d.getTime() <= Date.now() + TAG) datum = d; } continue; }
    if (!G[k] || !/\d/.test(v)) continue; const z = healthZahl(v); if (z >= G[k][0] && z <= G[k][1] && !(k === "kg" && z === 0)) w[k] = Math.round(z * 10) / 10;
  }
  return Object.keys(w).length ? { werte: w, datum: datum || (() => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; })() } : null;
}
function healthSpeichern(r) {
  if (!r) return false; const d = r.datum, w = r.werte, tag = tagSchluessel(d), K = S.db.koerper = S.db.koerper || {};
  if (w.kg) K["kg-" + tag] = { id: "kg-" + tag, t: jetzt(), datum: d.getTime(), kg: w.kg };
  const rest = {}; for (const k of ["schritte", "puls", "schlaf", "kcal"]) if (w[k] != null) rest[k] = w[k];
  if (Object.keys(rest).length) { const alt = K["hl-" + tag]; K["hl-" + tag] = { id: "hl-" + tag, t: jetzt(), datum: d.getTime(), hl: { ...((alt && !alt.weg && alt.hl) || {}), ...rest } }; }
  sichern(); return true;
}
async function healthEinfuegen() { // ab 3.144: die App vom Home-Bildschirm hat in iOS eigenen Speicher, ein Link landet in Safari. Darum über die Zwischenablage.
  let t = ""; try { t = await navigator.clipboard.readText(); } catch (e) { t = prompt(enText("Hier den Text aus dem Kurzbefehl einfügen:")) || ""; }
  const r = healthLesen(String(t).replace(/^[\s\S]*#health=/, ""));
  S.hinweis = r && healthSpeichern(r) ? "Aus Apple Health übernommen: " + healthText(r.werte) + "." : "Keine Health-Werte gefunden. Führe zuerst den Kurzbefehl „Kraftbuch Health“ aus.";
  render();
}
function healthAusAdresse() {
  const m = location.hash.match(/^#health=(.*)$/); if (!m) return;
  let text = m[1]; try { text = decodeURIComponent(text); } catch (e) { /* roh lassen */ }
  history.replaceState(null, "", location.pathname + location.search);
  const r = healthLesen(text);
  if (r && healthSpeichern(r)) S.hinweis = "Aus Apple Health übernommen: " + healthText(r.werte) + ".";
  else S.hinweis = "Der Health-Link war leer oder unlesbar. Prüfe den Kurzbefehl.";
  render();
}
function healthText(w) {
  const t = []; if (w.kg) t.push(kgText(w.kg) + " kg"); if (w.schritte != null) t.push(Math.round(w.schritte).toLocaleString(gebiet()) + " Schritte");
  if (w.puls) t.push("Ruhepuls " + Math.round(w.puls)); if (w.schlaf != null) t.push(kgText(w.schlaf) + " Std. Schlaf"); if (w.kcal != null) t.push(Math.round(w.kcal) + " kcal aktiv");
  return t.join(", ");
}
function healthListe() { return lebend(S.db.koerper || {}).filter((e) => e.hl).sort((a, b) => a.datum - b.datum); }
const HL_FELDER = { schritte: ["Schritte", ""], puls: ["Ruhepuls", " /min"], schlaf: ["Schlaf", " Std."], kcal: ["Kalorien", ""] };
function healthKurve(daten, feld) { // einfache Linie je Messwert (ab 3.115), Punkte = Tageswerte
  const B = 340, H = 140, l = 44, r = 12, o = 12, u = 24, w = daten.map((d) => d.hl[feld]), mn = Math.min(...w), mx = Math.max(...w), sp = (mx - mn) || Math.max(1, mx * 0.1), min = Math.max(0, mn - sp * 0.15), max = mx + sp * 0.15;
  const t0 = daten[0].datum, t1 = daten[daten.length - 1].datum, x = (t) => l + (t1 === t0 ? (B - l - r) / 2 : ((t - t0) / (t1 - t0)) * (B - l - r)), y = (v) => o + (1 - (v - min) / (max - min)) * (H - o - u);
  const fmt = (v) => feld === "schlaf" ? kgText(Math.round(v * 10) / 10) : Math.round(v).toLocaleString(gebiet()), letzt = daten[daten.length - 1];
  const svg = svgEl("svg", { viewBox: "0 0 " + B + " " + H, class: "kurve", role: "img", "aria-label": HL_FELDER[feld][0] + ", zuletzt " + fmt(letzt.hl[feld]) + HL_FELDER[feld][1] });
  for (const v of [min, (min + max) / 2, max]) svg.append(svgEl("line", { x1: l, x2: B - r, y1: y(v).toFixed(1), y2: y(v).toFixed(1), class: "gitter" }), svgEl("text", { x: l - 6, y: (y(v) + 4).toFixed(1), "text-anchor": "end", class: "achse" }, fmt(v)));
  svg.append(svgEl("path", { d: daten.map((d, i) => (i ? "L" : "M") + x(d.datum).toFixed(1) + " " + y(d.hl[feld]).toFixed(1)).join(" "), class: "linie" }));
  for (const d of daten) svg.append(svgEl("circle", { cx: x(d.datum).toFixed(1), cy: y(d.hl[feld]).toFixed(1), r: 2.8, class: "punkt-k" }));
  svg.append(svgEl("text", { x: l, y: H - 6, class: "achse" }, datumText(t0)), svgEl("text", { x: B - r, y: H - 6, "text-anchor": "end", class: "achse" }, datumText(t1)));
  return svg;
}
function leistungsIndex(tr) { // wie stark war das Training im Vergleich zu den eigenen Bestwerten (Ø über die Übungen, 100 = Bestwert)
  const alle = Object.values(S.db.trainings).filter((t) => t.ende), r = [];
  for (const x of tr.uebungen) {
    const wert = besterWert(x.saetze, x.u).wert; if (!(wert > 0)) continue;
    const best = Math.max(...alle.map((t) => besterWert(t.uebungen.filter((y) => y.u === x.u).flatMap((y) => y.saetze), x.u).wert));
    if (best > 0) r.push(wert / best);
  }
  return r.length ? Math.round(100 * r.reduce((a, b) => a + b, 0) / r.length) : null;
}
function schlafGegenLeistung() { // je Training der Schlaf der Nacht davor (hl-<Tag>.schlaf) und der Leistungsindex
  const L = []; for (const tr of Object.values(S.db.trainings)) {
    if (!tr.ende) continue; const hlE = (S.db.koerper || {})["hl-" + tagSchluessel(new Date(tr.start))]; if (!hlE || hlE.weg || !hlE.hl || hlE.hl.schlaf == null) continue;
    const li = leistungsIndex(tr); if (li != null) L.push({ schlaf: hlE.hl.schlaf, leistung: li, t: tr.start });
  }
  return L.sort((a, b) => a.t - b.t);
}
function schlafKarte() {
  const L = schlafGegenLeistung(); if (L.length < 4) return L.length ? h("p", { class: "klein leise", "data-k": "schlaf-leistung" }, "Schlaf gegen Leistung: erst ab 4 Trainings mit Schlafwert (jetzt " + L.length + ").") : null;
  const gut = L.filter((e) => e.schlaf >= 7), schlecht = L.filter((e) => e.schlaf < 7), mw = (a) => Math.round(a.reduce((s, e) => s + e.leistung, 0) / a.length);
  const B = 340, H = 140, l = 36, r = 12, o = 12, u = 24, smin = Math.min(...L.map((e) => e.schlaf)) - 0.3, smax = Math.max(...L.map((e) => e.schlaf)) + 0.3, lmin = Math.min(...L.map((e) => e.leistung)) - 3, lmax = Math.max(...L.map((e) => e.leistung)) + 3;
  const x = (v) => l + ((v - smin) / (smax - smin || 1)) * (B - l - r), y = (v) => o + (1 - (v - lmin) / (lmax - lmin || 1)) * (H - o - u);
  const svg = svgEl("svg", { viewBox: "0 0 " + B + " " + H, class: "kurve", role: "img", "aria-label": "Schlaf gegen Leistung, " + L.length + " Trainings" });
  for (const v of [lmin, (lmin + lmax) / 2, lmax]) svg.append(svgEl("line", { x1: l, x2: B - r, y1: y(v).toFixed(1), y2: y(v).toFixed(1), class: "gitter" }), svgEl("text", { x: l - 6, y: (y(v) + 4).toFixed(1), "text-anchor": "end", class: "achse" }, Math.round(v) + ""));
  for (const e of L) svg.append(svgEl("circle", { cx: x(e.schlaf).toFixed(1), cy: y(e.leistung).toFixed(1), r: 3.4, class: "punkt-k" }));
  svg.append(svgEl("text", { x: l, y: H - 6, class: "achse" }, kgText(Math.round(smin * 10) / 10) + " Std."), svgEl("text", { x: B - r, y: H - 6, "text-anchor": "end", class: "achse" }, kgText(Math.round(smax * 10) / 10) + " Std."));
  return h("div", { class: "stapel eng", "data-k": "schlaf-leistung" }, h("h3", null, "Schlaf gegen Leistung"), svg,
    h("p", { class: "klein leise", "data-k": "schlaf-text" }, (gut.length && schlecht.length ? "Nach 7 Std. Schlaf oder mehr: Leistung Ø " + mw(gut) + " % (" + gut.length + " Trainings). Darunter: Ø " + mw(schlecht) + " % (" + schlecht.length + "). " : "") + "Leistung = Ø bester Satz je Übung im Vergleich zum eigenen Bestwert (100 %). Das zeigt nur einen Zusammenhang, keine Ursache."));
}
function healthTeil() { // Karte unter Fortschritt: letzte Werte, Kurven, Schlaf gegen Leistung
  if (karteAus("health") || (HEALTH && !healthListe().length)) return null; // Android-App: nur Werte zeigen, die vom iPhone kommen
  const liste = healthListe(), letzt = liste[liste.length - 1], ab = jetzt() - 7 * TAG, wo = liste.filter((e) => e.datum >= ab && e.hl.schritte != null);
  const schnitt = wo.length ? Math.round(wo.reduce((a, e) => a + e.hl.schritte, 0) / wo.length) : null;
  const feld = S.hlFeld && HL_FELDER[S.hlFeld] ? S.hlFeld : "schritte", daten = liste.filter((e) => e.hl[feld] != null).slice(-60);
  return h("section", { class: "karte stapel", "data-k": "health" }, h("h2", null, "Apple Health"),
    letzt ? h("p", { "data-k": "health-letzt" }, healthText(letzt.hl) + " (" + datumText(letzt.datum) + ")") : h("p", { class: "klein leise" }, "Noch nichts übernommen. Der Kurzbefehl „Kraftbuch Health“ holt Gewicht, Schritte, Ruhepuls und Schlaf aus Apple Health. Anleitung: Einstellungen › Apple Health."),
    HEALTH ? null : knopf("Aus Zwischenablage einfügen", healthEinfuegen, "health-einfuegen", "klein haupt"),
    schnitt != null ? h("p", { class: "klein leise", "data-k": "health-schnitt" }, "Schritte, Schnitt der letzten 7 Tage: " + schnitt.toLocaleString(gebiet())) : null,
    liste.length ? h("div", { class: "segment", role: "group", "aria-label": "Messwert" }, Object.entries(HL_FELDER).map(([f, [n]]) => h("button", { type: "button", "data-k": "health-f-" + f, "aria-pressed": f === feld ? "true" : "false", onclick: () => { S.hlFeld = f; render(); } }, n))) : null,
    daten.length >= 2 ? healthKurve(daten, feld) : (liste.length ? h("p", { class: "klein leise", "data-k": "health-kurve-leer" }, "Die Kurve erscheint ab 2 Tageswerten.") : null),
    liste.length ? schlafKarte() : null);
}
function healthBefehl(tr) { // Adresse, die den Kurzbefehl „Kraftbuch Training“ mit den Trainingsdaten startet
  const min = Math.max(1, Math.round(((tr.ende || tr.start) - tr.start) / 60000)), iso = (t) => new Date(t).toISOString();
  const daten = { start: iso(tr.start), ende: iso(tr.ende || tr.start), minuten: min, saetze: tr.uebungen.reduce((a, x) => a + x.saetze.filter((s) => s.art !== "w").length, 0), kg: Math.round(volumen(tr)), name: tr.name || "Krafttraining" };
  return "shortcuts://run-shortcut?name=" + encodeURIComponent("Kraftbuch Training") + "&input=text&text=" + encodeURIComponent(JSON.stringify(daten));
}
function healthZurueck(tr) { location.href = healthBefehl(tr); }
function healthMehrKarte() { // Mehr: kurze Anleitung
  if (karteAus("health")) return null;
  return h("section", { class: "karte stapel", "data-k": "health-mehr" }, h("h2", null, "Apple Health"),
    h("p", { class: "klein leise" }, "Das Kraftbuch kann Health nicht selbst lesen. Das übernimmt die Kurzbefehle-App auf dem iPhone, kostenlos und ohne Entwicklerkonto."),
    h("details", { class: "klein", "data-k": "health-anleitung" }, h("summary", null, "Anleitung: Kurzbefehl „Kraftbuch Health“"),
      h("ol", null, ["Kurzbefehle-App, Plus, Name „Kraftbuch Health“.",
        "Aktion „Gesundheitsmuster finden“: Körpergewicht, neueste zuerst, Limit 1.",
        "Genauso Schritte (Summe von heute), wenn du willst auch Ruhepuls und Schlaf.",
        "Aktion „Text“: kg:Gewicht;schritte:Schritte;puls:Puls;schlaf:Stunden (statt der Wörter die Variablen einsetzen).",
        "Aktion „In die Zwischenablage kopieren“.",
        "Kurzbefehl ausführen, dann hier einfügen."].map((t) => h("li", null, t)))),
    h("div", { class: "zeile" }, knopf("Aus Zwischenablage einfügen", healthEinfuegen, "health-mehr-einfuegen", "klein haupt")));
}
