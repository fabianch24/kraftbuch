/* Laufen (ab 3.124, Fabian: „füge Laufen in die App ein, aber nur als Zusatz in den Einstellungen, den man erst aktivieren muss. Man soll die Daten von
   seiner Uhr manuell einfügen können, vor allem Dauerlauf, Intervalle“; Vorbilder: Strava, Garmin Connect). Aus: Karte, Menüpunkt und Ansicht verschwinden ganz. Ab 3.125 eigener Reiter im Menü und Knopf auf der Startseite.
   Gespeichert in S.db.koerper als Eintrag „lauf-<Zeit>“ mit lauf: { art, km, sek, puls, pmax, hm, gef, notiz, runden: [{ typ, m, sek, puls }] },
   also mit demselben Abgleich wie Gewicht und Maße. Einstellung: einst.laufen. */
function laufenAn() { return !!(S.db && S.db.einst && S.db.einst.laufen); }
const LAUF_ARTEN = ["Dauerlauf", "Intervalle", "Tempolauf", "Langer Lauf", "Wettkampf"];
function laufListe() { return lebend(S.db.koerper || {}).filter((e) => e.lauf).sort((a, b) => b.datum - a.datum); }
// Zeit lesen: „5:30“ = 5 min 30 s, „1:05:30“ = Stunden, „45“ oder „45,5“ = Minuten
function zeitLesen(t) {
  t = String(t == null ? "" : t).trim().replace(",", ".").replace(/\s*(min(uten|\.)?)$/i, ""); if (!t) return NaN; // ab 3.190 auch „28 min“
  const p = t.split(":").map((x) => Number(x)); if (p.some((x) => !isFinite(x) || x < 0)) return NaN;
  if (p.length === 1) return Math.round(p[0] * 60); if (p.length === 2) return Math.round(p[0] * 60 + p[1]); if (p.length === 3) return Math.round(p[0] * 3600 + p[1] * 60 + p[2]); return NaN;
}
function laufZeitText(s) { s = Math.round(s); const hh = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return hh ? hh + ":" + String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0") : m + ":" + String(r).padStart(2, "0"); }
function laufTempo(sek, km) { if (!(sek > 0) || !(km > 0)) return ""; const p = Math.round(sek / km); return Math.floor(p / 60) + ":" + String(p % 60).padStart(2, "0") + " /km"; }
function laufKm(l) { return l.km > 0 ? l.km : (l.runden || []).filter((r) => r.typ !== "pause").reduce((a, r) => a + (r.m || 0), 0) / 1000; }
function laufSek(l) { return l.sek > 0 ? l.sek : (l.runden || []).reduce((a, r) => a + (r.sek || 0), 0); }
// Tempo: ohne eingetragene Strecke kommt sie aus den Runden, dann zählen auch nur deren Zeiten (ab 3.190, vorher lagen die Trabpausen im Tempo)
function laufTempoSek(l) { if (!(l.km > 0)) { const s = (l.runden || []).filter((r) => r.typ !== "pause" && r.m > 0); if (s.length && s.every((r) => r.sek > 0)) return s.reduce((a, r) => a + r.sek, 0); } return laufSek(l); }
function laufLeer() { const d = new Date(); return { id: null, datum: tagSchluessel(d), art: "Dauerlauf", km: "", zeit: "", puls: "", pmax: "", hm: "", gef: 0, notiz: "", runden: [], gen: { n: "6", m: "400", z: "1:45", p: "1:30" } }; }
function laufForm() { return S.laufForm || (S.laufForm = laufLeer()); }
function laufBearbeiten(e) {
  const l = e.lauf; S.laufForm = { id: e.id, datum: tagSchluessel(new Date(e.datum)), art: l.art || "Dauerlauf", km: l.km ? kgText(l.km) : "", zeit: l.sek ? laufZeitText(l.sek) : "", puls: l.puls || "", pmax: l.pmax || "", hm: l.hm || "", gef: l.gef || 0, notiz: l.notiz || "",
    runden: (l.runden || []).map((r) => ({ typ: r.typ || "lauf", m: r.m || "", z: r.sek ? laufZeitText(r.sek) : "", puls: r.puls || "" })), gen: laufLeer().gen };
  S.laufAuf = true; render();
}
// ab 3.190: Was nicht lesbar ist, wird gemeldet. Vorher fiel es beim Speichern still weg (z. B. „5000“ als Kilometer).
function laufFehler(f) {
  const da = (x) => String(x == null ? "" : x).trim() !== "", zwischen = (x, a, b) => !da(x) || (zahl(x) >= a && zahl(x) <= b);
  if (da(f.km) && !(zahl(f.km) > 0 && zahl(f.km) < 500)) return "Die Strecke bitte in Kilometern, zum Beispiel 5,2.";
  if (da(f.zeit) && !(zeitLesen(f.zeit) > 0)) return "Die Zeit bitte als Minuten:Sekunden, zum Beispiel 28:30.";
  if (!zwischen(f.puls, 30, 230) || !zwischen(f.pmax, 30, 240)) return "Der Puls passt nicht. Trag Schläge pro Minute ein, zum Beispiel 145.";
  if (!zwischen(f.hm, 0, 8999)) return "Die Höhenmeter passen nicht.";
  const r = f.runden.findIndex((r) => (da(r.m) && !(zahl(r.m) > 0)) || (da(r.z) && !(zeitLesen(r.z) > 0)) || !zwischen(r.puls, 30, 230));
  return r < 0 ? null : "Runden, Zeile " + (r + 1) + ": Distanz in Metern, Zeit wie 1:45.";
}
function laufSpeichern() {
  const f = laufForm(), runden = [], fehler = laufFehler(f);
  if (fehler) { S.hinweis = fehler; return render(); }
  for (const r of f.runden) { const m = zahl(r.m), s = zeitLesen(r.z); if (!(m > 0) && !(s > 0)) continue; const o = { typ: r.typ === "pause" ? "pause" : "lauf" }; if (m > 0) o.m = Math.round(m); if (s > 0) o.sek = s; const p = zahl(r.puls); if (p >= 30 && p <= 230) o.puls = Math.round(p); runden.push(o); }
  const km = zahl(f.km), sek = zeitLesen(f.zeit), l = { art: f.art };
  if (km > 0 && km < 500) l.km = Math.round(km * 100) / 100; if (sek > 0) l.sek = sek;
  const p = zahl(f.puls), pm = zahl(f.pmax), hm = zahl(f.hm); if (p >= 30 && p <= 230) l.puls = Math.round(p); if (pm >= 30 && pm <= 240) l.pmax = Math.round(pm); if (hm > 0 && hm < 9000) l.hm = Math.round(hm);
  if (f.gef >= 1 && f.gef <= 5) l.gef = f.gef; if ((f.notiz || "").trim()) l.notiz = f.notiz.trim().slice(0, 500); if (runden.length) l.runden = runden;
  if (!(laufKm(l) > 0) && !(laufSek(l) > 0)) { S.hinweis = "Trag mindestens die Strecke oder die Zeit ein."; return render(); }
  const d = new Date((f.datum || tagSchluessel(new Date())) + "T12:00:00"); if (isNaN(d)) { S.hinweis = "Das Datum passt nicht."; return render(); }
  const id = f.id || "lauf-" + Date.now(); S.db.koerper[id] = { id, t: jetzt(), datum: d.getTime(), lauf: l };
  S.laufForm = null; S.laufAuf = false; S.laufOffen = id; sichern(); S.hinweis = "Lauf gespeichert."; render(); gesundFragen();
}
function laufLoeschen(id) { wegMitRueck("koerper", id, {}, beitragDa(id) ? zwei("Lauf gelöscht. Der Beitrag im Feed bleibt.", "Run deleted. The feed post stays.") : "Lauf gelöscht.", () => { S.laufOffen = id; }); S.laufOffen = null; sichern(); render(); }
// Intervalle erzeugen: n × (Belastung, Pause), wie bei der Uhr eingestellt; die Zeiten lassen sich danach einzeln anpassen
function laufIntervalleErzeugen() {
  const f = laufForm(), g = f.gen, n = Math.round(zahl(g.n)), m = zahl(g.m), z = zeitLesen(g.z), p = zeitLesen(g.p);
  if (!(n >= 1 && n <= 40) || !(m > 0)) { S.hinweis = "Trag Anzahl und Distanz je Intervall ein."; return render(); }
  for (let i = 0; i < n; i++) { f.runden.push({ typ: "lauf", m: String(m), z: g.z, puls: "" }); if (p > 0 && i < n - 1) f.runden.push({ typ: "pause", m: "", z: g.p, puls: "" }); }
  f.art = "Intervalle"; render();
}
function laufInput(f, k, pl, art, mehr) { return h("input", { class: "zahl-eingabe", inputmode: art || "decimal", placeholder: pl, "data-k": "lauf-" + k, value: f[k] == null ? "" : String(f[k]), oninput: (e) => { f[k] = e.target.value; }, ...(mehr || {}) }); }
function laufFeld(t, el) { return h("label", { class: "masse-feld" }, h("span", { class: "klein leise" }, t), el); }
function laufFormTeil() {
  const f = laufForm(), setz = (k, w) => { f[k] = w; render(); };
  const rundeZeile = (r, i) => h("div", { class: "lauf-runde", "data-k": "lauf-runde-" + i },
    h("button", { type: "button", class: "lauf-typ" + (r.typ === "pause" ? " pause" : ""), "data-k": "lauf-typ-" + i, "aria-label": r.typ === "pause" ? "Pause, antippen für Lauf" : "Lauf, antippen für Pause", onclick: () => { r.typ = r.typ === "pause" ? "lauf" : "pause"; render(); } }, r.typ === "pause" ? "Pause" : f.runden.slice(0, i + 1).filter((x) => x.typ !== "pause").length + ""),
    h("input", { class: "zahl-eingabe", inputmode: "decimal", placeholder: "m", "aria-label": "Distanz in Metern", "data-k": "lauf-rm-" + i, value: r.m, oninput: (e) => { r.m = e.target.value; } }),
    h("input", { class: "zahl-eingabe", inputmode: "text", placeholder: "Zeit", "aria-label": "Zeit", "data-k": "lauf-rz-" + i, value: r.z, oninput: (e) => { r.z = e.target.value; } }),
    h("input", { class: "zahl-eingabe", inputmode: "numeric", placeholder: "Puls", "aria-label": "Puls", "data-k": "lauf-rp-" + i, value: r.puls, oninput: (e) => { r.puls = e.target.value; } }),
    h("button", { type: "button", class: "text-knopf", "aria-label": "Runde entfernen", "data-k": "lauf-rweg-" + i, onclick: () => { f.runden.splice(i, 1); render(); } }, "×"));
  // ab 3.234: Im Alltag reichen Datum, Strecke, Zeit und Puls, vorher lag „Speichern“ eine Bildschirmhöhe tiefer. Der Rest klappt auf und ist offen, sobald er gebraucht wird.
  const alles = f.mehr || f.art === "Intervalle" || f.runden.length > 0 || !!(f.pmax || f.hm || f.gef || f.notiz);
  return h("section", { class: "karte stapel", "data-k": "lauf-form" }, h("h2", null, f.id ? "Lauf bearbeiten" : "Lauf eintragen"),
    h("p", { class: "klein leise" }, "Übernimm die Werte aus deiner Uhr oder App. Zeiten als Minuten:Sekunden, zum Beispiel 5:30, oder h:mm:ss."),
    h("div", { class: "segment lauf-arten", role: "group", "aria-label": "Art" }, LAUF_ARTEN.map((a) => h("button", { type: "button", "data-k": "lauf-art-" + a, "aria-pressed": f.art === a ? "true" : "false", onclick: () => setz("art", a) }, a))),
    h("div", { class: "masse-raster" },
      laufFeld("Datum", h("input", { type: "date", class: "zahl-eingabe", "data-k": "lauf-datum", value: f.datum, oninput: (e) => { f.datum = e.target.value; } })),
      laufFeld("Strecke (km)", laufInput(f, "km", "km")), laufFeld("Zeit", laufInput(f, "zeit", "45:00", "text")),
      laufFeld("Puls Ø", laufInput(f, "puls", "bpm", "numeric")), alles ? laufFeld("Puls max", laufInput(f, "pmax", "bpm", "numeric")) : null, alles ? laufFeld("Höhenmeter", laufInput(f, "hm", "m", "numeric")) : null),
    f.km && f.zeit && zahl(f.km) > 0 && zeitLesen(f.zeit) > 0 ? h("p", { class: "klein leise", "data-k": "lauf-tempo-vorschau" }, "Tempo " + laufTempo(zeitLesen(f.zeit), zahl(f.km))) : null,
    alles ? [
    h("p", { class: "klein leise" }, "Wie fühlte es sich an?"),
    h("div", { class: "segment", role: "group", "aria-label": "Gefühl" }, [[1, "Schwer"], [2, "Zäh"], [3, "Okay"], [4, "Gut"], [5, "Stark"]].map(([w, t]) => h("button", { type: "button", "data-k": "lauf-gef-" + w, "aria-pressed": f.gef === w ? "true" : "false", onclick: () => setz("gef", f.gef === w ? 0 : w) }, t))),
    h("div", { class: "stapel eng lauf-runden" }, h("strong", { class: "klein" }, "Runden und Intervalle (optional)"),
      h("p", { class: "klein leise" }, "Eine Runde pro Zeile, wie in der Rundenliste deiner Uhr. Das „Pause“-Feld links antippen, um Trabpausen zu markieren."),
      f.art === "Intervalle" || f.runden.length ? h("div", { class: "lauf-gen", "data-k": "lauf-gen" }, h("span", { class: "klein" }, "Schnell anlegen:"),
        h("input", { class: "zahl-eingabe", inputmode: "numeric", "aria-label": "Anzahl", "data-k": "lauf-gen-n", value: f.gen.n, oninput: (e) => { f.gen.n = e.target.value; } }), h("span", { class: "klein" }, "×"),
        h("input", { class: "zahl-eingabe", inputmode: "numeric", "aria-label": "Meter je Intervall", "data-k": "lauf-gen-m", value: f.gen.m, oninput: (e) => { f.gen.m = e.target.value; } }), h("span", { class: "klein" }, "m in"),
        h("input", { class: "zahl-eingabe", "aria-label": "Zeit je Intervall", "data-k": "lauf-gen-z", value: f.gen.z, oninput: (e) => { f.gen.z = e.target.value; } }), h("span", { class: "klein" }, "Pause"),
        h("input", { class: "zahl-eingabe", "aria-label": "Pause", "data-k": "lauf-gen-p", value: f.gen.p, oninput: (e) => { f.gen.p = e.target.value; } }),
        knopf("Anlegen", laufIntervalleErzeugen, "lauf-gen-los", "klein zweit")) : null,
      f.runden.map(rundeZeile),
      h("div", { class: "zeile umbruch" }, knopf([ic("plus"), "Runde"], () => { const l = f.runden[f.runden.length - 1]; f.runden.push({ typ: "lauf", m: l && l.typ !== "pause" ? l.m : "", z: "", puls: "" }); render(); }, "lauf-runde-neu", "klein zweit"),
        f.art !== "Intervalle" && !f.runden.length ? knopf("Als Intervalle", () => { f.art = "Intervalle"; render(); }, "lauf-als-intervalle", "klein zweit") : null)),
    h("label", { class: "stapel eng" }, h("span", { class: "klein leise" }, "Notiz"), h("input", { class: "suche", "data-k": "lauf-notiz", maxlength: "500", placeholder: "Strecke, Wetter, Schuhe …", value: f.notiz, oninput: (e) => { f.notiz = e.target.value; } }))] : h("button", { type: "button", class: "text-knopf links", "data-k": "lauf-alles", onclick: () => { f.mehr = true; render(); } }, ic("plus"), "Runden, Gefühl, Notiz"),
    h("div", { class: "zeile" }, knopf("Speichern", laufSpeichern, "lauf-speichern", "haupt dehn"), knopf("Abbrechen", () => { S.laufForm = null; S.laufAuf = false; render(); }, "lauf-abbrechen", "zweit")));
}
function laufWochen(liste) { // Kilometer der letzten 8 Wochen (Montag bis Sonntag), neueste zuletzt
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const ab = d.getTime(), w = [];
  for (let i = 7; i >= 0; i--) { const von = new Date(ab); von.setDate(von.getDate() - i * 7); const bis = new Date(von); bis.setDate(bis.getDate() + 7);
    const l = liste.filter((e) => e.datum >= von.getTime() && e.datum < bis.getTime()); w.push({ von: von.getTime(), km: l.reduce((a, e) => a + laufKm(e.lauf), 0), n: l.length }); }
  return w;
}
function laufZusammen(liste) {
  const w = laufWochen(liste), max = Math.max(1, ...w.map((x) => x.km));
  return h("div", { class: "stapel eng", "data-k": "lauf-wochen" }, h("p", { class: "klein leise" }, "Kilometer pro Woche, letzte 8 Wochen"),
    h("div", { class: "lauf-balken", role: "img", "aria-label": "Kilometer pro Woche: " + w.map((x) => kgText(Math.round(x.km * 10) / 10)).join(", ") }, w.map((x, i) => h("div", { class: "lauf-spalte" }, h("span", { class: "mini leise" }, x.km ? kgText(Math.round(x.km)) : ""), h("i", { class: i === 7 ? "jetzt" : "", style: "height:" + Math.max(x.km ? 6 : 2, Math.round(x.km / max * 64)) + "px" })))));
}
// ab 3.234: Wird man schneller? Nur Dauerläufe miteinander (Intervalle und lange Läufe sind anders gemeint), letzte 4 Wochen gegen die 4 davor, je mindestens 2.
function laufTrend(liste) {
  const tempo = (von, bis) => { const l = liste.filter((e) => e.lauf.art === "Dauerlauf" && e.datum > von && e.datum <= bis && laufKm(e.lauf) > 0 && laufTempoSek(e.lauf) > 0);
    return l.length < 2 ? null : l.reduce((a, e) => a + laufTempoSek(e.lauf), 0) / l.reduce((a, e) => a + laufKm(e.lauf), 0); };
  const t = jetzt() + TAG / 2, neu = tempo(t - 28 * TAG, t), alt = tempo(t - 56 * TAG, t - 28 * TAG);
  if (neu == null || alt == null) return null;
  const d = Math.round(alt) - Math.round(neu), p = laufTempo(neu, 1);
  return h("p", { class: "klein", "data-k": "lauf-trend" }, Math.abs(d) < 3 ? zwei("Dauerlauf, letzte 4 Wochen: " + p + ", wie in den 4 Wochen davor.", "Steady run, last 4 weeks: " + p + ", same as the 4 weeks before.")
    : zwei("Dauerlauf, letzte 4 Wochen: " + p + ", " + Math.abs(d) + " s " + (d > 0 ? "schneller" : "langsamer") + " als davor.", "Steady run, last 4 weeks: " + p + ", " + Math.abs(d) + " s " + (d > 0 ? "faster" : "slower") + " than before."));
}
function laufTage() { const m = {}; if (laufenAn()) for (const e of laufListe()) { const k = tagSchluessel(new Date(e.datum)); (m[k] = m[k] || []).push(e); } return m; } // ab 3.234: Läufe in Wochenkarte und Kalender
function laufZeile(e) {
  const l = e.lauf, km = laufKm(l), sek = laufSek(l), offen = S.laufOffen === e.id, tempo = laufTempo(laufTempoSek(l), km);
  const kopf = h("button", { type: "button", class: "zeile kraft-zeile", "data-k": "lauf-" + e.id, "aria-expanded": offen ? "true" : "false", onclick: () => { S.laufOffen = offen ? null : e.id; render(); }, ...haltenLauf(e) },
    h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, (l.art || "Lauf") + (km ? ", " + kgText(Math.round(km * 100) / 100) + " km" : "")), h("span", { class: "klein leise" }, datumText(e.datum, true) + (sek ? " · " + laufZeitText(sek) : "") + (tempo ? " · " + tempo : ""))), ic(offen ? "haken" : "rechts"));
  if (!offen) return h("li", null, kopf);
  const werte = [l.puls ? ["Puls Ø", l.puls + " bpm"] : null, l.pmax ? ["Puls max", l.pmax + " bpm"] : null, l.hm ? ["Höhe", l.hm + " m"] : null, l.gef ? ["Gefühl", ["", "Schwer", "Zäh", "Okay", "Gut", "Stark"][l.gef]] : null].filter(Boolean);
  const rn = l.runden || [], lauf = rn.filter((r) => r.typ !== "pause" && r.m && r.sek), best = lauf.length ? lauf.reduce((a, r) => (r.sek / r.m < a.sek / a.m ? r : a)) : null;
  let nr = 0;
  return h("li", { class: "stapel" }, kopf, werte.length ? h("div", { class: "werte" }, werte.map(([t, v]) => h("span", null, h("span", { class: "leise" }, t + " "), h("strong", null, v)))) : null,
    rn.length ? h("div", { class: "stapel eng", "data-k": "lauf-runden-liste" }, rn.map((r) => { const pause = r.typ === "pause", t = r.m && r.sek ? laufTempo(r.sek, r.m / 1000) : "";
      return h("div", { class: "zeile klein lauf-rz" + (pause ? " leise" : "") + (r === best && lauf.length > 2 ? " lauf-best" : "") }, h("span", { class: "lauf-nr" }, pause ? "Pause" : String(++nr)), h("span", { class: "dehn" }, (r.m ? r.m + " m" : "") + (r.sek ? (r.m ? " in " : "") + laufZeitText(r.sek) : "")), h("span", null, t), r.puls ? h("span", { class: "leise" }, r.puls + " bpm") : null); })) : null,
    l.notiz ? h("p", { class: "klein" }, l.notiz) : null,
    h("div", { class: "zeile umbruch" }, knopf([ic("bild"), "Im Feed posten"], () => { S.dialog = { art: "posten", id: e.id }; render(); }, "lauf-posten", "klein zweit"), knopf("Bearbeiten", () => laufBearbeiten(e), "lauf-bearb", "klein zweit"), knopf("Löschen", () => laufLoeschen(e.id), "lauf-weg", "klein text-knopf rot")));
}
function laufStatistik(liste) {
  const km = liste.reduce((a, e) => a + laufKm(e.lauf), 0), sek = liste.reduce((a, e) => a + (laufKm(e.lauf) > 0 ? laufTempoSek(e.lauf) : 0), 0), kmMitZeit = liste.reduce((a, e) => a + (laufSek(e.lauf) > 0 ? laufKm(e.lauf) : 0), 0);
  const lang = liste.reduce((a, e) => Math.max(a, laufKm(e.lauf)), 0), schnell = liste.filter((e) => laufKm(e.lauf) >= 3 && laufSek(e.lauf) > 0).reduce((a, e) => { const p = laufTempoSek(e.lauf) / laufKm(e.lauf); return a == null || p < a ? p : a; }, null);
  return h("div", { class: "werte", "data-k": "lauf-zahlen" }, h("span", null, h("strong", { class: "zahl" }, liste.length), liste.length === 1 ? " Lauf" : " Läufe"), h("span", null, h("strong", { class: "zahl" }, kgText(Math.round(km))), " km"),
    kmMitZeit > 0 && sek > 0 ? h("span", null, h("strong", { class: "zahl" }, laufTempo(sek, kmMitZeit).replace(" /km", "")), " Ø pro km") : null, lang > 0 ? h("span", null, h("strong", { class: "zahl" }, kgText(Math.round(lang * 10) / 10)), " km am längsten") : null,
    schnell ? h("span", null, h("strong", { class: "zahl" }, laufTempo(schnell, 1).replace(" /km", "")), " schnellster Lauf ab 3 km") : null);
}
function viewLaufen() {
  const liste = laufListe();
  return [h("header", { class: "kopf" }, h("p", { class: "klein fett leise" }, datumText(jetzt(), true)), h("h1", null, "Laufen")),
    S.laufAuf ? laufFormTeil() : h("section", { class: "karte stapel", "data-k": "lauf-start" }, liste.length ? [laufStatistik(liste), laufZusammen(liste), laufTrend(liste)] : h("p", { class: "klein leise" }, "Trag Läufe von deiner Uhr ein: Dauerläufe, Intervalle, Tempoläufe. Hier siehst du dann Kilometer pro Woche, dein Tempo und jede Runde."),
      knopf([ic("plus"), "Lauf eintragen"], () => { S.laufForm = laufLeer(); S.laufAuf = true; render(); }, "lauf-neu", "haupt breit")),
    liste.length ? h("section", { class: "karte stapel", "data-k": "lauf-liste" }, h("h2", null, "Deine Läufe"), h("ul", { class: "verlauf-liste" }, liste.slice(0, S.laufMehr || 20).map(laufZeile)),
      liste.length > (S.laufMehr || 20) ? knopf("Mehr zeigen", () => { S.laufMehr = (S.laufMehr || 20) + 20; render(); }, "lauf-mehr", "klein zweit") : null, liste.some(istGesund) ? gesundZeile() : null) : null];
}
function laufenKarte() { // Fortschritt: kurze Übersicht und Weg in die Ansicht, nur mit aktiviertem Zusatz
  if (!laufenAn()) return null; const liste = laufListe(), w = laufWochen(liste), diese = w[7];
  return h("section", { class: "karte stapel", "data-k": "laufen-karte" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Laufen"), h("button", { type: "button", class: "text-knopf", "data-k": "laufen-auf", onclick: () => zeige("laufen") }, ic("plus"), "Lauf eintragen")),
    liste.length ? h("button", { type: "button", class: "zeile kraft-zeile", "data-k": "laufen-oeffnen", onclick: () => zeige("laufen") }, h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, kgText(Math.round(diese.km * 10) / 10) + " km diese Woche"), h("span", { class: "klein leise" }, diese.n + (diese.n === 1 ? " Lauf" : " Läufe") + ", zuletzt " + datumText(liste[0].datum))), ic("rechts"))
      : h("p", { class: "klein leise" }, "Noch kein Lauf eingetragen. Übernimm Dauerläufe und Intervalle von deiner Uhr."));
}
function laufenEinstellungTeil() { // Einstellungen › Zusatzfunktionen
  const E = S.db.einst;
  return h("section", { class: "karte stapel", "data-k": "zusatz" }, h("h2", null, "Zusatzfunktionen"),
    h("label", { class: "schalter" }, h("span", { class: "dehn stapel eng" }, h("span", null, "Laufen"), h("span", { class: "mini leise" }, "Läufe von der Uhr eintragen")),
      h("input", { type: "checkbox", role: "switch", switch: "", "data-k": "laufen-schalter", checked: !!E.laufen, onchange: (e) => { E.laufen = e.target.checked; E.t = jetzt(); sichern(); render(); } })),
    E.laufen ? knopf("Laufen öffnen", () => zeige("laufen"), "laufen-oeffnen-einst", "klein zweit") : null);
}
