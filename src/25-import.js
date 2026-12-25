// Import aus Strong, Hevy und dem eigenen CSV-Export (ab 3.74, Vorbild: Hevy importiert Strong-Dateien). Wer von einer anderen App kommt,
// nimmt seinen Verlauf mit. Erkannt an den Spaltennamen: Strong („Exercise Name“, „Set Order“), Hevy („exercise_title“, „set_index“),
// Kraftbuch („Übung“, „Satz“). Ab 3.177: nur sichere Treffer werden still zugeordnet (feste Namensliste oder genau gleicher Name), bei allem anderen fragt der
// Import mit einem Vorschlag nach. Vorher reichte ein gemeinsames Wort, so landete gut die Hälfte typischer Namen bei einer anderen Übung.
// Trainings bekommen eine feste id aus Start und Name: zweimal importieren legt nichts doppelt an; ein Training mit gleichem Start bleibt.
function csvLesen(text) {
  text = String(text || "").replace(/^﻿/, ""); const erste = text.split(/\r?\n/)[0] || "", nT = (erste.match(/\t/g) || []).length, nS = (erste.match(/;/g) || []).length, nK = (erste.match(/,/g) || []).length, trenn = nT > nS && nT > nK ? "\t" : nS > nK ? ";" : ","; /* ab 3.90 auch Tabulator */
  const zeilen = []; let z = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === trenn) { z.push(f); f = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; z.push(f); f = ""; if (z.some((x) => x !== "")) zeilen.push(z); z = []; } else f += c; }
  z.push(f); if (z.some((x) => x !== "")) zeilen.push(z);
  const kopf = (zeilen.shift() || []).map((x) => x.trim()); return zeilen.map((r) => Object.fromEntries(kopf.map((k, i) => [k, (r[i] || "").trim()])));
}
function importDatum(s) {
  const M = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  let m = String(s).match(/^(\d{4})-(\d\d)-(\d\d)[ T]?(\d\d)?:?(\d\d)?/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0)).getTime();
  m = String(s).match(/^(\d{1,2}) ([A-Za-z]{3})\w* (\d{4}),? (\d{1,2}):(\d\d)/); if (m && M[m[2].toLowerCase()] != null) return new Date(+m[3], M[m[2].toLowerCase()], +m[1], +m[4], +m[5]).getTime();
  const t = Date.parse(s); return Number.isFinite(t) ? t : null;
}
let importWortRe = null;
function importWorte(name) { // Name als Wortliste in einer Schreibweise, Gerät als „@…“
  if (!importWortRe) importWortRe = IMPORT_WORTE.map(([a, b]) => [new RegExp("(^| )(?:" + a + ")(?= |$)", "g"), b]);
  let t = suchForm(String(name).replace(/['’]/g, ""));
  for (const [re, neu] of importWortRe) t = t.replace(re, (m, vorn, g) => vorn + neu.replace("$1", typeof g === "string" ? g : ""));
  return [...new Set(t.split(" ").filter(Boolean))].sort();
}
const importSchluessel = (name) => importWorte(name).join(" ");
let importVerzeichnis = null, importVerzGroesse = 0;
function importAlle() { return [...Object.values(UEBUNGEN), ...Object.values(KATALOG).filter((u) => !u.aus && !UEBUNGEN[u.id])]; }
function importNamenVon() { // Schlüssel → Übung. Rang: feste Liste, dann genau der Katalogname, dann Katalogname mit ergänztem Gerät
  const alle = importAlle(); if (importVerzeichnis && importVerzGroesse === alle.length) return importVerzeichnis;
  const v = new Map(), rein = (k, id, rang) => { const x = v.get(k); if (!x || rang < x.rang) v.set(k, { rang, ids: [id] }); else if (rang === x.rang && !x.ids.includes(id)) x.ids.push(id); };
  for (const [id, namen] of Object.entries(IMPORT_NAMEN)) if (UEBUNGEN[id] || KATALOG[id]) for (const n of namen.split("|")) rein(importSchluessel(n), id, 0);
  for (const u of alle) for (const n of [u.name, u.name_en, u.name_de, ...String(u.alt || "").split("|")]) { if (!n) continue; const w = importWorte(n); rein(w.join(" "), u.id, 1);
    if (!w.some((x) => x[0] === "@") && /^(lh|kh|ka|ma|sm|sz|kb|band|kg)$/.test(u.geraet)) rein([...w, "@" + u.geraet].sort().join(" "), u.id, 2); }
  importVerzGroesse = alle.length; return (importVerzeichnis = v);
}
function importGenau(name) { // Übung mit genau diesem deutschen Namen, heute oder früher
  const n = suchForm(name).trim(), alle = [...Object.values(S.db.uebungen).filter((u) => !u.weg && !/^eigen-imp-/.test(u.id)), ...importAlle()];
  const t = alle.find((u) => suchForm(u.name).trim() === n) || alle.find((u) => String(u.alt || "").split("|").some((a) => a && suchForm(a).trim() === n));
  return t ? t.id : null;
}
function importEnglisch(name) { const n = suchForm(name).trim(), u = [...Object.values(UEBUNGEN), ...Object.values(KATALOG)].find((u) => u.name_en && suchForm(u.name_en).trim() === n); return u ? u.id : null; }
// Fabians früher geprüfte Zuordnungen (ab 3.107/3.110). Seit 3.177 ersetzt durch IMPORT_NAMEN, hier nur noch für die Reparatur alter Importe.
function strongName(name) {
  const k = String(name).trim().toLowerCase(), id = { "incline chest press (machine)": "brustpresse", "pullover (machine)": "db-pullover" }[k]; return id && (KATALOG[id] || UEBUNGEN[id]) ? id : null;
}
function importSicher(name) { // Kennung nur, wenn es wirklich dieselbe Übung ist, sonst null
  const genau = importGenau(name); if (genau) return genau;
  const x = importNamenVon().get(importSchluessel(name)); return x && x.ids.length === 1 ? x.ids[0] : null;
}
// Vorschläge für unsichere Namen: gemeinsame Bewegungswörter, gleiches Gerät zählt dazu. nah = die Bewegung passt, der erste darf vorausgewählt sein.
const IMPORT_BEWEGUNG = ["press", "curl", "row", "squat", "fly", "raise", "deadlift", "lunge", "extension", "pulldown", "pushdown", "pullup", "chinup", "dip", "pushup", "crunch", "plank", "shrug", "thrust", "kickback", "pullover", "clean", "snatch", "swing", "twist"];
function importVorschlaege(name) {
  const k = importSchluessel(name);
  for (const [id, namen] of Object.entries(IMPORT_AEHNLICH)) if ((UEBUNGEN[id] || KATALOG[id]) && namen.split("|").some((n) => importSchluessel(n) === k)) { const rest = importAehnlichste(name).ids.filter((x) => x !== id); return { ids: [id, ...rest].slice(0, 3), nah: true }; }
  return importAehnlichste(name);
}
function importAehnlichste(name) {
  const w = importWorte(name), geraet = w.find((x) => x[0] === "@"), bew = w.filter((x) => x[0] !== "@"), kopf = bew.filter((x) => IMPORT_BEWEGUNG.includes(x));
  const punkte = importAlle().map((u) => { let best = 0, nah = false;
    for (const n of [u.name, u.name_en]) { if (!n) continue; const x = importWorte(n), xb = x.filter((y) => y[0] !== "@"), gleich = bew.filter((y) => xb.includes(y)), k2 = kopf.some((y) => xb.includes(y));
      if (!gleich.length || (kopf.length && !k2)) continue;
      const xg = x.find((y) => y[0] === "@") || "@" + u.geraet, p = (2 * gleich.length + (k2 ? 1 : 0)) / (bew.length + xb.length) + (geraet ? (xg === geraet ? 0.35 : -0.15) : 0) - (u.selten ? 0.25 : 0);
      if (p > best) { best = p; nah = k2 || gleich.length >= 2; } }
    return { id: u.id, p: best, nah, l: u.name.length }; }).filter((x) => x.p > 0).sort((a, b) => b.p - a.p || a.l - b.l).slice(0, 3);
  return { ids: punkte.map((x) => x.id), nah: !!(punkte[0] && punkte[0].nah) };
}
function importUebung(name, cache, eigenerExport) {
  if (cache[name]) return cache[name];
  // ab 3.170: In der eigenen Tabelle ist ein unbekannter Name eine selbst angelegte Übung. Vorher landete sie bei irgendeiner ähnlichen (bis zu „Plank“).
  // ab 3.233: Auf Englisch stehen in der eigenen Tabelle die englischen Namen. Vorher wurde daraus beim Laden je Übung eine zweite, eigene.
  if (eigenerExport) return (cache[name] = importGenau(name) || importEnglisch(name) || importEigen(name));
  const frueher = importEigenId(name); // ab 3.186: schon einmal von Hand zusammengelegt, dann nicht wieder fragen
  return (cache[name] = importSicher(name) || (istUmgezogen(frueher) ? frueher : "?" + name));
}
const importEigenId = (name) => "eigen-imp-" + suchForm(name).replace(/[^a-z0-9]+/g, "-").slice(0, 40);
function importEigen(name) {
  const id = importEigenId(name);
  if (!S.db.uebungen[id] || S.db.uebungen[id].weg) S.db.uebungen[id] = { id, name: name.slice(0, 60), gruppe: "Ganzkörper", geraet: /dumbbell|kurzhantel/i.test(name) ? "kh" : /barbell|langhantel/i.test(name) ? "lh" : /cable|kabel/i.test(name) ? "ka" : /machine|maschine/i.test(name) ? "ma" : "kg", eigen: true, t: jetzt() };
  return id;
}
function importLesen(text) {
  const rows = csvLesen(text); if (!rows.length) return textLesen(text); const h0 = Object.keys(rows[0]);
  const sp = (re) => h0.find((k) => re.test(k)); /* ab 3.90 (Fabian: Strong exportiert als Textdatei): Spalten tolerant finden, alte und neue Strong-Fassung, Deutsch und Englisch */
  // ab 3.98 (Fabians echter Export vom 11.12.: Spalten „Workout“, „Exercise“, „Set“, „Workout Duration (s)“ und „Duration (s)“ je Satz)
  const trDauer = sp(/workout.?duration|trainingsdauer/i);
  const SP = { datum: sp(/^(date|datum)\b/i), name: sp(/^workout(.?name)?$|^training$/i), ue: sp(/^exercise(.?name)?$|name der übung|^übung$/i), reihe: sp(/^set(.?order)?$|satz.?(reihenfolge|nr)|^satz$/i), kg: sp(/^(weight|gewicht)/i), wdh: sp(/^(reps|wiederh)/i), rpe: sp(/^rpe$/i),
    dauer: trDauer || sp(/^(duration|dauer)/i), sek: sp(/^(seconds|sekunden)$/i) || (trDauer ? sp(/^(duration|dauer)\s*\((s|sec|sek)/i) : null) };
  const art = h0.includes("exercise_title") ? "hevy" : h0.includes("Übung") && h0.includes("Satz") && h0.includes("Gewicht (kg)") ? "kraftbuch" : SP.ue && SP.datum && SP.wdh ? "strong" : null; if (!art) return textLesen(text);
  const lb = SP.kg && /lb/i.test(SP.kg);
  const num = (x) => { const n = zahl(String(x || "").replace(/[^\d,.-]/g, "")); return Number.isFinite(n) ? n : null; }, trs = {}, cache = {};
  for (const r of rows) {
    let start, name, dauer = null, ue, typ = "n", kg, wdh, rir = null;
    if (art === "strong") { start = importDatum(r[SP.datum]); name = SP.name ? r[SP.name] : ""; ue = r[SP.ue]; const d = String(SP.dauer ? r[SP.dauer] : "");
      if (/^\d+$/.test(d.trim())) dauer = /sec|sek|\(s\)/i.test(SP.dauer) ? Math.round(+d / 60) : +d; else { const hh = +(d.match(/(\d+)\s*h/) || [0, 0])[1], mm = +(d.match(/(\d+)\s*m/) || [0, 0])[1]; dauer = (hh * 60 + mm) || null; }
      const so = String(SP.reihe ? r[SP.reihe] : ""); typ = /^w/i.test(so) ? "w" : /^d/i.test(so) ? "d" : /^f/i.test(so) ? "f" : "n"; if (/^rest/i.test(so)) continue;
      kg = num(r[SP.kg]); if (kg != null && lb) kg = Math.round(kg * 0.4536 * 4) / 4; wdh = num(r[SP.wdh]); if (!(wdh > 0) && SP.sek && num(r[SP.sek])) wdh = num(r[SP.sek]); const rpe = SP.rpe ? num(r[SP.rpe]) : null; if (rpe) rir = Math.max(0, Math.round(10 - rpe)); }
    else if (art === "hevy") { start = importDatum(r["start_time"]); name = r["title"]; ue = r["exercise_title"]; const e = importDatum(r["end_time"]); dauer = e && start && e > start ? Math.round((e - start) / 60000) : null;
      typ = { warmup: "w", dropset: "d", failure: "f" }[String(r["set_type"]).toLowerCase()] || "n"; kg = num(r["weight_kg"]); wdh = num(r["reps"]); if (wdh == null && num(r["duration_seconds"])) wdh = num(r["duration_seconds"]); const rpe = num(r["rpe"]); if (rpe) rir = Math.max(0, Math.round(10 - rpe)); }
    else { start = importDatum(r["Datum"] + " " + (r["Uhrzeit"] || "12:00")); name = r["Training"]; ue = r["Übung"]; dauer = num(r["Dauer (min)"]);
      typ = Object.entries(ART_NAME).find(([, t]) => t === r["Art"]) ? Object.entries(ART_NAME).find(([, t]) => t === r["Art"])[0] : "n"; kg = num(r["Gewicht (kg)"]); wdh = num(r["Wiederholungen"]); rir = num(r["Reserve"]); }
    if (!start || !ue || !(wdh > 0)) continue;
    const key = start + "|" + (name || ""), tr = trs[key] || (trs[key] = { id: "imp-" + start.toString(36) + "-" + suchForm(name || "t").replace(/[^a-z0-9]/g, "").slice(0, 12), t: jetzt(), start, ende: start + (dauer || 60) * 60000, name: (name || "Training").slice(0, 60), uebungen: [], importiert: art });
    const uid = importUebung(ue, cache, art === "kraftbuch"); let x = tr.uebungen[tr.uebungen.length - 1]; if (!x || x.u !== uid) { x = { u: uid, saetze: [] }; tr.uebungen.push(x); }
    if (art === "kraftbuch" && r["Supersatz"]) x.ss = tr.id + "-ss" + r["Supersatz"]; // ab 3.232
    x.saetze.push({ kg: kg || 0, wdh, art: typ, ok: true, ...(rir != null ? { rir } : {}) });
  }
  for (const tr of Object.values(trs)) ssAufraeumen(tr.uebungen);
  return { art, trainings: Object.values(trs) }; // unsichere Übungen stehen als „?Name“ darin, bis bestätigt ist
}
function importieren(datei) {
  if (!datei) return; datei.text().then((text) => importText(text)).catch(() => { S.hinweis = "Diese Datei kann das Kraftbuch nicht lesen."; render(); });
}
const APPNAME = { strong: "Strong", hevy: "Hevy", kraftbuch: "der Tabelle", text: "dem Text" };
function importSchonDa(liste) { // Trainings, die es noch nicht gibt (gleiche Kennung oder gleicher Start)
  const starts = new Set(trainingsNeu().map((tr) => Math.round(tr.start / 60000)));
  return liste.filter((tr) => !(S.db.trainings[tr.id] || starts.has(Math.round(tr.start / 60000))));
}
function importText(text) {
  const r = importLesen(text);
  if (!r || !r.trainings.length) { S.hinweis = "Darin hat das Kraftbuch keine Trainings gefunden. Nimm die Exportdatei aus Strong oder Hevy oder kopierten Trainingstext."; return render(); }
  const neu = importSchonDa(r.trainings), saetze = {};
  for (const tr of neu) for (const x of tr.uebungen) if (x.u[0] === "?") saetze[x.u] = (saetze[x.u] || 0) + x.saetze.length;
  const offen = Object.keys(saetze).sort((a, b) => saetze[b] - saetze[a]).map((u) => { const vor = importVorschlaege(u.slice(1)); return { u, name: u.slice(1), n: saetze[u], vor: vor.ids, wahl: vor.nah ? vor.ids[0] : null }; });
  const da = r.trainings.length - neu.length;
  if (!offen.length) return importSpeichern(r.art, neu, da);
  S.impFrage = { art: r.art, trainings: neu, da, offen, auf: null }; S.importAuf = false; render();
  const z = document.querySelector('[data-k="import-frage"]'); if (z) z.scrollIntoView({ block: "start" });
}
function importSpeichern(art, trainings, da) {
  let n = 0; for (const tr of importSchonDa(trainings)) { S.db.trainings[tr.id] = tr; S.offen.add("t-" + monatVon(tr.start)); n++; }
  sichern(); S.hinweis = n + (n === 1 ? " Training" : " Trainings") + " aus " + APPNAME[art] + " übernommen" + (da ? ", " + da + " waren schon da" : "") + "."; S.importAuf = false; S.impFrage = null; render();
}
function importBestaetigen() {
  const F = S.impFrage, ziel = {};
  for (const o of F.offen) { if (o.wahl) ziel[o.u] = o.wahl; else { const id = importEigen(o.name); ziel[o.u] = id; S.db.uebungen[id].bleibt = true; /* selbst so gewählt: importReparatur lässt sie */ S.offen.add("stamm"); } }
  for (const tr of F.trainings) for (const x of tr.uebungen) if (ziel[x.u]) x.u = ziel[x.u];
  importSpeichern(F.art, F.trainings, F.da); window.scrollTo(0, 0);
}
// Rückfrage für unsichere Namen (ab 3.177): jede Zeile hat schon einen Vorschlag, ein Knopf übernimmt alle. Antippen zeigt andere und die Suche.
function importWahl(o, i, id) {
  return h("button", { type: "button", class: "import-wahl", "data-k": "import-wahl-" + i + "-" + (id || "eigen"), "aria-pressed": o.wahl === id ? "true" : "false", onclick: () => { o.wahl = id; S.impFrage.auf = null; render(); } },
    id ? daumen(id) : h("span", { class: "daumen ohne", "aria-hidden": "true" }, ic("plus")), h("span", { class: "dehn" }, id ? uebung(id).name : "Als eigene Übung behalten"));
}
function importFrageTeil() {
  const F = S.impFrage, n = F.offen.length;
  return h("section", { class: "karte stapel", "data-k": "import-frage" }, h("h2", null, "Kurz prüfen"),
    h("p", { class: "klein leise" }, "Nicht sicher zugeordnet: " + n + ". Passt ein Vorschlag nicht, tippe ihn an."),
    F.offen.map((o, i) => { const auf = F.auf === i, treffer = h("div", { class: "stapel eng" });
      return h("div", { class: "import-zeile", "data-k": "import-zeile-" + i },
        h("p", { class: "klein leise" }, o.name + " · " + o.n + (o.n === 1 ? " Satz" : " Sätze")),
        h("button", { type: "button", class: "import-wahl", "data-k": "import-aendern-" + i, "aria-expanded": auf ? "true" : "false", onclick: () => { F.auf = auf ? null : i; render(); } },
          o.wahl ? daumen(o.wahl) : h("span", { class: "daumen ohne", "aria-hidden": "true" }, ic("plus")), h("span", { class: "dehn" }, o.wahl ? uebung(o.wahl).name : "Als eigene Übung behalten"), h("span", { class: "klein leise" }, auf ? "schließen" : "ändern")),
        auf ? h("div", { class: "stapel eng import-andere" }, o.vor.filter((id) => id !== o.wahl).map((id) => importWahl(o, i, id)), o.wahl ? importWahl(o, i, null) : null,
          h("input", { type: "search", class: "suche", "data-k": "import-suche", placeholder: "Andere Übung suchen", "aria-label": "Andere Übung suchen", autocomplete: "off",
            oninput: (e) => { const q = e.target.value.trim(); treffer.replaceChildren(...(q ? uebungenTreffer(q, null, true).slice(0, 6).map((u) => importWahl(o, i, u.id)) : [])); } }), treffer) : null); }),
    h("div", { class: F.auf == null ? "plan-los stapel eng" : "stapel eng" }, knopf("So übernehmen", importBestaetigen, "import-bestaetigen", "haupt breit")),
    knopf("Abbrechen", () => { S.impFrage = null; render(); }, "import-abbrechen", "zweit klein"));
}
// ab 3.90: Trainings als Text, so wie Strong sie beim Teilen schreibt („Satz 1: 80 kg × 8“ oder „Set 1: 80 kg × 8“), auch eingefügt.
// Aufbau: Name, Datumszeile, dann je Übung eine Zeile mit dem Namen und darunter die Sätze; Leerzeilen trennen. Mehrere Trainings hintereinander gehen auch.
function textDatum(z) {
  const M = { jan: 0, feb: 1, mär: 2, mar: 2, apr: 3, mai: 4, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, dez: 11, dec: 11 };
  let m = z.match(/(\d{1,2})\.\s*([A-Za-zÄäÖöÜü]{3})[a-zäöü]*\.?\s+(\d{4})(?:\D+(\d{1,2}):(\d\d))?/); if (m && M[m[2].toLowerCase()] != null) return new Date(+m[3], M[m[2].toLowerCase()], +m[1], +(m[4] || 12), +(m[5] || 0)).getTime();
  m = z.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:\D+(\d{1,2}):(\d\d)\s*(AM|PM)?)?/i); if (m && M[m[1].toLowerCase()] != null) { let hh = +(m[4] || 12); if (m[6] && /pm/i.test(m[6]) && hh < 12) hh += 12; if (m[6] && /am/i.test(m[6]) && hh === 12) hh = 0; return new Date(+m[3], M[m[1].toLowerCase()], +m[2], hh, +(m[5] || 0)).getTime(); }
  m = z.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\D+(\d{1,2}):(\d\d))?/); if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 12), +(m[5] || 0)).getTime();
  m = z.match(/(\d{4})-(\d\d)-(\d\d)/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime();
  return null;
}
function textLesen(text) {
  const zeilen = String(text || "").replace(/\r/g, "").split("\n").map((z) => z.trim()), trs = [], cache = {};
  const satzRe = /^(?:(?:satz|set|w|d|f)\s*\d*\s*[:.)-]?\s*)?([+]?\d+(?:[.,]\d+)?)\s*(kg|lbs?)?\s*[×x*]\s*(\d+)(?:\s*(?:@|rpe)\s*(\d+(?:[.,]\d)?))?/i, nurWdh = /^(?:(?:satz|set)\s*\d+\s*[:.]?\s*)?(\d+)\s*(?:wdh|wiederholungen|reps)\b/i;
  let tr = null, x = null, name = "", vorher = "";
  for (const z of zeilen) {
    if (!z) { x = null; continue; }
    const d = textDatum(z);
    if (d && !satzRe.test(z)) { tr = { id: "imp-" + d.toString(36) + "-" + suchForm(vorher || "t").replace(/[^a-z0-9]/g, "").slice(0, 12), t: jetzt(), start: d, ende: d + 3600e3, name: (vorher || "Training").slice(0, 60), uebungen: [], importiert: "text" }; trs.push(tr); x = null; vorher = ""; continue; }
    const s1 = z.match(satzRe), s2 = s1 ? null : z.match(nurWdh);
    if ((s1 || s2) && tr && x) { const typ = /^w/i.test(z) || /aufwärm|warm/i.test(z) ? "w" : /^d\b|drop/i.test(z) ? "d" : /^f\b|versagen|failure/i.test(z) ? "f" : "n";
      let kg = s1 ? zahl(s1[1].replace("+", "")) : 0; if (s1 && /lb/i.test(s1[2] || "")) kg = Math.round(kg * 0.4536 * 4) / 4; const rpe = s1 && s1[4] ? zahl(s1[4]) : null;
      x.saetze.push({ kg: kg || 0, wdh: +(s1 ? s1[3] : s2[1]), art: typ, ok: true, ...(rpe ? { rir: Math.max(0, Math.round(10 - rpe)) } : {}) }); continue; }
    if (tr && !(s1 || s2) && !/^(https?:|@|#)/.test(z) && z.length < 80) { const uid = importUebung(z.replace(/^\d+\s*[×x]\s*/, ""), cache); x = { u: uid, saetze: [] }; tr.uebungen.push(x); vorher = z; continue; }
    vorher = z;
  }
  const gut = trs.map((t) => ({ ...t, uebungen: t.uebungen.filter((y) => y.saetze.length) })).filter((t) => t.uebungen.length);
  return gut.length ? { art: "text", trainings: gut } : null;
}
function importTeil() {
  if (S.impFrage) return importFrageTeil();
  return h("section", { class: "karte stapel", "data-k": "import-csv" }, h("h2", null, "Aus Strong oder Hevy übernehmen"),
    h("p", { class: "klein leise" }, "Dort in den Einstellungen „Daten exportieren“, dann die Datei hier laden."),
    h("div", { class: "zeile umbruch" }, h("label", { class: "knopf klein zweit", "data-k": "import-csv-knopf" }, "Datei laden", h("input", { type: "file", accept: ".csv,.txt,text/csv,text/plain,text/*", hidden: true, "data-k": "import-csv-datei", "aria-label": "Exportdatei wählen", onchange: (e) => importieren(e.target.files[0]) })),
      h("button", { type: "button", class: "knopf klein zweit", "data-k": "import-text-auf", "aria-expanded": S.importAuf ? "true" : "false", onclick: () => { S.importAuf = !S.importAuf; render(); } }, "Text einfügen")),
    S.importAuf ? h("div", { class: "stapel eng" }, h("textarea", { class: "suche import-feld", rows: "6", "data-k": "import-text", "aria-label": "Trainingstext", placeholder: "Push\nDonnerstag, 3. Dezember 2026 um 18:02\n\nBankdrücken (Langhantel)\nSatz 1: 80 kg × 8\nSatz 2: 80 kg × 8", oninput: (e) => { S.importTextWert = e.target.value; }, value: S.importTextWert || "" }),
      knopf("Übernehmen", () => importText(S.importTextWert || ""), "import-text-los", "haupt klein")) : null);
}

