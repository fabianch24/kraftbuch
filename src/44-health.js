/* ---------- Apple Health über die Kurzbefehle-App (ab 3.115, Fabian: „Apple Health irgendwie mit dem Kraftbuch verbinden“) ----------
   Kein Server, kein Schlüssel, kein Entwicklerkonto: Die Web-App kann Health nicht selbst lesen. Ein Kurzbefehl liest Health und öffnet
   …/#health=kg:82,4;schritte:8200;puls:58;schlaf:7,2;kcal:450;datum:2026-12-18 . Das Kraftbuch liest das beim Start (und bei hashchange),
   speichert es unter S.db.koerper (kg-… wie das Gewicht, hl-… für Schritte, Ruhepuls, Schlaf, aktive kcal) und räumt die Adresse auf.
   Rückweg: Nach dem Training öffnet ein Knopf shortcuts://run-shortcut?name=Kraftbuch%20Training&input=text&text=<JSON>; der Kurzbefehl legt das Training in Health an.
   Nur Funktionen, keine const/let/var oben (läuft nach 40-start.js). */
function healthGrenzen() { return { kg: [20, 400], schritte: [0, 100000], puls: [25, 150], schlaf: [0, 24], kcal: [0, 20000] }; }
function healthLesen(text) { // "kg:82,4;schritte:8200;datum:2026-12-18" → { werte, datum } oder null
  const w = {}, G = healthGrenzen(); let datum = null;
  for (const teil of String(text || "").split(/[;&]/)) {
    const i = teil.indexOf(":"); if (i < 0) continue; const k = teil.slice(0, i).trim().toLowerCase(), v = teil.slice(i + 1).trim();
    if (k === "datum") { const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) { const d = new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0, 0); if (!isNaN(d) && d.getTime() <= Date.now() + TAG) datum = d; } continue; }
    if (!G[k]) continue; const z = zahl(v); if (z >= G[k][0] && z <= G[k][1] && !(k === "kg" && z === 0)) w[k] = Math.round(z * 10) / 10;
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
  const t = []; if (w.kg) t.push(kgText(w.kg) + " kg"); if (w.schritte != null) t.push(Math.round(w.schritte).toLocaleString("de-DE") + " Schritte");
  if (w.puls) t.push("Ruhepuls " + Math.round(w.puls)); if (w.schlaf != null) t.push(kgText(w.schlaf) + " Std. Schlaf"); if (w.kcal != null) t.push(Math.round(w.kcal) + " kcal aktiv");
  return t.join(", ");
}
function healthListe() { return lebend(S.db.koerper || {}).filter((e) => e.hl).sort((a, b) => a.datum - b.datum); }
function healthTeil() { // Karte unter Fortschritt: letzte Werte, 7-Tage-Schnitt der Schritte
  if (karteAus("health")) return null;
  const liste = healthListe(), letzt = liste[liste.length - 1], ab = jetzt() - 7 * TAG, wo = liste.filter((e) => e.datum >= ab && e.hl.schritte != null);
  const schnitt = wo.length ? Math.round(wo.reduce((a, e) => a + e.hl.schritte, 0) / wo.length) : null;
  return h("section", { class: "karte stapel", "data-k": "health" }, h("h2", null, "Apple Health"),
    letzt ? h("p", { "data-k": "health-letzt" }, healthText(letzt.hl) + " (" + datumText(letzt.datum) + ")") : h("p", { class: "klein leise" }, "Noch nichts übernommen. Der Kurzbefehl „Kraftbuch Health“ holt Gewicht, Schritte, Ruhepuls und Schlaf aus Apple Health. Anleitung steht in Mehr."),
    schnitt != null ? h("p", { class: "klein leise", "data-k": "health-schnitt" }, "Schritte, Schnitt der letzten 7 Tage: " + schnitt.toLocaleString("de-DE")) : null);
}
function healthBefehl(tr) { // Adresse, die den Kurzbefehl „Kraftbuch Training“ mit den Trainingsdaten startet
  const min = Math.max(1, Math.round(((tr.ende || tr.start) - tr.start) / 60000)), iso = (t) => new Date(t).toISOString();
  const daten = { start: iso(tr.start), ende: iso(tr.ende || tr.start), minuten: min, saetze: tr.uebungen.reduce((a, x) => a + x.saetze.filter((s) => s.art !== "w").length, 0), kg: Math.round(volumen(tr)), name: tr.name || "Krafttraining" };
  return "shortcuts://run-shortcut?name=" + encodeURIComponent("Kraftbuch Training") + "&input=text&text=" + encodeURIComponent(JSON.stringify(daten));
}
function healthZurueck(tr) { location.href = healthBefehl(tr); }
function healthMehrKarte() { // Mehr: kurze Anleitung, Adresse zum Testen
  const test = location.origin + location.pathname + "#health=schritte:1234";
  return h("section", { class: "karte stapel", "data-k": "health-mehr" }, h("h2", null, "Apple Health"),
    h("p", { class: "klein leise" }, "Das Kraftbuch kann Health nicht selbst lesen. Ein Kurzbefehl in der Kurzbefehle-App holt Gewicht, Schritte, Ruhepuls und Schlaf und öffnet diese Seite mit den Werten. Nach dem Training schreibt der zweite Kurzbefehl das Training in Health. Kostenlos, ohne Entwicklerkonto."),
    h("p", { class: "klein leise" }, "Adresse für den Kurzbefehl „URL öffnen“: " + location.origin + location.pathname + "#health=kg:82,4;schritte:8200;puls:58;schlaf:7,2;kcal:450"),
    h("div", { class: "zeile" }, knopf("Test mit 1.234 Schritten", () => { location.href = test; }, "health-test", "klein zweit")));
}
