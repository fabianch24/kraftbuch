/* ---------- Extras (ab 3.33, Nachtschicht 10./11.12.2026: Fabian „die App weiter verbessern, Ideen von anderen Apps, besser machen“) ----------
Kraftrechner und Stagnation in der Übungsansicht. Alles rechnet nur aus vorhandenen Trainings, nichts wird zusätzlich gespeichert.
Gezeichnet wird zum ersten Mal erst in 90-los.js, nach dieser Datei. */

// Kraftrechner (wie die Prozenttabelle in Strong, aber mit machbaren Gewichten): aus dem geschätzten Maximum (Epley) rückwärts das Gewicht,
// das für eine Wiederholungszahl ungefähr bis zum Versagen geht. Gerundet auf das nächste machbare Gewicht (Scheiben, Kurzhantelschritt).
function bestwerteJeWdh(uid) { // schwerstes Gewicht, das schon mit mindestens w Wiederholungen geschafft wurde
  const saetze = []; for (const tr of trainingsNeu()) for (const x of tr.uebungen) if (x.u === uid) for (const s of x.saetze) if (zaehlt(s)) saetze.push(s);
  return (w) => saetze.filter((s) => s.wdh >= w).reduce((m, s) => Math.max(m, s.kg), 0); // nicht für Übungen mit Hilfe (dort kein Maximum)
}
function kraftRechner(u, r) {
  if (!(r.e1rm > 0) || standardBereich(u.id).einheit !== "wdh" || u.geraet === "kg") return null;
  const best = bestwerteJeWdh(u.id);
  const zeilen = [1, 3, 5, 8, 10, 12, 15].map((w) => { const roh = w <= 1 ? r.e1rm : r.e1rm / (1 + w / 30), kg = Math.max(stangeVon(u.geraet, u.id), naechstesGewicht(roh, u.geraet, 0, u.id)); return { w, kg, p: Math.round((roh / r.e1rm) * 100), bisher: best(w) }; });
  return klappTeil("kraftrechner", "Kraftrechner", "Gewicht für 1 bis 15 Wiederholungen", () => h("section", { class: "karte", "data-k": "kraftrechner" },
    h("p", { class: "klein leise" }, "Geschätzt aus deinem Maximum (" + gewText(u.id, r.e1rm, true) + "): so viel schaffst du etwa bis zum Versagen. Für Arbeitssätze mit 1 bis 3 Wiederholungen Reserve etwas weniger. Rechts dein bestes Gewicht mit mindestens so vielen Wiederholungen."),
    h("div", { class: "rechner", role: "table", "aria-label": "Gewicht je Wiederholungszahl" },
      h("div", { class: "rechner-zeile kopf", role: "row" }, ["Wdh", "Geschätzt", "Bisher geschafft"].map((t) => h("span", { role: "columnheader" }, t))),
      zeilen.map((z) => h("div", { class: "rechner-zeile", role: "row" }, h("span", { role: "cell", class: "zahl" }, String(z.w)),
        h("span", { role: "cell", class: "rechner-balken" }, h("strong", { class: "zahl" }, gewText(u.id, z.kg)), h("small", { class: "zahl" }, z.p + " %")),
        h("span", { role: "cell", class: "zahl rechner-bisher" + (z.bisher && z.bisher >= z.kg - 0.05 ? " gut" : "") }, z.bisher ? gewText(u.id, z.bisher) : "–"))))));
}

// Stagnation (ab 3.33): Hat eine Übung seit mindestens 4 Trainings kein neues geschätztes Maximum, schlägt die App etwas vor. Vorbild: Fitbod und
// Hevy zeigen nur Kurven, sagen aber nicht, was man tun kann. Grundlage: Eine leichtere Woche (Deload) ist unter Trainer:innen üblich und
// wird meist alle 4 bis 8 Wochen eingeplant (Bell u. a. 2023, Befragung); ein anderer Wiederholungsbereich bringt ähnlich viel Muskelaufbau
// (Schoenfeld u. a. 2017, Metaanalyse), kann also ohne Nachteil abgewechselt werden.
// ab 3.123 (Fabian: nach dem Import kam „seit Wochen kein Maximum“, obwohl der Rekord 1-2 Jahre alt war): Es zählt nur der aktuelle Rekord der letzten 8 Wochen
// (mindestens 5 Trainings darin); der Allzeit-Rekord wird nur daneben gezeigt. Gleicher Ort (Gym/Gerät) wie beim letzten Mal.
const STAG_TAGE = 56;
// ab 3.167: je Wiederholungsbereich (sonst zählt jeder leichte Tag als „kein Maximum“). „alle“: in keinem Bereich geht es voran.
function stagnation(uid) {
  const ort = ortAktuell(uid), gruppen = bereiche(uid, ort, jetzt() - 2 * STAG_TAGE * 864e5), tage = gruppen ? 2 * STAG_TAGE : STAG_TAGE, frueh = seitPause(jetzt()), /* ab 3.195: nach einer langen Pause neu zählen */ funde = []; let geprueft = 0;
  for (const g of gruppen || [null]) {
    if (g && !(g.zuletzt >= jetzt() - 28 * 864e5)) continue; // aufgegebene Bereiche nicht anmahnen
    const alle = verlaufUebung(uid, ort, g && g.xs), v = alle.filter((d) => d.t >= Math.max(frueh, jetzt() - tage * 864e5)); if (v.length < 5) continue;
    geprueft++;
    const w = nurWdh(uid) ? "wdh" : "e1rm"; // ab 3.196: ohne Gewicht zählen die Wiederholungen, sonst hieß es trotz Fortschritt „kein neues Maximum“
    let best = -1, bi = 0; v.forEach((d, i) => { if (d[w] > best * 1.005) { best = d[w]; bi = i; } });
    let all = alle[0]; for (const d of alle) if (d[w] > all[w]) all = d;
    const seit = v.length - 1 - bi; if (seit >= 4) funde.push({ seit, best, wann: v[bi].t, allzeit: all[w], allzeitWann: all.t, ort, tage, bereich: g ? g.name : null });
  }
  return funde.length ? { ...funde[0], alle: funde.length === geprueft } : null;
}
function stagnationTeil(uid) {
  const s = stagnation(uid); if (!s) return null;
  const ohne = nurWdh(uid), wert = (w) => (ohne ? kgText(w) + " " + wdhEinheit(uid) : gewText(uid, w, true));
  return klappTeil("stagnation", "Seit " + s.seit + " Trainings " + (istHilfe(uid) ? "kein Fortschritt" : ohne ? "kein neuer Bestwert" : "kein neues Maximum") + (s.bereich ? " bei " + s.bereich : ""), "Was jetzt oft hilft", () => h("section", { class: "karte stapel hinweis-karte", "data-k": "stagnation" },
    h("p", { class: "klein" }, istHilfe(uid) ? "Dein bestes Training der letzten " + s.tage / 7 + " Wochen war am " + datumText(s.wann) + "." + (s.ort ? " Ort: " + s.ort + "." : "") + " Das ist normal und kein Grund zur Sorge. Was oft hilft:" : (ohne ? "Bester Satz der letzten " : "Bestes geschätztes Maximum der letzten ") + s.tage / 7 + " Wochen: " + wert(s.best) + " (" + datumText(s.wann) + ")."
      + (s.allzeit > s.best * 1.005 ? " Allzeit-Rekord: " + wert(s.allzeit) + " (" + datumText(s.allzeitWann) + ")." : "") + (s.ort ? " Ort: " + s.ort + "." : "") + " Das ist normal und kein Grund zur Sorge. Was oft hilft:"),
    h("ul", { class: "tipp-liste klein" },
      h("li", null, h("strong", null, "Eine leichtere Woche: "), "gleiche Übungen, etwa die Hälfte der Sätze, " + (istHilfe(uid) ? "10 Prozent mehr Hilfe" : ohne ? "keinen Satz bis ganz ans Ende" : "Gewicht 10 Prozent runter") + ". Danach geht es meist weiter."),
      h("li", null, h("strong", null, "Anderer Wiederholungsbereich: "), "zum Beispiel 4 Wochen 5 bis 8 statt 8 bis 12. Für Muskelaufbau wirkt das ähnlich."),
      h("li", null, h("strong", null, "Eine Variante: "), "etwa Kurzhantel statt Langhantel, oben bei den Varianten."),
      h("li", null, h("strong", null, "Schlaf und Essen: "), "genug Eiweiß (etwa 1,6 g pro kg Körpergewicht) und 7 bis 9 Stunden Schlaf.")),
    leichteWoche() ? null : knopf("Leichte Woche starten", leichtStarten, "stagnation-leicht", "zweit klein")), "hinweis-karte"); /* ab 3.54 */
}

// Wochenziel (ab 3.34): Karte oben auf der Trainingsseite statt der Textzeile „Diese Woche …“. Ring mit Trainings dieser Woche gegen das Ziel,
// darunter die sieben Tage (Punkt = trainiert) und die Wochen in Folge. Vorbild: Apple Fitness (Ringe) und Strava (Wochenziel), hier mit der Zahl
// der Trainingstage. Ziel: eigene Wahl (einst.wochenziel), sonst die Tage des Plans, sonst 3. Antippen von „Ziel“ schaltet 1 bis 7 durch.
function tagKurz() { return englisch() ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] : ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]; }
function wochenziel() { const E = S.db.einst, P = aktiverPlan(); return E.wochenziel || (P && planTage(P).length) || 3; }
function wocheStand() {
  const m = montag(jetzt()), ab = new Date(m); ab.setHours(0, 0, 0, 0);
  const tage = tagKurz().map((_, i) => { const d = new Date(ab); d.setDate(d.getDate() + i); return tagSchluessel(d); });
  const trainiert = new Set(), heute = tagSchluessel(new Date()); let n = 0;
  for (const tr of trainingsNeu()) { if (tr.start < ab.getTime()) break; if (tr.mobility) continue; n++; trainiert.add(tagSchluessel(new Date(tr.start))); }
  const laeufe = laufTage();
  return { n, tage: tage.map((k) => ({ k, an: trainiert.has(k), lauf: laeufe[k] || null, heute: k === heute })) };
}
function zielRing(n, ziel) {
  const r = 26, u = 2 * Math.PI * r, anteil = Math.min(1, n / ziel), svg = svgEl("svg", { viewBox: "0 0 64 64", class: "ziel-ring" + (n >= ziel ? " geschafft" : ""), "aria-hidden": "true" });
  svg.append(svgEl("circle", { cx: 32, cy: 32, r, class: "ring-spur" }), svgEl("circle", { cx: 32, cy: 32, r, class: "ring-wert", "stroke-dasharray": (u * anteil).toFixed(1) + " " + u.toFixed(1), transform: "rotate(-90 32 32)" }));
  return svg;
}
function wochenKarte() {
  if (karteAus("woche")) return null; // ab 3.67 ausblendbar
  const { n, tage } = wocheStand(), ziel = wochenziel();
  const text = n >= ziel ? (n > ziel ? "Ziel übertroffen. Stark!" : "Wochenziel geschafft. Stark!") : null; // ab 3.218: „noch 2 bis zum Ziel“ sagt schon der Ring
  const bild = wochenBild(n, ziel, tage);
  // ab 3.276 (Umbau Schritt 5): ohne Kasten, Antippen öffnet das Wochenziel
  return h("section", { class: "woche-karte" + (bild ? " woche-bild" : ""), "data-k": "woche" },
    h("button", { type: "button", class: "woche-knopf", "data-k": "wochenziel", "aria-label": zwei("Diese Woche " + n + " von " + ziel + " Trainings, Wochenziel ändern", n + " of " + ziel + " workouts this week, change weekly goal"), onclick: () => { S.dialog = { art: "wochenziel" }; render(); } },
      bild || h("span", { class: "ring-box" }, zielRing(n, ziel), h("span", { class: "ring-zahl zahl" }, h("b", null, String(n)), "/" + ziel)),
      h("span", { class: "woche-rest" },
        text ? h("span", { class: "klein fett", "data-k": "woche-text" }, text) : h("span", { class: "fett" }, "Diese Woche"),
        h("span", { class: "tage-reihe" }, tage.map((t, i) => h("span", { class: "tag-punkt" + (t.an ? " an" : "") + (t.lauf ? " lauf" : "") + (t.heute ? " heute" : ""), title: tagKurz()[i] + (t.lauf ? zwei(", Lauf", ", run") : "") }, h("i", null, t.an ? ic("haken") : null), tagKurz()[i]))))));
}
function wochenzielTeil(zu) {
  const { tage } = wocheStand(), ziel = wochenziel(), serie = serieWochen();
  const gelaufen = tage.flatMap((t) => t.lauf || []), km = Math.round(gelaufen.reduce((a, e) => a + laufKm(e.lauf), 0) * 10) / 10;
  return [h("h2", null, "Wochenziel"), h("p", { class: "klein leise" }, "Trainings pro Woche"),
    h("div", { class: "segment", role: "group", "aria-label": "Wochenziel" }, [1, 2, 3, 4, 5, 6, 7].map((z) => h("button", { type: "button", "data-k": "ziel-" + z, "aria-pressed": ziel === z ? "true" : "false", onclick: () => { const E = S.db.einst; E.wochenziel = z; E.t = jetzt(); sichern(); render(); } }, String(z)))),
    serie > 1 ? h("p", { class: "klein serie-text" }, serie + " Wochen in Folge trainiert") : null,
    gelaufen.length ? h("p", { class: "klein leise lauf-legende", "data-k": "woche-lauf" }, zwei((gelaufen.length === 1 ? "1 Lauf" : gelaufen.length + " Läufe") + (km ? ", " + kgText(km) + " km" : ""), (gelaufen.length === 1 ? "1 run" : gelaufen.length + " runs") + (km ? ", " + kgText(km) + " km" : ""))) : null,
    knopf("Fertig", zu, "wochenziel-zu", "haupt breit")];
}

// Jahresrückblick (ab 3.35, Vorbild: Spotify Wrapped und Strava „Year in Sport“): eigene Seite „rueckblick“ aus dem Fortschritt. Alles aus den
// Trainings des Jahres gerechnet: Trainings, Stunden, bewegte Tonnen, Sätze, Wiederholungen, Rekorde, Lieblingsübung, größter Kraftzuwachs,
// stärkster Monat, Lieblingstag, Tageszeit, längste Serie in Wochen. Januar und Februar zeigen das Vorjahr.
function rueckblickJahr() { const d = new Date(); return d.getMonth() < 2 ? d.getFullYear() - 1 : d.getFullYear(); }
function rueckblickDaten(jahr) {
  const von = new Date(jahr, 0, 1).getTime(), bis = new Date(jahr + 1, 0, 1).getTime();
  const trs = trainingsNeu().filter((tr) => tr.start >= von && tr.start < bis && !tr.mobility).reverse();
  if (!trs.length) return null;
  let min = 0, saetze = 0, wdh = 0, tonnen = 0, rek = 0, zusammen = 0; const proUe = {}, monate = Array(12).fill(0), tage = Array(7).fill(0), zeit = [0, 0, 0], ueVerlauf = {};
  for (const tr of trs) {
    if (tr.ende > tr.start) min += Math.min(240, (tr.ende - tr.start) / 60000);
    const d = new Date(tr.start); monate[d.getMonth()]++; tage[(d.getDay() + 6) % 7]++; zeit[d.getHours() < 11 ? 0 : d.getHours() < 17 ? 1 : 2]++;
    if (tr.mit && tr.mit.length) zusammen++;
    for (const x of tr.uebungen) { let best = 0; for (const s of x.saetze) if (zaehlt(s)) { saetze++; wdh += s.wdh; if (!istHilfe(x.u)) { tonnen += satzVolumen(tr, x.u, s); best = Math.max(best, e1rm(s.kg, s.wdh)); } proUe[x.u] = (proUe[x.u] || 0) + 1; if (istRekord(x.u, s)) rek++; }
      if (best > 0) (ueVerlauf[x.u] = ueVerlauf[x.u] || []).push(best); }
  }
  const liebling = Object.entries(proUe).sort((a, b) => b[1] - a[1])[0];
  let zuwachs = null; for (const [u, v] of Object.entries(ueVerlauf)) { if (v.length < 3) continue; const a = v[0], b = Math.max(...v.slice(-3)), d = b - a; if (d > 0 && (!zuwachs || d / a > zuwachs.p)) zuwachs = { u, kg: d, p: d / a, von: a, bis: b }; }
  const wochen = [...new Set(trs.map((tr) => tagSchluessel(montag(tr.start))))].sort(); let serie = 0, lauf = 0, vorher = null;
  for (const w of wochen) { const t = new Date(w + "T12:00:00").getTime(); lauf = vorher != null && Math.round((t - vorher) / (7 * 864e5)) === 1 ? lauf + 1 : 1; serie = Math.max(serie, lauf); vorher = t; }
  const maxI = (a) => a.indexOf(Math.max(...a));
  return { jahr, n: trs.length, stunden: Math.round(min / 60), saetze, wdh, tonnen: tonnen / 1000, rek, zusammen, liebling: liebling && { u: liebling[0], n: liebling[1] }, zuwachs, monate, monat: maxI(monate), tag: maxI(tage), zeit: maxI(zeit), serie, erstes: trs[0].start };
}
function tonnenVergleich(t) { // anschaulich: Afrikanischer Elefant etwa 6 t, Auto etwa 1,5 t, Blauwal etwa 150 t
  if (t >= 300) return "so viel wie " + Math.round(t / 150) + " Blauwale";
  if (t >= 12) return "so viel wie " + Math.round(t / 6) + " Elefanten";
  if (t >= 3) return "so viel wie " + Math.round(t / 1.5) + " Autos";
  return "ein guter Anfang";
}
function rueckblickKarte() {
  if (karteAus("rueckblick")) return null; // ab 3.67 ausblendbar
  const j = rueckblickJahr(), r = rueckblickDaten(j); if (!r || r.n < 3) return null;
  return h("button", { type: "button", class: "gr-zeile", "data-k": "rueckblick-auf", onclick: () => zeige("rueckblick", { jahr: j }) },
    h("span", { class: "dehn" }, "Jahresrückblick " + j), h("span", { class: "gr-wert" }, r.n + " Trainings"), ic("rechts"));
}
function viewRueckblick() {
  const j = S.para.jahr || rueckblickJahr(), r = rueckblickDaten(j);
  const kopf = h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("fortschritt") }, ic("links"), "Fortschritt"), h("h1", null, "Dein Jahr " + j));
  if (!r) return [kopf, leer("In " + j + " gibt es noch keine Trainings.")];
  const MON = Array.from({ length: 12 }, (_, i) => new Date(2001, i, 1).toLocaleDateString(gebiet(), { month: "long" })), TAG = Array.from({ length: 7 }, (_, i) => new Date(2001, 0, 1 + i).toLocaleDateString(gebiet(), { weekday: "long" })); // 1.1.2001 war ein Montag
  const kachel = (k, zahl, titel, text, farbe) => h("div", { class: "rb-kachel rb-f" + farbe, "data-k": "rb-" + k }, h("span", { class: "rb-titel" }, titel), h("strong", { class: "zahl" + (String(zahl).length > 9 ? " lang" : "") }, zahl), text ? h("span", { class: "rb-text" }, text) : null);
  const tonnen = Math.round(r.tonnen * 10) / 10, maxM = Math.max(...r.monate, 1);
  return [kopf,
    h("section", { class: "rb-held", "data-k": "rb-held" }, h("span", { class: "rb-klein" }, "Seit " + datumText(r.erstes) + " im Kraftbuch"),
      h("strong", { class: "rb-riesig zahl" }, String(r.n)), h("span", { class: "rb-unter" }, r.n === 1 ? "Training" : "Trainings"),
      h("p", null, "Das sind etwa " + r.stunden + " Stunden Training, " + r.saetze + " Arbeitssätze und " + r.wdh.toLocaleString(gebiet()) + " Wiederholungen.")),
    h("div", { class: "rb-raster" },
      kachel("tonnen", kgText(tonnen) + " t", "Bewegtes Gewicht", tonnenVergleich(r.tonnen), 1),
      kachel("rekorde", String(r.rek), "Rekorde", r.rek ? "neue Bestwerte in deinen Sätzen" : "kommen mit der Zeit", 2),
      r.liebling ? kachel("liebling", uebung(r.liebling.u).name, "Lieblingsübung", r.liebling.n + " Arbeitssätze", 3) : null,
      r.zuwachs ? kachel("zuwachs", "+" + kgText(Math.round(r.zuwachs.kg * 2) / 2) + " kg", "Größter Kraftzuwachs", uebung(r.zuwachs.u).name + ", geschätztes Maximum von " + kgText(Math.round(r.zuwachs.von * 2) / 2) + " auf " + kgText(Math.round(r.zuwachs.bis * 2) / 2) + " kg", 4) : null,
      kachel("serie", String(r.serie), r.serie === 1 ? "Woche am Stück" : "Wochen am Stück", "deine längste Serie", 5),
      kachel("typ", ["Frühaufsteher", "Mittagstrainer", "Abendmensch"][r.zeit], "Dein Trainingstyp", "am liebsten " + TAG[r.tag] + "s", 6),
      r.zusammen ? kachel("zusammen", String(r.zusammen), "Zusammen trainiert", "Trainings mit Freund:innen", 2) : null),
    jahresRaster(j),
    h("section", { class: "karte stapel" }, h("h2", null, "Trainings pro Monat"), h("p", { class: "klein leise" }, "Stärkster Monat: " + MON[r.monat] + " mit " + r.monate[r.monat] + " Trainings."),
      h("div", { class: "rb-monate", role: "img", "aria-label": "Trainings pro Monat" }, r.monate.map((n, i) => h("div", { class: "rb-monat" + (i === r.monat ? " top" : "") }, h("span", { class: "rb-wert zahl" }, n ? String(n) : ""), h("i", { style: "height:" + Math.round((n / maxM) * 100) + "%" }), h("span", { class: "rb-m" }, MON[i].slice(0, 1)))))),
    h("p", { class: "klein leise mitte" }, "Gerechnet nur aus deinen Trainings im Kraftbuch, ohne Mobility. Gewicht mal Wiederholungen ohne Aufwärmsätze.")];
}

// Training als Bild teilen (ab 3.36, Vorbild: Hevy und Strava teilen ein fertiges Bild für Instagram-Storys). Hochformat 1080 × 1350,
// gezeichnet im Browser (canvas), nichts geht an einen Server. Teilen über das Teilen-Menü des Handys, am PC wird das Bild gespeichert.
function trainingBild(tr) {
  const B = 1080, H = 1350, c = document.createElement("canvas"); c.width = B; c.height = H; const g = c.getContext("2d");
  const blau = getComputedStyle(document.documentElement).getPropertyValue("--blau").trim() || "#2F6BEA", schrift = (gr, st) => st + " " + gr + "px Inter, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const hg = g.createLinearGradient(0, 0, B, H); hg.addColorStop(0, "#0f1430"); hg.addColorStop(1, "#1d1240"); g.fillStyle = hg; g.fillRect(0, 0, B, H);
  const licht = (x, y, r, f) => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, f); l.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = l; g.fillRect(0, 0, B, H); };
  licht(120, 80, 700, blau + "88"); licht(B, H, 650, "rgba(234,88,12,.45)");
  const text = (t, x, y, gr, st, f, a) => { g.font = schrift(gr, st); g.fillStyle = f || "#fff"; g.textAlign = a || "left"; g.fillText(enText(t), x, y); };
  const kuerzen = (t, gr, st, max) => { g.font = schrift(gr, st); if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; };
  text("KRAFTBUCH", 80, 120, 30, "700", "rgba(255,255,255,.7)"); text(datumText(tr.start, true), B - 80, 120, 30, "500", "rgba(255,255,255,.7)", "right");
  text(kuerzen(tr.name || "Training", 84, "700", B - 160), 80, 240, 84, "700");
  const saetze = tr.uebungen.reduce((a, x) => a + x.saetze.filter(zaehlt).length, 0), rek = tr.uebungen.reduce((a, x) => a + x.saetze.filter((s) => istRekord(x.u, s)).length, 0);
  const werte = [[dauerText(tr.ende - tr.start), "Dauer"], [kgText(Math.round(volumen(tr))) + " kg", "bewegt"], [String(saetze), "Sätze"]];
  werte.forEach(([w, t], i) => { const x = 80 + i * 320; text(kuerzen(w, 56, "700", 300), x, 370, 56, "700"); text(t, x, 420, 30, "500", "rgba(255,255,255,.65)"); });
  g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(80, 470, B - 160, 2);
  let y = 545; const liste = tr.uebungen.filter((x) => x.saetze.some(zaehlt)), zeigen = liste.slice(0, rek ? 5 : 6);
  for (const x of zeigen) { const b = besterSatz(x), n = x.saetze.filter(zaehlt).length, istRek = x.saetze.some((s) => istRekord(x.u, s));
    text(kuerzen(uebung(x.u).name, 40, "600", 640), 80, y, 40, "600"); text(n === 1 ? "1 Satz" : n + " Sätze", 80, y + 40, 28, "500", "rgba(255,255,255,.55)");
    if (b) text((b.kg ? (istHilfe(x.u) ? "Hilfe " : "") + gewText(x.u, b.kg) + " × " : "") + b.wdh, B - 80, y + 18, 40, "600", istRek ? "#fbbf24" : "rgba(255,255,255,.85)", "right"); y += 102; }
  if (liste.length > zeigen.length) text(liste.length - zeigen.length === 1 ? zwei("und 1 weitere Übung", "and 1 more exercise") : zwei("und " + (liste.length - zeigen.length) + " weitere Übungen", "and " + (liste.length - zeigen.length) + " more exercises"), 80, y, 32, "500", "rgba(255,255,255,.6)");
  if (rek) { g.fillStyle = "rgba(251,191,36,.16)"; const bx = 80, by = H - 220; g.beginPath(); g.roundRect ? g.roundRect(bx, by, B - 160, 90, 45) : g.rect(bx, by, B - 160, 90); g.fill();
    text("★ " + rek + (rek === 1 ? " neuer Rekord" : " neue Rekorde"), B / 2, by + 60, 40, "700", "#fbbf24", "center"); }
  text("Mit dem Kraftbuch getrackt", B / 2, H - 60, 28, "500", "rgba(255,255,255,.5)", "center");
  return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.92));
}
async function trainingTeilen(tr) {
  try {
    const blob = await trainingBild(tr), datei = new File([blob], "kraftbuch-" + new Date(tr.start).toISOString().slice(0, 10) + ".jpg", { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [datei] })) { await navigator.share({ files: [datei], title: tr.name }); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(datei); a.download = datei.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    S.hinweis = "Bild gespeichert."; render();
  } catch (e) { if (e && e.name !== "AbortError") { S.hinweis = "Teilen hat nicht geklappt."; render(); } }
}

// Kraftniveau (ab 3.37, Vorbild: Strength Level und Symmetric Strength): geschätztes Maximum der vier Grundübungen geteilt durch das
// Körpergewicht, eingeordnet in fünf Stufen. Grobe Richtwerte, angelehnt an verbreitete Kraftstandards; Männer und Frauen getrennt (einst.niveau).
function niveauStufen(w) {
  return w ? { bankdruecken: [0.25, 0.5, 0.75, 1, 1.5], kniebeugen: [0.5, 0.75, 1.25, 1.5, 2], kreuzheben: [0.5, 1, 1.25, 1.75, 2.5], schulterdruecken: [0.2, 0.35, 0.5, 0.75, 1] }
    : { bankdruecken: [0.5, 0.75, 1, 1.5, 2], kniebeugen: [0.75, 1, 1.5, 2, 2.5], kreuzheben: [1, 1.25, 1.75, 2.5, 3], schulterdruecken: [0.35, 0.55, 0.75, 1, 1.25] };
}
function kraftNiveauTeil() {
  if (karteAus("kraftniveau")) return null; // ab 3.67 ausblendbar
  const E = S.db.einst, w = E.niveau === "w", stufen = niveauStufen(w), namen = ["Anfang", "Einsteiger", "Fortgeschritten", "Stark", "Elite"];
  const kg = gewichte(), koerper = kg.length ? kg[kg.length - 1].kg : 0;
  const zeilen = Object.keys(stufen).map((u) => ({ u, max: rekorde(u).e1rm })).filter((z) => z.max > 0);
  if (!zeilen.length) return null;
  const umschalten = h("div", { class: "segment klein-segment", role: "group", "aria-label": "Richtwerte für" }, [["m", "Männer"], ["w", "Frauen"]].map(([k, t]) =>
    h("button", { type: "button", "data-k": "niveau-" + k, "aria-pressed": (k === "w") === w ? "true" : "false", onclick: () => { E.niveau = k; E.t = jetzt(); sichern(); render(); } }, t)));
  return h("section", { class: "karte stapel", "data-k": "kraftniveau" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Kraftniveau"), umschalten),
    !koerper ? h("p", { class: "klein leise" }, "Trag unten dein Körpergewicht ein, dann siehst du hier, wo du bei Bankdrücken, Kniebeugen, Kreuzheben und Schulterdrücken stehst.")
      : [h("p", { class: "klein leise" }, "Geschätztes Maximum im Verhältnis zu deinem Körpergewicht (" + kgText(koerper) + " kg). Grobe Richtwerte, angelehnt an verbreitete Kraftstandards."),
        zeilen.map((z) => { const f = z.max / koerper, st = stufen[z.u], i = st.filter((s) => f >= s).length, naechste = st[Math.min(i, 4)];
          const pos = Math.min(100, i >= 5 ? 100 : ((i + (i === 0 ? f / st[0] : (f - st[i - 1]) / (st[i] - st[i - 1]))) / 5) * 100);
          return h("div", { class: "niveau-zeile", "data-k": "niveau-" + z.u },
            h("div", { class: "zeile" }, h("span", { class: "fett dehn" }, uebung(z.u).name), h("span", { class: "klein niveau-stufe s" + Math.max(1, i) }, i ? namen[i - 1] : "Am Anfang")),
            h("div", { class: "niveau-skala", "aria-hidden": "true" }, [0, 1, 2, 3, 4].map((k) => h("i", { class: k < i ? "an" : "" })), h("b", { style: "left:" + pos.toFixed(1) + "%" })),
            h("span", { class: "klein leise" }, kgText(Math.round(f * 100) / 100) + " × Körpergewicht" + (i < 5 ? " · " + namen[Math.min(i, 4)] + " ab " + kgText(Math.ceil((naechste * koerper) / 2.5) * 2.5) + " kg" : " · Spitzenklasse")));
        })]);
}

// Körpermaße (ab 3.38, stand in „Ideen für später“): Umfänge in cm unter Fortschritt, neben dem Körpergewicht. Gespeichert in S.db.koerper
// als eigener Eintrag je Tag („mass-JJJJ-MM-TT“ mit masse: {…}), also mit demselben Abgleich wie das Gewicht. gewichte() übersieht sie (kein kg).
function masseFelder() { return [["brust", "Brust"], ["taille", "Taille"], ["huefte", "Hüfte"], ["arm", "Oberarm"], ["bein", "Oberschenkel"], ["wade", "Wade"]]; }
function masseListe() { return lebend(S.db.koerper || {}).filter((e) => e.masse).sort((a, b) => a.datum - b.datum); }
function masseSpeichern(werte) {
  const falsch = masseFelder().find(([k]) => String(werte[k] || "").trim() && !(zahl(werte[k]) >= 10 && zahl(werte[k]) <= 250)); // ab 3.190: vorher still weggelassen
  if (falsch) { S.hinweis = falsch[1] + ": bitte 10 bis 250 cm eintragen."; return render(); }
  const masse = {}; for (const [k] of masseFelder()) { const z = zahl(werte[k]); if (z >= 10 && z <= 250) masse[k] = Math.round(z * 10) / 10; }
  if (!Object.keys(masse).length) { S.hinweis = "Trag mindestens ein Maß zwischen 10 und 250 cm ein."; return render(); }
  const d = new Date(); d.setHours(12, 0, 0, 0); const id = "mass-" + tagSchluessel(d), alt = S.db.koerper[id];
  S.db.koerper[id] = { id, t: jetzt(), datum: d.getTime(), masse: { ...((alt && !alt.weg && alt.masse) || {}), ...masse } };
  S.masseAuf = false; S.masseWerte = null; sichern(); S.hinweis = "Maße für heute gespeichert."; render(); gesundFragen();
}
// Einzelne Messungen ansehen und löschen (ab 3.190: ein Tippfehler von gestern verfälschte Kurve und Vergleich für immer)
function koerperWeg(id) { const e = S.db.koerper[id]; if (!e) return; wegMitRueck("koerper", id, { datum: e.datum }, "Eintrag gelöscht."); sichern(); render(); }
function koerperEintraege(art, liste, text) {
  if (!liste.length) return null; const auf = S.eintraegeAuf === art;
  return h("div", { class: "stapel eng" }, h("button", { type: "button", class: "text-knopf klein links", "data-k": art + "-eintraege", "aria-expanded": auf ? "true" : "false", onclick: () => { S.eintraegeAuf = auf ? null : art; render(); } }, auf ? "Einträge ausblenden" : "Einträge ansehen"),
    auf ? h("ul", { class: "verlauf-liste" }, liste.slice(-20).reverse().map((e) => h("li", { class: "zeile", "data-k": "eintrag-" + e.id }, h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, text(e)), h("span", { class: "klein leise" }, datumText(e.datum, true))),
      knopf("Löschen", () => koerperWeg(e.id), "eintrag-weg-" + e.id, "klein text-knopf rot")))) : null);
}
function masseTeil() {
  if (karteAus("masse")) return null; // ab 3.67 ausblendbar
  const liste = masseListe(), werte = (S.masseWerte = S.masseWerte || {}), letzt = {}, erst = {};
  for (const e of liste) for (const [k, v] of Object.entries(e.masse)) { if (!(k in erst)) erst[k] = { v, datum: e.datum }; letzt[k] = { v, datum: e.datum }; }
  const zeilen = masseFelder().filter(([k]) => letzt[k]);
  return h("section", { class: "karte stapel", "data-k": "masse" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Körpermaße"),
      S.masseAuf ? null : h("button", { type: "button", class: "text-knopf", "data-k": "masse-auf", onclick: () => { S.masseAuf = true; render(); } }, ic("plus"), "Messen")),
    !zeilen.length && !S.masseAuf ? h("p", { class: "klein leise" }, "Miss alle paar Wochen deine Umfänge. Gerade beim Muskelaufbau zeigt das Maßband oft mehr als die Waage.") : null,
    zeilen.length ? h("div", { class: "masse-raster" }, zeilen.map(([k, t]) => { const d = Math.round((letzt[k].v - erst[k].v) * 10) / 10;
      return h("div", { class: "masse-wert", "data-k": "mass-" + k }, h("span", { class: "klein leise" }, t), h("strong", { class: "zahl" }, kgText(letzt[k].v), h("small", null, " cm")),
        h("span", { class: "klein " + (d > 0 ? "plus" : d < 0 ? "minus" : "leise") }, erst[k].datum === letzt[k].datum ? "erste Messung" : (d > 0 ? "+" : d < 0 ? "−" : "±") + kgText(Math.abs(d)) + " cm")); })) : null,
    liste.length > 1 ? h("p", { class: "klein leise" }, "Veränderung seit der ersten Messung am " + datumText(liste[0].datum) + ", zuletzt gemessen am " + datumText(liste[liste.length - 1].datum) + ".") : null,
    S.masseAuf ? h("div", { class: "stapel", "data-k": "masse-form" },
      h("div", { class: "masse-raster" }, masseFelder().map(([k, t]) => h("label", { class: "masse-feld" }, h("span", { class: "klein leise" }, t),
        h("input", { class: "zahl-eingabe", inputmode: "decimal", "data-k": "masse-" + k, value: werte[k] || "", placeholder: letzt[k] ? kgText(letzt[k].v) : "cm", "aria-label": t + " in cm", oninput: (e) => { werte[k] = e.target.value; } })))),
      h("p", { class: "klein leise" }, "Am besten morgens, entspannt und immer an derselben Stelle messen. Taille auf Höhe des Bauchnabels, Oberarm und Oberschenkel an der dicksten Stelle."),
      h("div", { class: "zeile" }, knopf("Speichern", () => masseSpeichern(werte), "masse-speichern", "haupt dehn"), knopf("Abbrechen", () => { S.masseAuf = false; S.masseWerte = null; render(); }, "masse-zu", "zweit"))) : null,
    koerperEintraege("masse", liste, (e) => masseFelder().filter(([k]) => e.masse[k]).map(([k, t]) => t + " " + kgText(e.masse[k])).join(" · ")));
}

// Erholung je Muskel (ab 3.39, Vorbild: Fitbod zeigt „Muscle Recovery“). Faustregel: Ein Muskel braucht nach harten Sätzen etwa 48 bis 72
// Stunden, nach sehr vielen Sätzen länger. Hier: 36 h plus 6 h je Satz der letzten Einheit, mindestens 48 h, höchstens 96 h. Hilfsmuskeln zählen halb.
// Nur ein Hinweis auf der Startseite: welche Muskeln sich noch erholen und wie lange etwa. Ohne Training in den letzten 4 Tagen keine Karte.
function erholung() {
  const jetztT = jetzt(), ab = jetztT - 4 * 864e5, letzt = {};
  for (const tr of trainingsNeu()) { if (tr.start < ab) break; if (tr.mobility) continue; const last = {};
    for (const x of tr.uebungen) { const z = x.saetze.filter(zaehlt).length; if (!z) continue; const m = muskelnVon(x.u);
      for (const k of m.haupt) last[k] = (last[k] || 0) + z; for (const k of m.hilf) last[k] = (last[k] || 0) + z / 2; }
    for (const [k, z] of Object.entries(last)) if (!letzt[k] && z >= 2) letzt[k] = { z, t: tr.ende || tr.start }; }
  return Object.entries(letzt).map(([k, v]) => { const dauer = Math.min(96, Math.max(48, 36 + 6 * v.z)), weg = (jetztT - v.t) / 36e5;
    return { k, prozent: Math.min(100, Math.round((weg / dauer) * 100)), rest: Math.max(0, Math.round(dauer - weg)) }; }).filter((e) => e.prozent < 100).sort((a, b) => a.prozent - b.prozent);
}
function erholungKarte() {
  if (karteAus("erholung")) return null; // ab 3.67 ausblendbar
  const liste = erholung(); if (!liste.length) return null;
  const rest = (h) => h >= 30 ? kgText(Math.round(h / 12) / 2) + " Tage" : h + " h"; // ab 3.187 ohne „noch“ (steht in der Überschrift), so passen zwei nebeneinander
  return h("section", { class: "karte stapel eng erholung-karte", "data-k": "erholung" },
    h("strong", null, "Erholt sich noch"),
    h("div", { class: "erholung-liste" }, liste.map((e) => h("span", { class: "erholung-chip", "data-k": "erholt-" + e.k, title: e.prozent + " % erholt" },
      h("span", { class: "erholung-ring", style: "--p:" + e.prozent }), h("span", { class: "fett" }, MUSKEL_NAME[e.k]), h("span", { class: "leise" }, rest(e.rest))))));
}

// Export als Tabelle (ab 3.40, wie in Strong und Hevy): alle Sätze als CSV für Excel, Numbers oder Google Tabellen. Semikolon und
// Komma als Dezimalzeichen, damit deutsches Excel die Zahlen erkennt; BOM für Umlaute.
function tabelleSpeichern() {
  const feld = (v) => { const t = v == null ? "" : String(v); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }, zahlD = (v) => (v == null || v === "" ? "" : String(v).replace(".", ","));
  const zeilen = [["Datum", "Uhrzeit", "Training", "Dauer (min)", "Übung", "Satz", "Art", "Gewicht (kg)", "Wiederholungen", "Reserve", "Rekord", "Geschätztes Maximum (kg)", "Supersatz"]];
  for (const tr of trainingsNeu().slice().reverse()) { const d = new Date(tr.start), dauer = tr.ende > tr.start ? Math.round((tr.ende - tr.start) / 60000) : "";
    const gruppen = [...new Set(tr.uebungen.map((x) => x.ss).filter((id) => id && tr.uebungen.filter((y) => y.ss === id).length > 1))]; // ab 3.232: je Training 1, 2, …
    for (const x of tr.uebungen) x.saetze.forEach((s, i) => { if (!s.ok) return;
      zeilen.push([tagSchluessel(d), String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"), tr.name || "", dauer, uebung(x.u).name, i + 1, ART_NAME[s.art || "n"],
        zahlD(s.kg), s.wdh, s.rir != null ? s.rir : "", istRekord(x.u, s) ? "ja" : "", zaehlt(s) && !istHilfe(x.u) ? zahlD(Math.round(e1rm(s.kg, s.wdh) * 10) / 10) : "", gruppen.indexOf(x.ss) + 1 || ""]); }); }
  const text = "﻿" + zeilen.map((z) => z.map(feld).join(";")).join("\r\n"), blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const a = h("a", { href: URL.createObjectURL(blob), download: "Kraftbuch-Trainings " + new Date().toISOString().slice(0, 10) + ".csv" });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}


// Nächster Satz in der Pausenleiste (ab 3.43, wie Hevy): Während der Pause steht über der Zeit, was als Nächstes kommt, mit dem Vorschlag
// für Gewicht und Wiederholungen. Reihenfolge: erst die Übung, in der zuletzt abgehakt wurde, sonst der erste offene Satz.
function naechsterSatz() {
  const A = S.aktiv; if (!A) return null; const offen = (x) => x.saetze.findIndex((s) => !s.ok);
  // ab 3.130: nach dem zuletzt abgehakten Satz weiter (vorher sprang die Leiste zurück zur ersten offenen Übung oder zum ausgelassenen Aufwärmsatz)
  const [fx, fs] = A.letzter || [], f = A.uebungen[fx];
  // ab 3.217: im Supersatz dieselbe Reihenfolge wie beim Rücken zum nächsten Satz (vorher stand nach der Runde oft der falsche Partner da)
  const dn = f && f.saetze[fs] && f.saetze[fs].ok ? satzDanach(fx, fs) : null;
  let xi = dn ? dn.xi : A.uebungen.findIndex((x) => x.saetze.some((s) => s.ok) && offen(x) >= 0);
  if (xi < 0) xi = A.uebungen.findIndex((x) => offen(x) >= 0); if (xi < 0) return null;
  const x = A.uebungen[xi], si = dn ? dn.si : offen(x), v = vorschlag(x, si) || {}, e = standardBereich(x.u).einheit;
  const wert = e === "wdh" ? (v.kg ? (istHilfe(x.u) ? "Hilfe " : "") + gewText(x.u, v.kg) + " × " : "") + (v.wdh || "") : (v.wdh || "") + (e === "s" ? " s" : " min");
  return { name: uebung(x.u).name, wert: String(wert).trim(), xi, si };
}

// Notiz zum ganzen Training (ab 3.44, wie in Strong und Hevy): gleiche Haftnotiz wie je Übung, im laufenden Training unter „Mit wem trainiert?“,
// danach in der Trainingsansicht. Gespeichert als tr.notiz (höchstens 500 Zeichen), geht mit dem Training auf andere Geräte.
function trainingsZettel(k, wert, setzen, zu, wozu = "Notiz zum Training", beispiel = "Notiz zum Training …", max = 500) {
  return h("div", { class: "notiz-zettel", "data-k": k + "-zettel" },
    zu ? h("button", { type: "button", class: "notiz-zu", "data-k": k + "-zu", "aria-label": "Notiz schließen", onclick: zu }, ic("x")) : null,
    h("textarea", { class: "notiz-feld", rows: "3", maxlength: String(max), "data-k": k, "aria-label": wozu, placeholder: beispiel, value: wert || "", oninput: (e) => setzen(e.target.value) }));
}
// ab 3.182 (Wunsch bei Strong und Hevy): feste Notiz je Vorlage (v.notiz, höchstens 300 Zeichen), steht in jedem Training mit ihr oben.
const vorlageNotiz = (id) => { const v = id && S.db.vorlagen[id]; return v && !v.weg ? (v.notiz || "").trim() : ""; };
function notizZurVorlage(A) {
  const text = vorlageNotiz(A.vorlage);
  if (!text) return null;
  return h("div", { class: "notiz-streifen notiz-fest", "data-k": "notiz-vorlage" }, ic("notiz"), h("p", null, h("strong", null, "Jedes Mal: "), h("span", { translate: "no" }, text)));
}
function vorlageNotizTeil(v, aend) {
  if (!(v.notiz || "").trim() && S.vNotizAuf !== v.id)
    return h("button", { type: "button", class: "text-knopf links notiz-knopf-fertig", "data-k": "v-notiz-knopf", onclick: () => { S.vNotizAuf = v.id; render(); setTimeout(() => { const f = document.querySelector('[data-k="v-notiz"]'); if (f) f.focus(); }); } }, ic("notiz"), "Notiz für jedes Training");
  return h("div", { class: "stapel eng" }, trainingsZettel("v-notiz", v.notiz, (w) => { v.notiz = w.slice(0, 300); aend(); }, null, "Notiz für jedes Training", "z. B. erst Schultern aufwärmen", 300),
    h("p", { class: "klein leise" }, "Steht in jedem Training mit dieser Vorlage oben."));
}
// ab 3.180 (Wunsch bei Strong und Hevy): die Notiz vom letzten Training derselben Vorlage steht beim nächsten Mal oben, bis man sie wegtippt.
// Nur vom letzten Mal: hatte das keine Notiz, kommt keine ältere zurück.
function notizVomLetzten(A) {
  if (!A.vorlage || A.altNotizZu) return null;
  const tr = trainingsNeu().find((x) => x.vorlage === A.vorlage && x.id !== A.id), text = tr && (tr.notiz || "").trim();
  if (!text || text === vorlageNotiz(A.vorlage)) return null;
  return h("div", { class: "notiz-streifen notiz-alt", "data-k": "notiz-alt" }, ic("notiz"),
    h("p", null, h("strong", null, "Notiz vom " + datumText(tr.start) + ": "), h("span", { translate: "no" }, text)),
    h("button", { type: "button", class: "notiz-zu", "data-k": "notiz-alt-zu", "aria-label": "Notiz schließen", onclick: () => { A.altNotizZu = true; ls.set("kb-aktiv", A); render(); } }, ic("x")));
}
function trainingsNotizFertig(tr) {
  if (!(tr.notiz || "").trim() && S.trFertigAuf !== tr.id) /* ab 3.85 (Fabian: Notiz hinter einem Knopf): leer nur als Knopf */
    return h("button", { type: "button", class: "text-knopf links notiz-knopf-fertig", "data-k": "tr-notiz-fertig-knopf", onclick: () => { S.trFertigAuf = tr.id; render(); setTimeout(() => { const f = document.querySelector('[data-k="tr-notiz-fertig"]'); if (f) f.focus(); }); } }, ic("notiz"), "Notiz hinzufügen");
  return h("section", { class: "stapel eng" }, h("h2", null, "Notiz"), trainingsZettel("tr-notiz-fertig", tr.notiz, (v) => { tr.notiz = v.slice(0, 500); tr.t = jetzt(); sichern("t-" + monatVon(tr.start)); }));
}

// Jahres-Raster (ab 3.45, wie die Beitragsgrafik bei GitHub): jede Woche eine Spalte, Montag oben, Farbe nach Arbeitssätzen des Tages.
function jahresRaster(jahr) {
  const proTag = {}; for (const tr of trainingsNeu()) { const d = new Date(tr.start); if (d.getFullYear() !== jahr || tr.mobility) continue; const k = tagSchluessel(d);
    proTag[k] = (proTag[k] || 0) + tr.uebungen.reduce((a, x) => a + x.saetze.filter(zaehlt).length, 0) + 0.01; }
  const z = 11, start = new Date(jahr, 0, 1, 12), versatz = (start.getDay() + 6) % 7, tage = Math.round((new Date(jahr + 1, 0, 1, 12) - start) / 864e5), spalten = Math.ceil((tage + versatz) / 7);
  const svg = svgEl("svg", { viewBox: "0 0 " + (spalten * z + 2) + " " + (7 * z + 14), class: "jahres-raster", role: "img", "aria-label": "Trainingstage " + jahr });
  for (let i = 0; i < tage; i++) { const d = new Date(start); d.setDate(d.getDate() + i); const p = i + versatz, n = proTag[tagSchluessel(d)] || 0, stufe = !n ? 0 : n < 10 ? 1 : n < 18 ? 2 : 3;
    svg.append(svgEl("rect", { x: Math.floor(p / 7) * z + 1, y: (p % 7) * z + 1, width: z - 2, height: z - 2, rx: 2, class: "jr s" + stufe }));
    if (d.getDate() === 1) svg.append(svgEl("text", { x: Math.floor(p / 7) * z + 1, y: 7 * z + 11, class: "jr-monat" }, ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][d.getMonth()])); }
  return h("section", { class: "karte stapel", "data-k": "rb-raster" }, h("h2", null, "Dein Jahr in Tagen"), svg,
    h("div", { class: "zeile klein leise jr-legende" }, "weniger", [0, 1, 2, 3].map((s) => h("i", { class: "jr-punkt s" + s })), "mehr Sätze"));
}

// Ziel je Übung mit Prognose (ab 3.46; Strong und Hevy kennen keine Prognose): Zielgewicht für das geschätzte Maximum (einst.ziele[uid]).
// Die Prognose legt eine Gerade durch das Maximum der letzten 90 Tage (kleinste Quadrate) und rechnet, wann sie das Ziel erreicht.
function zielPrognose(uid, ziel) {
  if ((stagnation(uid) || {}).alle) return { text: "Gerade stagniert dein Maximum (siehe oben). Mit neuem Fortschritt erscheint hier wieder eine Prognose." };
  const v = verlaufUebung(uid).filter((d) => d.t >= jetzt() - 90 * 864e5); if (v.length < 3) return { text: "Für eine Prognose braucht es 3 Trainings mit dieser Übung in den letzten 90 Tagen." };
  const n = v.length, mx = v.reduce((a, d) => a + d.t, 0) / n, my = v.reduce((a, d) => a + d.e1rm, 0) / n;
  const steig = v.reduce((a, d) => a + (d.t - mx) * (d.e1rm - my), 0) / (v.reduce((a, d) => a + (d.t - mx) ** 2, 0) || 1), jetztWert = my + steig * (jetzt() - mx);
  const proMonat = steig * 30 * 864e5; if (!(proMonat > 0.05)) return { text: "Gerade geht es nicht nach oben. Mit Fortschritt erscheint hier, wann du das Ziel etwa erreichst.", proMonat };
  const wann = jetzt() + (ziel - jetztWert) / steig; if (wann <= jetzt()) return { text: "Fast geschafft: Nach deinem Trend bist du schon da.", proMonat };
  const d = new Date(wann), monate = (wann - jetzt()) / (30 * 864e5);
  return { text: monate > 24 ? "Nach deinem Trend dauert das noch über zwei Jahre. Kleinere Zwischenziele motivieren oft mehr." : "Nach deinem Trend (+" + kgText(Math.round(gewZahl(uid, proMonat) * 10) / 10) + " " + gewEinheit(uid) + " im Monat) etwa im " + ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"][d.getMonth()] + " " + d.getFullYear() + ".", proMonat, wann };
}
function zielTeil(u, r) {
  if (standardBereich(u.id).einheit !== "wdh" || u.geraet === "kg" || istHilfe(u.id)) return null;
  const E = S.db.einst, ziele = E.ziele || {}, ziel = ziele[u.id], aktuell = r.e1rm || 0;
  const lb = istLb(u.id), setzen = (wert) => { const n = zahl(wert), z = lb && n > 0 ? lbZuKg(n) : n; E.ziele = { ...(E.ziele || {}) }; if (z > 0 && z < 1000) E.ziele[u.id] = z; else delete E.ziele[u.id]; E.t = jetzt(); sichern(); S.zielBearbeiten = false; render(); };
  if (!ziel || S.zielBearbeiten) { const feld = h("input", { class: "zahl-eingabe", inputmode: "decimal", "data-k": "ziel-kg", placeholder: aktuell ? kgText(Math.ceil((gewZahl(u.id, aktuell) * 1.1) / (lb ? 5 : 2.5)) * (lb ? 5 : 2.5)) : gewEinheit(u.id), "aria-label": "Ziel für das Maximum in " + gewEinheit(u.id), value: ziel ? kgText(gewZahl(u.id, ziel)).replace(/\./g, "") : null });
    const form = () => h("section", { class: "karte stapel", "data-k": "ziel" }, h("h2", null, "Ziel"), h("p", { class: "klein leise" }, "Welches Maximum (eine Wiederholung) willst du schaffen? Das Kraftbuch zeigt dir den Weg und wann du es nach deinem Trend etwa erreichst."),
      h("div", { class: "zeile" }, feld, h("span", { class: "leise" }, gewEinheit(u.id)), knopf("Ziel setzen", () => setzen(feld.value), "ziel-setzen", "klein haupt"), ziel ? knopf("Entfernen", () => setzen(0), "ziel-weg", "klein zweit") : null));
    return ziel || S.zielBearbeiten ? form() : klappTeil("ziel", "Ziel setzen", "Welches Maximum willst du schaffen?", form); }
  const v = verlaufUebung(u.id), start = v.length ? v[0].e1rm : 0, anteil = Math.max(0, Math.min(1, ziel > start ? (aktuell - start) / (ziel - start) : aktuell >= ziel ? 1 : 0)), p = zielPrognose(u.id, ziel), da = aktuell >= ziel;
  return h("section", { class: "karte stapel", "data-k": "ziel" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Ziel: " + gewText(u.id, ziel, true)), h("button", { type: "button", class: "text-knopf klein", "data-k": "ziel-aendern", onclick: () => { S.zielBearbeiten = true; render(); } }, "Ändern")),
    h("div", { class: "ziel-balken" + (da ? " da" : "") }, h("i", { style: "width:" + Math.round(anteil * 100) + "%" })),
    h("div", { class: "zeile klein" }, h("span", { class: "leise dehn" }, "Start " + gewText(u.id, start, true)), h("strong", null, "jetzt " + gewText(u.id, aktuell, true))),
    h("p", { class: "klein", "data-k": "ziel-prognose" }, da ? "Geschafft! Zeit für ein neues Ziel." : p.text));
}
function zieleUebersicht() { // ab 3.47: alle Ziele im Fortschritt, Antippen öffnet die Übung
  const ziele = Object.entries(S.db.einst.ziele || {}).filter(([u, z]) => z > 0 && !istHilfe(u) && !istUmgezogen(u)); if (!ziele.length) return null;
  return h("section", { class: "karte stapel", "data-k": "ziele" }, h("h2", null, "Deine Ziele"),
    ziele.map(([u, z]) => { const r = rekorde(u), v = verlaufUebung(u), start = v.length ? v[0].e1rm : 0, a = Math.max(0, Math.min(1, z > start ? (r.e1rm - start) / (z - start) : r.e1rm >= z ? 1 : 0));
      return h("button", { type: "button", class: "ziel-zeile", "data-k": "ziel-" + u, onclick: () => zeige("uebung", { id: u }) },
        h("div", { class: "zeile" }, h("span", { class: "fett dehn" }, uebung(u).name), h("span", { class: "klein leise zahl" }, kgText(Math.round(gewZahl(u, r.e1rm) * 2) / 2) + " / " + gewText(u, z, true))),
        h("div", { class: "ziel-balken klein-balken" + (r.e1rm >= z ? " da" : "") }, h("i", { style: "width:" + Math.round(a * 100) + "%" }))); }));
}

// Woche im Vergleich (ab 3.48, wie der Wochenbericht bei Strava): diese Woche bis jetzt gegen die letzte Woche bis zum gleichen Zeitpunkt.
function wochenZahlen(von, bis) {
  const z = { n: 0, saetze: 0, vol: 0, rek: 0 };
  for (const tr of trainingsNeu()) { if (tr.start < von || tr.start >= bis) continue; z.n++; if (tr.mobility) continue; /* ab 3.196: Trainings zählen wie oben in den Kennzahlen */
    for (const x of tr.uebungen) for (const s of x.saetze) if (zaehlt(s)) { z.saetze++; if (!istHilfe(x.u)) z.vol += satzVolumen(tr, x.u, s); if (istRekord(x.u, s)) z.rek++; } }
  return z;
}
function wochenVergleich() {
  if (karteAus("wochenvergleich")) return null; // ab 3.67 ausblendbar
  const ab = new Date(montag(jetzt())); ab.setHours(0, 0, 0, 0); const jetztT = jetzt(), woche = (t) => { const d = new Date(t); d.setDate(d.getDate() - 7); return d.getTime(); }, /* ab 3.196: Kalendertage, auch über die Zeitumstellung */ a = wochenZahlen(ab.getTime(), jetztT + 1), b = wochenZahlen(woche(ab), woche(jetztT) + 1);
  if (!a.n && !b.n) return null;
  const tag = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][new Date().getDay()];
  const zeile = (k, t, x, y, fmt) => { const d = x - y; return h("div", { class: "vergleich-zeile", "data-k": "wv-" + k }, h("span", { class: "leise dehn" }, t), h("strong", { class: "zahl" }, fmt(x)),
    h("span", { class: "klein vergleich-diff " + (d > 0 ? "plus" : d < 0 ? "minus" : "leise") }, d ? (d > 0 ? "▲ " : "▼ ") + fmt(Math.abs(d)) : "±0")); };
  const t = (v) => kgText(Math.round(v / 100) / 10) + " t";
  return h("section", { class: "karte stapel", "data-k": "wochenvergleich" }, h("h2", null, "Woche im Vergleich"), h("p", { class: "klein leise" }, "Diese Woche bis jetzt gegen die letzte Woche bis " + tag + " zur gleichen Uhrzeit."),
    zeile("n", "Trainings", a.n, b.n, String), zeile("saetze", "Arbeitssätze", a.saetze, b.saetze, String), zeile("vol", "Bewegtes Gewicht", a.vol, b.vol, t), zeile("rek", "Rekorde", a.rek, b.rek, String));
}

// Wochen-Rangliste unter Freunden (ab 3.49, wie die Bestenliste in Strava-Clubs): aus dem Wochenstand, den jede Person ohnehin teilt
// (gym/<uid>: woche, saetze, t). Stände von vor diesem Montag zählen als 0. Ab 3.279 (Umbau Schritt 8) ist sie zugleich die Liste der
// Freunde (die runden Bilder oben sind weg): antippen öffnet die Person. Ohne Wochenstand oder mit ausgeblendeter Rangliste ohne Ziffer.
function wochenRangliste() {
  const freunde = ((S.freunde || {}).liste || []), ich0 = ichVorab(); if (!freunde.length || !(S.nutzer || ich0)) return null;
  const ab = new Date(montag(jetzt())); ab.setHours(0, 0, 0, 0); const ich = gymStand(), ohne = karteAus("rangliste");
  const wertbar = (f) => !f.leer && !f.gesperrt, mit = ohne ? [] : freunde.filter(wertbar);
  const rang = !mit.length ? [] : [{ uid: (S.nutzer || ich0).uid, name: meinName(), woche: ich.woche, saetze: ich.saetze, ich: true }, ...mit.map((f) => ({ uid: f.uid, name: f.name || "Freund", woche: (f.t || 0) >= ab.getTime() ? f.woche || 0 : 0, saetze: (f.t || 0) >= ab.getTime() ? f.saetze || 0 : 0 }))]
    .sort((a, b) => b.saetze - a.saetze || b.woche - a.woche || String(a.name).localeCompare(String(b.name)));
  const rest = freunde.filter((f) => !mit.includes(f)).map((f) => ({ uid: f.uid, name: f.name || "Freund" }));
  const zeile = (x, platz) => h("button", { type: "button", class: "gr-zeile rang-zeile" + (x.ich ? " ich" : ""), "data-k": x.ich ? "freund-ich" : "freund-" + x.uid, onclick: () => zuFreund(x.ich ? "ich" : x.uid) },
    rang.length ? h("span", { class: "rang-platz zahl" }, platz ? String(platz) : "") : null, avatarVon(x.name, "", x.uid),
    h("span", { class: "dehn", translate: x.ich ? null : "no" }, x.ich ? zwei("Du", "You") : x.name),
    x.saetze != null ? h("span", { class: "gr-wert zahl" }, String(x.saetze)) : null, ic("rechts"));
  return h("section", { class: "stapel eng rangliste", "data-k": "rangliste" },
    h("div", { class: "zeile gruppe-titel-zeile" }, h("h2", { class: "gruppe-titel dehn" }, rang.length ? "Diese Woche" : "Freunde"), rang.length ? h("span", { class: "gruppe-titel" }, "Arbeitssätze") : null),
    h("div", { class: "gruppe" }, rang.slice(0, 8).map((x, i) => zeile(x, i + 1)), [...rang.slice(8), ...rest].map((x) => zeile({ ...x, saetze: null }))));
}

// „Neu im Kraftbuch“ (ab 3.50): einmalige Karte auf der Startseite mit Neuerungen (ab 3.261: seit 3.259). Bei neuem Stand Liste UND stand ändern, jeden Weg in der App nachprüfen. Weg mit „Verstanden“
// (einst.neuGesehen, geht auf andere Geräte mit). Wer das Kraftbuch neu anfängt (noch kein Training), sieht sie nicht.
function neuKarte() {
  const E = S.db.einst, stand = "3.261"; if (E.neuGesehen === stand || ls.get("kb-neu-gesehen", "") === stand) return null;
  if (!trainingsNeu().length) { ls.set("kb-neu-gesehen", stand); return null; } /* ab 3.159: wer gerade anfängt, sieht auch nach dem ersten Training keine alten Neuigkeiten */
  /* ab 3.125: auch lokal gemerkt, denn ein anderes Gerät mit neuerem Stand konnte „Verstanden“ überschreiben */   const punkte = [["stern", "Vier Designs zur Auswahl", "Einstellungen, „Sprache und Aussehen“"], ["punkte", "Lange drücken öffnet ein Menü", "bei Vorlagen, Sätzen, Übungen und den Reitern unten"], ["uhr", "Pausenuhr über den ganzen Bildschirm", "antippen macht sie klein und wieder groß"]];
  return h("section", { class: "karte stapel neu-karte", "data-k": "neu-karte" }, h("div", { class: "zeile" }, h("span", { class: "neu-marke" }, "Neu"), h("h2", { class: "dehn" }, "Neu im Kraftbuch")),
    h("ul", { class: "neu-liste" }, (S.neuAlle ? punkte : punkte.slice(0, 3)).map(([i, t, z]) => h("li", null, h("span", { class: "neu-symbol" }, ic(i)), h("span", { class: "stapel eng" }, h("strong", null, t), h("span", { class: "klein leise" }, z))))),
    S.neuAlle || punkte.length <= 3 ? null : h("button", { type: "button", class: "text-knopf klein links", "data-k": "neu-alle", onclick: () => { S.neuAlle = true; render(); } }, "Und " + (punkte.length - 3) + " weitere zeigen"), /* ab 3.69 kompakt */
    knopf("Verstanden", () => { ls.set("kb-neu-gesehen", stand); E.neuGesehen = stand; E.t = jetzt(); sichern(); render(); }, "neu-ok", "zweit breit"));
}

// Fortschrittsfotos (ab 3.51, Ideenliste der Nachtschicht; Vorbild: Fotovergleich in MacroFactor und Hevy). Die Fotos bleiben auf diesem
// Gerät (IndexedDB unter "koerperbild-<id>"). Ins Internet geht nur ein Foto, das man selbst in den Feed postet (ab 3.250). Synchronisiert wird nur der Eintrag S.db.koerper["bild-YYYY-MM-DD"]
// = { id, t, datum, bild: true }, damit ein zweites Gerät sagen kann, dass es ein Foto auf dem anderen Gerät gibt. Vergleich: erstes Foto
// (oder das angetippte) neben dem neuesten, jeweils mit Datum und dem Körpergewicht aus derselben Woche.
function bildListe() { return lebend(S.db.koerper || {}).filter((e) => e.bild).sort((a, b) => a.datum - b.datum); }
function koerperBild(id) {
  const k = "koerperbild-" + id, da = FOTOS.get(k); if (da && da.startsWith("data:")) return da;
  if (!da) { FOTOS.set(k, "laedt"); fotoIdb("get", k).then((d) => { FOTOS.set(k, d || "fehlt"); renderLeise(); }, () => { FOTOS.set(k, "fehlt"); renderLeise(); }); }
  return null;
}
async function bildHinzu(datei) {
  S.bildLaedt = true; render();
  try {
    const daten = await bildVerkleinern(datei); if (!daten) throw new Error("gross");
    const d = new Date(); d.setHours(12, 0, 0, 0); const id = "bild-" + tagSchluessel(d);
    await fotoIdb("put", "koerperbild-" + id, daten); FOTOS.set("koerperbild-" + id, daten);
    S.db.koerper[id] = { id, t: jetzt(), datum: d.getTime(), bild: true }; S.bildVorher = null; sichern(); S.hinweis = "Foto gespeichert. Es bleibt auf diesem Gerät.";
  } catch (x) { S.hinweis = "Dieses Foto lässt sich nicht speichern. Nimm ein anderes."; }
  S.bildLaedt = false; render();
}
function bildLoeschen(id) {
  const e = S.db.koerper[id]; if (!e) return;
  if (S.bildWegFrage !== id) { S.bildWegFrage = id; S.hinweis = "Nochmal tippen zum Löschen. Das Foto ist danach weg."; return render(); }
  S.bildWegFrage = null;
  const k = "koerperbild-" + id, bild = fotoRetten(k); FOTOS.delete(k); fotoIdb("del", k).catch(() => {});
  wegMitRueck("koerper", id, {}, "Foto gelöscht.", () => fotoZurueck(k, bild));
  if (S.bildVorher === id) S.bildVorher = null; sichern(); render();
}
function gewichtUm(datum) {
  let best = null; for (const g of gewichte()) { const ab = Math.abs(g.datum - datum); if (ab <= 7 * 864e5 && (!best || ab < best.ab)) best = { kg: g.kg, ab }; }
  return best ? best.kg : null;
}
function bildKachel(e, titel) {
  const src = koerperBild(e.id), kg = gewichtUm(e.datum);
  return h("figure", { class: "bild-kachel", "data-k": "bild-" + titel.toLowerCase() },
    src ? h("img", { src, alt: titel + " am " + datumText(e.datum) }) : h("div", { class: "bild-leer klein leise" }, FOTOS.get("koerperbild-" + e.id) === "fehlt" ? "Foto liegt auf einem anderen Gerät" : "Foto lädt …"),
    h("figcaption", null, h("strong", null, titel), h("span", { class: "klein leise" }, datumText(e.datum) + (kg ? " · " + kgText(kg) + " kg" : ""))),
    src ? h("button", { type: "button", class: "text-knopf klein links", "data-k": "bild-posten-" + e.id, "aria-label": "Foto vom " + datumText(e.datum) + " im Feed posten", onclick: () => { S.dialog = { art: "posten", id: e.id }; render(); } }, "Im Feed posten") : null);
}
function bilderTeil() {
  if (karteAus("bilder")) return null; // ab 3.67 ausblendbar
  const liste = bildListe(), neu = liste[liste.length - 1];
  const vorher = liste.find((e) => e.id === S.bildVorher && e !== neu) || (liste.length > 1 ? liste[0] : null);
  const datei = h("input", { type: "file", accept: "image/*", class: "unsichtbar", "aria-label": "Foto wählen", tabindex: "-1", "data-k": "bild-datei", onchange: (ev) => { const f = ev.target.files && ev.target.files[0]; if (f) bildHinzu(f); } });
  const tage = vorher ? Math.round((neu.datum - vorher.datum) / 864e5) : 0;
  return h("section", { class: "karte stapel", "data-k": "bilder" },
    h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Fortschrittsfotos"), datei,
      h("button", { type: "button", class: "text-knopf", "data-k": "bild-neu", disabled: !!S.bildLaedt, onclick: () => datei.click() }, ic("plus"), S.bildLaedt ? "Speichert …" : "Foto")),
    !liste.length ? h("p", { class: "klein leise" }, "Mach alle zwei bis vier Wochen ein Foto, am besten morgens, im selben Licht und in derselben Pose. Die Fotos bleiben auf diesem Handy, außer du postest selbst eines im Feed.") : null,
    neu && !vorher ? h("div", { class: "bild-vergleich eins" }, bildKachel(neu, "Erstes Foto")) : null,
    vorher ? h("div", { class: "bild-vergleich" }, bildKachel(vorher, "Vorher"), bildKachel(neu, "Jetzt")) : null,
    vorher ? h("p", { class: "klein leise", "data-k": "bild-abstand" }, tage + " Tage dazwischen" + (liste.length > 2 ? ". Tippe unten ein Foto an, um es als „Vorher“ zu nehmen." : ".")) : null,
    liste.length > 1 ? h("div", { class: "bild-streifen" }, liste.map((e) => { const src = koerperBild(e.id);
      return h("div", { class: "bild-mini" + (vorher && e.id === vorher.id ? " an" : "") },
        h("button", { type: "button", class: "bild-mini-knopf", "data-k": "bild-wahl-" + e.id, "aria-label": "Foto vom " + datumText(e.datum) + " vergleichen", onclick: () => { S.bildVorher = e.id; render(); } },
          src ? h("img", { src, alt: "" }) : h("span", { class: "bild-leer" }), h("span", { class: "klein" }, datumText(e.datum))),
        h("button", { type: "button", class: "bild-weg", "data-k": "bild-weg-" + e.id, "aria-label": "Foto vom " + datumText(e.datum) + " löschen", onclick: () => bildLoeschen(e.id) }, S.bildWegFrage === e.id ? "Weg?" : "×")); })) : null,
    liste.length === 1 ? h("button", { type: "button", class: "text-knopf klein", "data-k": "bild-weg-" + neu.id, onclick: () => bildLoeschen(neu.id) }, S.bildWegFrage === neu.id ? "Wirklich löschen?" : "Foto löschen") : null);
}

// Muskeln über 12 Wochen (ab 3.52, Ideenliste; Vorbild: Hevy „Muscle distribution“ und Fitbod, hier als Wärmekarte). Zeilen = Muskeln,
// Spalten = Wochen (Montag bis Sonntag), Farbe wie die Muskelkarte (stufeVon gegen RICHTWERT). Rechts der Schnitt der abgeschlossenen
// Wochen. Darunter ein Satz, welche Muskeln im Schnitt unter dem Richtwert bleiben. Erst ab Trainings in mindestens drei verschiedenen Wochen.
function muskelWochen(anzahl) {
  const d = montag(jetzt()), wochen = [];
  for (let i = 0; i < anzahl; i++) { const s = new Date(d); s.setHours(0, 0, 0, 0); wochen.unshift({ start: s.getTime(), n: {}, tr: 0 }); d.setDate(d.getDate() - 7); }
  for (const tr of trainingsNeu()) { if (tr.mobility || tr.start < wochen[0].start) continue; const w = [...wochen].reverse().find((x) => tr.start >= x.start); w.tr++;
    for (const x of tr.uebungen) { const z = x.saetze.filter(zaehlt).length; if (!z) continue; const m = muskelnVon(x.u);
      for (const k of m.haupt) w.n[k] = (w.n[k] || 0) + z; for (const k of m.hilf) w.n[k] = (w.n[k] || 0) + z / 2; } }
  return wochen;
}
function muskelVerlaufTeil() {
  if (karteAus("muskelverlauf")) return null; // ab 3.67 ausblendbar
  const wochen = muskelWochen(12), aktiv = wochen.filter((w) => w.tr).length; if (aktiv < 3) return null;
  const fertig = wochen.slice(0, -1), erste = fertig.findIndex((w) => w.tr), basis = erste < 0 ? [] : fertig.slice(erste);
  const schnitt = (k) => basis.length ? basis.reduce((s, w) => s + (w.n[k] || 0), 0) / basis.length : 0;
  const anteil = (k) => schnitt(k) / (RICHTWERT[k] || [10, 20])[0];
  const zuWenig = MUSKELN.filter(([k]) => anteil(k) < 0.5).sort((x, y) => anteil(x[0]) - anteil(y[0])).slice(0, 4).map(([, t]) => t);
  const raster = h("div", { class: "mv-raster", "data-k": "mv-raster", style: "--n:" + wochen.length, role: "group", "aria-label": "Sätze pro Muskel und Woche, letzte 12 Wochen" },
    h("span", { class: "mv-kopf" }), wochen.map((w, i) => h("span", { class: "mv-kopf mini leise" }, i % 4 === (wochen.length - 1) % 4 /* ab 3.82: jede 4. Woche, sonst überlappen die Daten */ ? new Date(w.start).toLocaleDateString(gebiet(), { day: "numeric", month: "numeric" }) : "")), h("span", { class: "mv-kopf mv-schnitt mini leise" }, "Ø"),
    MUSKELN.map(([k, t]) => [h("button", { type: "button", class: "mv-name klein" + (S.mvWahl === k ? " an" : ""), "data-k": "mv-name-" + k, "aria-expanded": S.mvWahl === k ? "true" : "false", onclick: () => { S.mvWahl = S.mvWahl === k ? null : k; render(); } }, t),
      wochen.map((w, i) => { const z = Math.round((w.n[k] || 0) * 2) / 2; return h("span", { class: "mv-zelle stufe-" + stufeVon(k, z) + (i === wochen.length - 1 ? " jetzt" : ""), title: t + ", Woche ab " + datumText(w.start) + ": " + kgText(z) + " Sätze" }); }),
      h("span", { class: "mv-schnitt klein zahl", "data-k": "mv-" + k }, kgText(Math.round(schnitt(k) * 2) / 2))]));
  return h("section", { class: "karte stapel", "data-k": "muskelverlauf" }, h("h2", null, "Muskeln über 12 Wochen"),
    h("p", { class: "klein leise" }, "Jede Spalte eine Woche. Ø = Sätze pro Woche im Schnitt."),
    raster, S.mvWahl ? muskelUebungen(S.mvWahl) : h("p", { class: "mini leise" }, "Tippe auf einen Muskel für passende Übungen."),
    zuWenig.length ? h("p", { class: "klein", "data-k": "mv-zuwenig" }, h("span", { class: "fett" }, "Kommt zu kurz: "), zuWenig.join(", ") + ". Im Schnitt am weitesten unter dem Richtwert.")
      : h("p", { class: "klein", "data-k": "mv-zuwenig" }, "Alle Muskeln bekommen im Schnitt mindestens die Hälfte des Richtwerts. Gut verteilt."));
}

// Eiweiß-Zähler (ab 3.53, Ideenliste; Vorbild: MacroFactor, aber nur das eine Makro, das fürs Krafttraining zählt). Im Blatt „Mahlzeit“
// ein Feld für Gramm Eiweiß mit Schnellknöpfen, gespeichert in e.makros.eiweiss (quelle "hand"). Tagesziel 1,6 g je kg Körpergewicht
// (Morton 2018: Nutzen flacht ab etwa 1,6 g/kg ab), ohne eingetragenes Gewicht 1,6 × 75 kg. Ring im Essen-Tagebuch, Kurzinfo auf der Trainingsseite.
function eiweissZiel() { const g = gewichte(), kg = g.length ? g[g.length - 1].kg : 0; return { g: Math.round(1.6 * (kg || 75) / 5) * 5, geschaetzt: !kg }; }
function eiweissHeute(liste) { return liste.reduce((s, e) => s + (e.makros && e.makros.eiweiss > 0 ? e.makros.eiweiss : 0), 0); }
function eiweissUebernehmen(e, D) {
  if (D.eiweiss == null) return; const roh = String(D.eiweiss).trim(), z = Math.round(zahl(roh));
  if (!roh) { if (e.makros && e.makros.quelle === "hand") { const m = { ...e.makros }; delete m.eiweiss; e.makros = Object.keys(m).filter((k) => k !== "quelle" && k !== "t").length ? m : undefined; if (!e.makros) delete e.makros; } return; }
  if (z >= 0 && z <= 400) e.makros = { ...(e.makros || {}), eiweiss: z, quelle: (e.makros && e.makros.quelle) || "hand", t: jetzt() };
}
function eiweissFeld(D) {
  const feld = h("input", { class: "zahl-eingabe", inputmode: "numeric", "data-k": "essen-eiweiss", placeholder: "g", "aria-label": "Eiweiß in Gramm", oninput: (e) => { D.eiweiss = e.target.value; essenPortionVergessen(D); } });
  feld.value = D.eiweiss || "";
  const plus = (n) => h("button", { type: "button", class: "chip", "data-k": "eiweiss-plus-" + n, onclick: () => { D.eiweiss = String(Math.round(zahl(D.eiweiss || "0") || 0) + n); feld.value = D.eiweiss; essenPortionVergessen(D); } }, "+" + n);
  return h("div", { class: "stapel eng" }, h("span", { class: "klein leise" }, "Eiweiß (freiwillig)"),
    h("div", { class: "zeile umbruch eiweiss-zeile" }, feld, h("span", { class: "klein leise" }, "g"), plus(10), plus(20), plus(30)),
    h("p", { class: "mini leise" }, "Grob reicht: 100 g Hähnchen oder Quark etwa 25 g, 3 Eier etwa 20 g, ein Shake etwa 25 g."));
}
function eiweissKurz(liste) { const n = eiweissHeute(liste), k = tagSumme(liste).kcal; return (n ? " · " + n + " / " + eiweissZiel().g + " g Eiweiß" : "") + (k ? " · " + k.toLocaleString(gebiet()) + " kcal" : ""); } /* ab 3.105 mit Kalorien */
function eiweissKarte(alle) {
  const heute = new Date(jetzt()); heute.setHours(0, 0, 0, 0);
  const n = eiweissHeute(alle.filter((e) => e.zeit >= heute.getTime())), ziel = eiweissZiel();
  const tage = []; for (let i = 6; i >= 1; i--) { const ab = heute.getTime() - i * TAG; tage.push(eiweissHeute(alle.filter((e) => e.zeit >= ab && e.zeit < ab + TAG))); }
  const mitWert = tage.filter((x) => x > 0), schnitt = mitWert.length ? Math.round(mitWert.reduce((a, b) => a + b, 0) / mitWert.length) : 0;
  const kcal = tagSumme(alle.filter((e) => e.zeit >= heute.getTime())).kcal; /* ab 3.105 */
  return h("section", { class: "eiweiss-karte stapel eng", "data-k": "eiweiss-karte" }, // ab 3.279 (Umbau Schritt 8): ohne Kasten und Ring
    h("p", { class: "eiweiss-kopf" }, h("b", { class: "eiweiss-zahl zahl" }, String(n)), " von " + ziel.g + " g Eiweiß"),
    h("div", { class: "eiweiss-balken", role: "img", "aria-label": n + " von " + ziel.g + " g Eiweiß heute" }, h("i", { style: "width:" + Math.min(100, Math.round((n / ziel.g) * 100)) + "%" })),
    kcal ? h("p", { class: "zahl", "data-k": "kcal-heute" }, kcal.toLocaleString(gebiet()) + " kcal") : null,
    h("p", { class: "mini leise", "data-k": "eiweiss-info" }, n >= ziel.g ? "Ziel erreicht. Mehr bringt für die Muskeln kaum noch etwas." : "Noch " + (ziel.g - n) + " g. " + (ziel.geschaetzt ? "Ziel für 75 kg, trag im Fortschritt dein Gewicht ein." : "Ziel: 1,6 g pro kg Körpergewicht.")),
    schnitt ? h("p", { class: "mini leise" }, "Schnitt der letzten Tage mit Einträgen: " + schnitt + " g") : null);
}

// Leichte Woche (Deload, ab 3.54, Ideenliste). Vorbild: RP Hypertrophy und Juggernaut planen Deloads ein, Strong und Hevy kennen sie nicht.
// einst.leicht = { ab, bis } (7 Tage). In dieser Zeit: jedes Training aus einer Vorlage startet mit der Hälfte der Arbeitssätze (aufgerundet),
// der erste Arbeitssatz schlägt etwa 10 Prozent weniger vor, das Training trägt tr.leicht und zählt weder für die Steigerung (letzteZwei)
// noch für Planänderungen. Vorschlag auf der Startseite ab 3.241 nur noch, wenn mehrere Übungen stillstehen (leichtUebungen), nicht mehr fest nach 6 Wochen:
// Eine Woche ganz ohne Training in der Mitte von 9 Wochen brachte beim Muskel keinen Vorteil und etwas weniger Kraft (Coleman u. a. 2024). Von Hand: Einstellungen › Training.
// „Später“ blendet ihn 14 Tage aus (einst.leichtSpaeter). Außerdem ein Knopf im Stagnations-Hinweis der Übung.
function leichteWoche() { const L = S.db.einst.leicht; return L && L.bis > jetzt() ? L : null; }
function leichtAnwenden(A) {
  if (!A || !leichteWoche() || A.mobility) return; A.leicht = true;
  for (const x of A.uebungen) { const arbeit = x.saetze.filter((s) => s.art !== "w").length, weg = arbeit - Math.ceil(arbeit / 2);
    for (let i = 0; i < weg; i++) { const j = x.saetze.map((s) => s.art !== "w").lastIndexOf(true); if (j >= 0) x.saetze.splice(j, 1); } }
}
function leichtStarten() { const E = S.db.einst, t = jetzt(); E.leicht = { ab: t, bis: t + 7 * TAG }; E.t = t; sichern(); S.hinweis = "Leichte Woche läuft 7 Tage: halbe Sätze, etwa 10 Prozent weniger Gewicht."; render(); }
function leichtBeenden() { const E = S.db.einst; E.leicht = { ...(E.leicht || {}), bis: jetzt() - 1 }; E.t = jetzt(); if (S.aktiv) delete S.aktiv.leicht; sichern(); S.hinweis = "Leichte Woche beendet."; render(); }
function leichtFaellig() {
  const E = S.db.einst, letzt = E.leicht ? E.leicht.ab : 0;
  return !leichteWoche() && jetzt() - letzt > 6 * 7 * TAG && !(E.leichtSpaeter > jetzt() - 14 * TAG) && leichtUebungen().length > 0;
}
// Übungen, wegen derer eine leichte Woche lohnt: Von den Übungen der letzten 14 Tage mit genug Trainings (6) stehen mindestens 2 und mindestens die Hälfte still
// (stehtStill, auch bei „kein Fortschritt“ nach dem Training). Nur wer regelmäßig trainiert (6 Trainings in 4 Wochen), sonst liegt es eher am seltenen Training.
let leichtCache = {};
function leichtUebungen() {
  const liste = trainingsNeu(), tag = tagSchluessel(new Date(jetzt())); if (leichtCache.liste === liste && leichtCache.tag === tag) return leichtCache.aus;
  const zuletzt = new Map(), da = liste.filter((tr) => tr.ende && !tr.mobility && tr.start > jetzt() - 28 * TAG); let geprueft = 0; const still = [];
  for (const tr of da) if (!tr.leicht && tr.start > jetzt() - 14 * TAG) for (const x of tr.uebungen) if (!zuletzt.has(x.u) && x.saetze.some(zaehlt) && standardBereich(x.u).einheit === "wdh") zuletzt.set(x.u, [tr, x]);
  if (da.length >= 6) for (const [u, [tr, x]] of zuletzt) { const s = stehtStill(tr, x, bereiche(u, ortVon(x), tr.start - 112 * TAG)); if (s == null) continue; geprueft++; if (s) still.push(u); }
  const aus = still.length >= 2 && still.length * 2 >= geprueft ? still : [];
  leichtCache = { liste, tag, aus }; return aus;
}
function leichtKarte(oben) {
  const L = leichteWoche();
  if (L) { if (!oben) return null; const rest = Math.max(1, Math.ceil((L.bis - jetzt()) / TAG));
    return h("section", { class: "karte zeile leicht-karte", "data-k": "leicht-karte" }, h("span", { class: "neu-symbol" }, ic("uhr")),
      h("div", { class: "stapel eng dehn" }, h("strong", null, "Leichte Woche"), h("span", { class: "klein leise" }, "Noch " + rest + (rest === 1 ? " Tag" : " Tage") + ". Halbe Sätze, etwa 10 Prozent weniger Gewicht.")),
      h("button", { type: "button", class: "text-knopf klein", "data-k": "leicht-ende", onclick: leichtBeenden }, "Beenden")); }
  if (oben || !leichtFaellig()) return null;
  const namen = leichtUebungen().map((u) => uebung(u).name);
  return h("section", { class: "karte stapel eng leicht-karte", "data-k": "leicht-vorschlag" },
    h("strong", null, "Mehrere Übungen stehen still. Leichte Woche einlegen?"),
    h("p", { class: "klein leise", "data-k": "leicht-uebungen" }, namen.slice(0, 3).map((n, i) => [i ? ", " : null, h("span", null, n)]), namen.length > 3 ? zwei(" und " + (namen.length - 3) + " mehr", " and " + (namen.length - 3) + " more") : null),
    h("p", { class: "klein leise" }, "7 Tage halbe Sätze und etwas weniger Gewicht. Das hilft vor allem, wenn du dich müde fühlst."),
    h("div", { class: "zeile" }, knopf("Leichte Woche starten", leichtStarten, "leicht-start", "haupt klein dehn"),
      knopf("Später", () => { const E = S.db.einst; E.leichtSpaeter = jetzt(); E.t = jetzt(); sichern(); render(); }, "leicht-spaeter", "zweit klein")));
}
function leichtHinweis(A) { return A && A.leicht ? h("p", { class: "klein leicht-band", "data-k": "leicht-band" }, "Leichte Woche: halbe Sätze, Gewicht etwa 10 Prozent runter. Zählt nicht für die Steigerung.") : null; }

// Sanfter Anfang (ab 3.154, Fabians Dauerauftrag; er will keine Frage nach der Erfahrung): Wer beim Übernehmen eines Plans noch kein Training
// im Verlauf hat, macht in den ersten 2 Wochen ab dem ersten Training höchstens 2 Arbeitssätze je Übung (beim 3-Tage-Plan etwa 15 statt 26).
// Gewicht und Steigerung bleiben normal, die Vorlage bleibt unverändert. Merker: S.db.plan.sanft, abschaltbar. Nur Tage dieses Plans.
const SANFT_SAETZE = 2, SANFT_DAUER = 14 * TAG;
const ersterTrainingstag = () => { const l = trainingsNeu(); return l.length ? l[l.length - 1].start : 0; };
const sanftFrisch = () => { const erst = ersterTrainingstag(); return !erst || jetzt() - erst < SANFT_DAUER; };
function sanftAktiv() { const P = aktiverPlan(); return !!(P && P.sanft && sanftFrisch()); }
function sanftMoeglich() { const P = aktiverPlan(); return !trainingsNeu().length || !!(P && P.sanft && sanftFrisch()); } // beim Plan erstellen anbieten
const sanftFuer = (v) => !!(v && v.plan && sanftAktiv() && v.plan === S.db.plan.id);
/* ab 3.258 (Wiedereinstieg durchgespielt): Nach 4 Wochen ohne Training standen die Gewichte leichter da, aber weiter alle Sätze, bei einem Plantag über 20. Das schreckt ab
   und gibt viel Muskelkater, weil die Gewöhnung nach einer langen Pause weg ist. Jeder Trainingstag beginnt darum beim ersten Mal danach mit 2 Sätzen je Übung. */
const PAUSE_TAGE = 28;
const nachPause = (v) => { if (!v || v.mobility) return false; const l = trainingsNeu().find((tr) => tr.vorlage === v.id); return !!l && trainingsLuecke(l.start) >= PAUSE_TAGE; };
function sanftVorlage(v) { return sanftFuer(v) || nachPause(v) ? { ...v, uebungen: v.uebungen.map((x) => ({ ...x, saetze: Math.min(x.saetze || 3, SANFT_SAETZE) })) } : v; }
function sanftAnwenden(A) {
  const v = A && A.vorlage && S.db.vorlagen[A.vorlage], wieder = nachPause(v); if (!v || A.leicht || !(wieder || sanftFuer(v))) return;
  for (const x of A.uebungen) while (x.saetze.filter((s) => s.art !== "w").length > SANFT_SAETZE) { x.saetze.splice(x.saetze.map((s) => s.art !== "w").lastIndexOf(true), 1); A.sanft = true; if (wieder) A.wieder = true; }
}
function sanftAus(wieder) { // nach einer Pause gilt „Alle Sätze“ nur für heute und lässt den Plan, wie er ist
  const P = aktiverPlan(), A = S.aktiv; if (!wieder) { if (!P) return; P.sanft = false; P.t = jetzt(); }
  const v = A && A.sanft && A.vorlage && S.db.vorlagen[A.vorlage];
  if (v) for (const x of A.uebungen) { const p = x.vi != null && v.uebungen[x.vi]; if (!p) continue;
    for (let n = x.saetze.filter((s) => s.art !== "w").length; n < (p.saetze || 3); n++) { x.saetze.push(neuerSatz()); if (dropVon(p).includes(n)) x.saetze[x.saetze.length - 1].art = "d"; delete x.offen; } }
  if (A) { delete A.sanft; delete A.wieder; }
  sichern(); S.hinweis = wieder ? zwei("Heute alle Sätze.", "All sets today.") : "Ab jetzt alle Sätze."; render();
}
function sanftBand(k) {
  const wieder = k === "sanft-band" && !!(S.aktiv && S.aktiv.wieder);
  return h("div", { class: "zeile leicht-band sanft-band", "data-k": k }, h("span", { class: "klein dehn" }, wieder ? zwei("Nach der Pause: heute 2 Sätze je Übung.", "Back from a break: 2 sets per exercise today.") : "Sanfter Anfang: 2 Wochen lang 2 Sätze je Übung."),
    h("button", { type: "button", class: "text-knopf klein", "data-k": k + "-aus", onclick: () => sanftAus(wieder) }, "Alle Sätze"));
}

// Trainingszeiten im Kalender (ab 3.55, Ideenliste „Erinnerung“). Eine Web-App kann ohne Server keine verlässlichen Erinnerungen schicken,
// der Kalender des Handys schon: Tage und Uhrzeit wählen, „In den Kalender“ lädt eine .ics-Datei mit je einem wöchentlichen Termin pro Tag und
// einer Erinnerung 30 Minuten vorher (iPhone: „Alle hinzufügen“). Ortszeit ohne Zeitzone, Dauer aus dem Schnitt der letzten Trainings (sonst 60 min).
// Wahl in einst.kalender = { tage: [0..6, Montag = 0], zeit: "18:00" }.
const KALENDER_TAGE = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] }; // ab 3.221: so viele wie der Plan hat
function kalenderWahl() { const K = S.db.einst.kalender || {}, P = aktiverPlan(); return { tage: Array.isArray(K.tage) ? K.tage : KALENDER_TAGE[P ? planTage(P).length : 3] || [0, 2, 4], zeit: /^\d\d:\d\d$/.test(K.zeit || "") ? K.zeit : "18:00" }; }
function kalenderSetzen(teil) { const E = S.db.einst; E.kalender = { ...kalenderWahl(), ...teil }; E.t = jetzt(); sichern(); render(); }
function kalenderDauer() {
  const d = trainingsNeu().slice(0, 10).map((tr) => tr.ende - tr.start).filter((ms) => ms >= 15 * 60000 && ms <= 3 * 3600000);
  return d.length ? Math.max(30, Math.round(d.reduce((a, b) => a + b, 0) / d.length / 60000 / 5) * 5) : 60;
}
function kalenderText() {
  const W = kalenderWahl(), [hh, mm] = W.zeit.split(":").map(Number), dauer = kalenderDauer(), zwei = (n) => String(n).padStart(2, "0");
  const fmt = (d) => d.getFullYear() + zwei(d.getMonth() + 1) + zwei(d.getDate()) + "T" + zwei(d.getHours()) + zwei(d.getMinutes()) + "00";
  const stempel = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""), P = aktiverPlan();
  const zeilen = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kraftbuch//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  const tageSortiert = W.tage.slice().sort(), planTage = P && P.tage && P.tage.length === tageSortiert.length ? P.tage.map((id) => S.db.vorlagen[id]).filter((v) => v && !v.weg) : [];
  tageSortiert.forEach((t, ti) => { // ab 3.65: gleich viele Tage wie im Plan → jeder Termin trägt den Namen seines Plantags
    const vorlage = planTage.length === tageSortiert.length ? planTage[ti] : null;
    const d = new Date(jetzt()); d.setHours(hh, mm, 0, 0); const heute = (d.getDay() + 6) % 7; d.setDate(d.getDate() + ((t - heute + 7) % 7)); if (d.getTime() < jetzt()) d.setDate(d.getDate() + 7);
    const ende = new Date(d.getTime() + dauer * 60000);
    zeilen.push("BEGIN:VEVENT", "UID:kraftbuch-" + t + "-" + W.zeit.replace(":", "") + "@kraftbuch", "DTSTAMP:" + stempel, "DTSTART:" + fmt(d), "DTEND:" + fmt(ende),
      "RRULE:FREQ=WEEKLY", "SUMMARY:" + (vorlage ? "Training: " + String(vorlage.name).replace(/[,;\\\n]/g, " ") : "Training" + (P && P.name ? " (" + String(P.name).replace(/[,;\\]/g, " ") + ")" : "")),
      "DESCRIPTION:Geplant im Kraftbuch" + (vorlage ? ": " + vorlage.uebungen.map((x) => uebung(x.u).name).join(" · ").replace(/[,;\\\n]/g, " ").slice(0, 300) : ""),
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Gleich Training", "TRIGGER:-PT30M", "END:VALARM", "END:VEVENT");
  });
  zeilen.push("END:VCALENDAR"); return zeilen.join("\r\n");
}
function kalenderSpeichern() {
  if (!kalenderWahl().tage.length) { S.hinweis = "Wähl mindestens einen Tag."; return render(); }
  const blob = new Blob([kalenderText()], { type: "text/calendar;charset=utf-8" }), a = h("a", { href: URL.createObjectURL(blob), download: "Kraftbuch-Trainingszeiten.ics" });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  kalenderGesehen();
  S.hinweis = "Kalenderdatei gespeichert. Öffne sie, um die Termine hinzuzufügen."; render();
}
// ab 3.221: Die Funktion lag nur in den Einstellungen. Mit Plan fragt die Startseite einmal danach, in den ersten 12 Trainings oder nach
// 14 Tagen Pause (feste Zeiten helfen beim Dranbleiben). „Nicht jetzt“ oder Speichern merkt sich einst.kalenderGesehen, dann nie wieder.
function kalenderGesehen() { const E = S.db.einst; S.kalenderAuf = false; if (!E.kalenderGesehen) { E.kalenderGesehen = true; E.t = jetzt(); sichern(); } }
function kalenderKarte() {
  const E = S.db.einst, P = aktiverPlan();
  if (!P || E.kalenderGesehen || (E.kalender && !S.kalenderAuf)) return null;
  const trs = trainingsNeu().filter((tr) => !tr.mobility);
  if (trs.length >= 12 && jetzt() - trs[0].start < 14 * TAG) return null;
  const zu = () => { kalenderGesehen(); render(); };
  if (S.kalenderAuf) return kalenderTeil(zu);
  return h("section", { class: "karte stapel eng", "data-k": "kalender-karte" }, h("strong", null, "Wann trainierst du?"),
    h("p", { class: "klein leise" }, "Feste Tage helfen beim Dranbleiben. Dein Handy-Kalender kann dich erinnern."),
    h("div", { class: "zeile umbruch" }, knopf("Tage wählen", () => { S.kalenderAuf = true; render(); }, "kalender-karte-auf", "zweit klein"),
      knopf("Nicht jetzt", zu, "kalender-karte-zu", "text-knopf klein")));
}
function kalenderTeil(zu) {
  const W = kalenderWahl();
  return h("section", { class: "karte stapel", "data-k": "kalender-export" },
    h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Trainingszeiten im Kalender"), zu ? h("button", { type: "button", class: "text-knopf klein", "data-k": "kalender-karte-zu", onclick: zu }, "Schließen") : null),
    h("p", { class: "klein leise" }, "Wöchentliche Termine mit Erinnerung 30 Minuten vorher."),
    h("div", { class: "kal-tage", role: "group", "aria-label": "Trainingstage" }, tagKurz().map((t, i) => h("button", { type: "button", class: "kal-tag", "data-k": "kal-tag-" + i, "aria-pressed": W.tage.includes(i) ? "true" : "false",
      onclick: () => kalenderSetzen({ tage: W.tage.includes(i) ? W.tage.filter((x) => x !== i) : [...W.tage, i] }) }, t))),
    h("div", { class: "stapel eng" } /* ab 3.79: Knopf unter der Uhrzeit, sonst überlappt die 12-Stunden-Anzeige */, h("label", { class: "zeile kal-zeit" }, h("span", { class: "klein leise" }, "Uhrzeit"),
      h("input", { type: "time", class: "suche", "data-k": "kal-zeit", value: W.zeit, onchange: (e) => { if (/^\d\d:\d\d$/.test(e.target.value)) kalenderSetzen({ zeit: e.target.value }); } })),
      knopf("In den Kalender", kalenderSpeichern, "kal-speichern", "haupt breit")),
    h("p", { class: "mini leise" }, "Dauer der Termine: " + kalenderDauer() + " Minuten (Schnitt deiner letzten Trainings)." + (aktiverPlan() ? " Wählst du so viele Tage wie dein Plan hat (" + aktiverPlan().tage.length + "), heißt jeder Termin wie sein Plantag." : "") + " Ändern sich die Zeiten, die alten Termine im Kalender löschen."));
}

function kopfKnoepfe(A) { return [notizZurVorlage(A), notizVomLetzten(A)]; } /* ab 3.275 stehen „Mit wem“ und die Trainingsnotiz im Abschluss-Blatt (Umbau Schritt 4) */
// Zeilen im Abschluss-Blatt: Mit wem trainiert und Notiz zum Training
function abschlussZeilen(A) {
  const mit = mitListe(A), notiz = (A.notiz || "").trim(), offen = S.trNotizAuf != null ? S.trNotizAuf : !!notiz;
  return h("div", { class: "abschluss-zeilen" },
    h("button", { type: "button", class: "abschluss-zeile", "data-k": "mit", onclick: () => mitOeffnen("aktiv") }, h("span", { class: "dehn" }, "Mit wem trainiert"), h("span", { class: "leise abschluss-wert", translate: "no" }, mit.length ? mitText(mit) : ""), ic("rechts")),
    h("button", { type: "button", class: "abschluss-zeile", "data-k": "tr-notiz-knopf", "aria-expanded": offen ? "true" : "false", onclick: () => { S.trNotizAuf = !offen; render(); if (!offen) setTimeout(() => { const f = document.querySelector('[data-k="tr-notiz"]'); if (f) f.focus(); }); } }, h("span", { class: "dehn" }, "Notiz"), h("span", { class: "leise abschluss-wert", translate: "no" }, offen ? "" : notiz.split("\n")[0]), ic("rechts")),
    offen ? trainingsZettel("tr-notiz", A.notiz, (v) => { A.notiz = v; ls.set("kb-aktiv", A); }, null) : null);
}

// Gewichtstempo und Zielgewicht (ab 3.59, Vorbild: MacroFactor zeigt das Tempo des geglätteten Gewichts). Tempo = Änderung des Trends über
// die letzten bis zu 4 Wochen, umgerechnet auf eine Woche (mindestens 14 Tage Abstand). Einordnung nach gängigen Empfehlungen (Helms u. a. 2014:
// Abnehmen etwa 0,5 bis 1 % des Körpergewichts pro Woche, Aufbau eher langsam, etwa 0,25 bis 0,5 %). Zielgewicht in einst.gewichtZiel.
function gewichtTempo(kg) {
  if (kg.length < 3) return null; const letzt = kg[kg.length - 1], ab = letzt.datum - 28 * TAG;
  const start = kg.find((e) => e.datum >= ab) || kg[0]; const tage = (letzt.datum - start.datum) / TAG; if (tage < 14) return null;
  return { proWoche: (letzt.trend - start.trend) / tage * 7, jetzt: letzt.trend };
}
function gewichtTempoTeil(kg) {
  const t = gewichtTempo(kg), E = S.db.einst, ziel = E.gewichtZiel > 0 ? E.gewichtZiel : null; if (!t && !ziel) return gewichtZielEingabe(null);
  const r = t ? Math.round(t.proWoche * 100) / 100 : 0, proz = t ? Math.round((t.proWoche / t.jetzt) * 1000) / 10 : 0;
  const einordnung = !t ? null : proz <= -1.05 ? "Recht schnell. Um Muskeln zu halten, eher 0,5 bis 1 % pro Woche." : proz <= -0.45 ? "Gutes Tempo zum Abnehmen." : proz < -0.15 ? "Langsam nach unten, gut für Muskelerhalt." : proz <= 0.15 ? "Etwa stabil." : proz <= 0.55 ? "Ruhiger Aufbau, gut für wenig Fett dazu." : "Zügiger Aufbau. Für weniger Fett eher 0,25 bis 0,5 % pro Woche.";
  let prognose = null;
  if (ziel && t) { const rest = ziel - t.jetzt;
    prognose = Math.abs(rest) < 0.3 ? "Ziel " + kgText(ziel) + " kg erreicht." : Math.sign(rest) === Math.sign(t.proWoche) && Math.abs(t.proWoche) >= 0.05
      ? "Ziel " + kgText(ziel) + " kg: bei diesem Tempo in etwa " + Math.max(1, Math.round(rest / t.proWoche)) + " Wochen." : "Ziel " + kgText(ziel) + " kg: der Trend geht gerade nicht in diese Richtung."; }
  return h("div", { class: "stapel eng gewicht-tempo", "data-k": "gewicht-tempo" },
    t ? h("p", { class: "klein" }, h("span", { class: "fett" }, "Tempo: " + (r > 0 ? "+" : r < 0 ? "−" : "±") + kgText(Math.abs(r)) + " kg pro Woche"), " (" + (proz > 0 ? "+" : proz < 0 ? "−" : "±") + kgText(Math.abs(proz)) + " %). " + einordnung) : null,
    prognose ? h("p", { class: "klein", "data-k": "gewicht-prognose" }, prognose) : null, gewichtZielEingabe(ziel));
}
function gewichtZielEingabe(ziel) {
  if (!S.gewichtZielAuf) return h("button", { type: "button", class: "text-knopf klein links", "data-k": "gewicht-ziel-auf", onclick: () => { S.gewichtZielAuf = true; render(); } }, ziel ? "Zielgewicht ändern" : "Zielgewicht festlegen");
  const f = h("input", { class: "zahl-eingabe", inputmode: "decimal", "data-k": "gewicht-ziel", placeholder: ziel ? kgText(ziel) : "kg", "aria-label": "Zielgewicht in kg" });
  const setzen = (w) => { const E = S.db.einst; E.gewichtZiel = w; E.t = jetzt(); S.gewichtZielAuf = false; sichern(); render(); gesundFragen(); };
  return h("div", { class: "zeile" }, f, knopf("Speichern", () => { const z = zahl(f.value); if (!(z >= 30 && z <= 250)) { S.hinweis = "Trag ein Ziel zwischen 30 und 250 kg ein."; return render(); } setzen(Math.round(z * 10) / 10); }, "gewicht-ziel-ok", "klein haupt"),
    ziel ? knopf("Entfernen", () => setzen(null), "gewicht-ziel-weg", "klein text-knopf") : null);
}

// Monatsrückblick (ab 3.60, Vorbild: Strava und Apple Fitness schicken zum Monatsanfang eine Zusammenfassung). In den ersten 7 Tagen eines Monats
// eine kleine Karte auf der Startseite: Trainings, Tonnen, Rekorde, häufigste Übung des Vormonats, Vergleich mit dem Monat davor.
// „Schließen“ merkt sich den Monat (einst.monatGesehen = "YYYY-MM").
function monatZahlen(jahr, monat) {
  const von = new Date(jahr, monat, 1).getTime(), bis = new Date(jahr, monat + 1, 1).getTime();
  const trs = trainingsNeu().filter((tr) => tr.start >= von && tr.start < bis && !tr.mobility), proUe = {}; let rek = 0, tonnen = 0, saetze = 0;
  for (const tr of trs) { tonnen += volumen(tr) / 1000; for (const x of tr.uebungen) { const z = x.saetze.filter(zaehlt); saetze += z.length; proUe[x.u] = (proUe[x.u] || 0) + z.length; rek += x.saetze.filter((s) => istRekord(x.u, s)).length; } }
  const top = Object.entries(proUe).sort((a, b) => b[1] - a[1])[0];
  return { n: trs.length, tonnen, rek, saetze, top: top ? top[0] : null };
}
function monatKarte() {
  if (karteAus("monat")) return null; // ab 3.67 ausblendbar
  const d = new Date(jetzt()); if (d.getDate() > 7) return null;
  const v = new Date(d.getFullYear(), d.getMonth() - 1, 1), schl = v.getFullYear() + "-" + String(v.getMonth() + 1).padStart(2, "0"), E = S.db.einst;
  if (E.monatGesehen === schl) return null; const m = monatZahlen(v.getFullYear(), v.getMonth()); if (m.n < 2) return null;
  const vv = monatZahlen(v.getFullYear(), v.getMonth() - 1), name = v.toLocaleDateString(gebiet(), { month: "long" }), diff = m.n - vv.n;
  const kachel = (k, z, t) => h("div", { class: "monat-kachel", "data-k": "monat-" + k }, h("strong", { class: "zahl" }, z), h("span", { class: "mini leise" }, t));
  return h("section", { class: "karte stapel monat-karte", "data-k": "monat-karte" },
    h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Dein " + name), h("button", { type: "button", class: "text-knopf klein", "data-k": "monat-zu", onclick: () => { E.monatGesehen = schl; E.t = jetzt(); sichern(); render(); } }, "Schließen")),
    h("div", { class: "monat-raster" }, kachel("n", String(m.n), m.n === 1 ? "Training" : "Trainings"), kachel("t", kgText(Math.round(m.tonnen * 10) / 10), "Tonnen"), kachel("rek", String(m.rek), m.rek === 1 ? "Rekord" : "Rekorde")),
    h("p", { class: "klein" }, (vv.n && diff >= 0 ? (diff > 0 ? diff + " Trainings mehr als im " : "Genauso viele Trainings wie im ") + new Date(v.getFullYear(), v.getMonth() - 1, 1).toLocaleDateString(gebiet(), { month: "long" }) + ". " : "")
      + (m.top ? "Am häufigsten: " + uebung(m.top).name + "." : "")));
}

// Konfetti bei einem Rekord (ab 3.61, Vorbild: Hevy und Duolingo feiern Bestleistungen). Kurzer Regen aus Hantelscheiben-Farben auf einer
// Leinwand über allem (pointer-events: none), nach 1,6 s weg. Nicht bei „Bewegung reduzieren“.
function konfetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector('[data-k="konfetti"]')) return;
  const c = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  c.className = "konfetti"; c.setAttribute("data-k", "konfetti"); c.setAttribute("aria-hidden", "true"); c.width = W * dpr; c.height = H * dpr; document.body.append(c);
  const g = c.getContext("2d"); if (!g) return c.remove(); g.scale(dpr, dpr);
  const farben = ["#e23b3b", "#2f6fed", "#f2b705", "#1f9d55", "#8b5cf6", "#f97316"], teile = Array.from({ length: 90 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 10 - 4, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
    w: 5 + Math.random() * 5, h: 8 + Math.random() * 6, f: farben[Math.floor(Math.random() * farben.length)] }));
  const start = performance.now();
  const schritt = (t) => { const p = (t - start) / 1600; g.clearRect(0, 0, W, H); if (p >= 1 || !c.isConnected) return c.remove();
    g.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
    for (const q of teile) { q.vy += 0.35; q.vx *= 0.99; q.x += q.vx; q.y += q.vy; q.r += q.vr; g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillStyle = q.f; g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); g.restore(); }
    requestAnimationFrame(schritt); };
  requestAnimationFrame(schritt);
}

// Erinnerung an eine Sicherung (ab 3.63). Ohne Anmeldung liegen alle Trainings nur in diesem Browser; löscht Safari die Website-Daten
// (bei Web-Apps, die lange nicht geöffnet wurden, möglich), sind sie weg. Ab 5 Trainings und wenn die letzte Sicherung länger als 30 Tage
// her ist, eine Karte unter der Hauptaktion: anmelden (dann gleicht die App online ab) oder als Datei sichern. „Später“ = 7 Tage Ruhe.
// Merker nur im Browser (kb-gesichert, kb-sicherung-spaeter), weil es um genau dieses Gerät geht.
function speicherKarte() { // ab 3.170
  if (!S.speicherVoll) return null;
  return h("section", { class: "karte stapel eng", "data-k": "speicher-voll", role: "alert" },
    h("strong", { class: "fehler" }, "Der Speicher ist voll"),
    h("p", { class: "klein" }, "Neue Einträge sind weg, sobald du die App schließt. Speichere jetzt eine Sicherung als Datei."),
    h("div", null, knopf("Sicherung speichern", () => { sicherungSpeichern().then(render); }, "speicher-sichern", "haupt klein")));
}
function sicherungKarte() {
  if (S.nutzer || ls.get("kb-angemeldet", false) || trainingsNeu().length < 5) return null;
  const t = jetzt(); if (t - (ls.get("kb-gesichert", 0) || 0) < 30 * TAG || t - (ls.get("kb-sicherung-spaeter", 0) || 0) < 7 * TAG) return null;
  return h("section", { class: "karte stapel eng sicherung-karte", "data-k": "sicherung-karte" },
    h("strong", null, trainingsNeu().length + " Trainings liegen nur auf diesem Handy"),
    h("p", { class: "klein leise" }, "Melde dich an, dann sind sie online gesichert und auf jedem Gerät da. Oder speichere eine Sicherung als Datei."),
    h("div", { class: "zeile umbruch" }, knopf("Anmelden", () => anmelden(), "sicherung-anmelden", "haupt klein"), knopf("Als Datei", () => { sicherungSpeichern().then(render); }, "sicherung-datei", "zweit klein"),
      knopf("Später", () => { ls.set("kb-sicherung-spaeter", jetzt()); render(); }, "sicherung-spaeter", "text-knopf klein")));
}

// Fortschrittsfotos in der Sicherungsdatei (ab 3.64): beim Speichern aus IndexedDB gesammelt ({ "bild-YYYY-MM-DD": data:-Adresse }),
// beim Laden zurück in IndexedDB, wenn dort noch keins liegt. Ohne Fotos bleibt die Datei wie vorher.
async function koerperBilderSammeln() {
  const aus = {}; for (const e of bildListe()) { const d = await fotoIdb("get", "koerperbild-" + e.id).catch(() => null); if (d) aus[e.id] = d; }
  return Object.keys(aus).length ? aus : null;
}
function koerperBilderLaden(b) { // gibt zurück, wie viele Fotos sich nicht speichern ließen
  if (!b || typeof b !== "object") return Promise.resolve(0);
  return Promise.all(Object.entries(b).filter(([id, d]) => /^bild-\d{4}-\d\d-\d\d$/.test(id) && typeof d === "string" && d.startsWith("data:image/") && d.length < 2e6).map(([id, d]) =>
    fotoIdb("get", "koerperbild-" + id).then((da) => { if (!da) return fotoIdb("put", "koerperbild-" + id, d).then(() => { FOTOS.delete("koerperbild-" + id); renderLeise(); }); }).then(() => 0, () => 1))).then((n) => n.reduce((a, x) => a + x, 0));
}

// Essensfotos in der Sicherungsdatei (ab 3.170): { Kennung der Mahlzeit: data:-Adresse }
async function essenBilderSammeln() {
  const aus = {}; for (const e of mahlzeiten()) if (e.foto) { const d = await fotoDaten(e.id).catch(() => null); if (d) aus[e.id] = d; }
  return Object.keys(aus).length ? aus : null;
}
function essenBilderLaden(b) {
  if (!b || typeof b !== "object") return Promise.resolve(0);
  return Promise.all(Object.entries(b).filter(([id, d]) => typeof d === "string" && d.startsWith("data:image/") && d.length < 2e6 && S.db.essen[id] && S.db.essen[id].foto).map(([id, d]) =>
    fotoIdb("get", id).then((da) => { if (da) return; return fotoIdb("put", id, d).then(() => { FOTOS.delete(id); if (S.nutzer && !fotoOben(S.nutzer.uid).has(id)) { S.offen.add("foto-" + id); sichern(); } renderLeise(); }); }).then(() => 0, () => 1))).then((n) => n.reduce((a, x) => a + x, 0));
}

// Übungen für einen Muskel (ab 3.66): unter dem Raster „Muskeln über 12 Wochen“ nach Antippen eines Muskels. Eingebaute und eigene Übungen,
// bei denen der Muskel Hauptmuskel ist; zuerst die, die du schon machst (nach Häufigkeit), dann die übrigen nach Namen. Höchstens 6.
function muskelUebungen(k) {
  const oft = {}; for (const tr of trainingsNeu().slice(0, 60)) for (const x of tr.uebungen) oft[x.u] = (oft[x.u] || 0) + 1;
  const ids = [...new Set([...Object.keys(UEBUNGEN), ...Object.keys(S.db.uebungen || {}).filter((id) => !S.db.uebungen[id].weg && !istUmgezogen(id)), ...Object.keys(oft)])]
    .filter((id) => muskelnVon(id).haupt.includes(k)).sort((a, b) => (oft[b] || 0) - (oft[a] || 0) || uebung(a).name.localeCompare(uebung(b).name, "de")).slice(0, 6);
  return h("div", { class: "stapel eng mv-uebungen", "data-k": "mv-uebungen" }, h("strong", { class: "klein" }, "Übungen für " + MUSKEL_NAME[k]),
    ids.length ? ids.map((id) => h("button", { type: "button", class: "zeile mv-ue", "data-k": "mv-ue-" + id, onclick: () => zeige("uebung", { id }) },
      h("span", { class: "dehn" }, uebung(id).name), h("span", { class: "mini leise" }, oft[id] ? oft[id] + "× trainiert" : "neu"), ic("rechts"))) : h("p", { class: "klein leise" }, "Keine passende Übung gefunden."));
}

// Karten ein- und ausblenden (ab 3.67): Startseite und Fortschritt sind mit der Nachtschicht voll geworden. In den Einstellungen lässt sich
// jede zusätzliche Karte abschalten (einst.aus = ["erholung", …], geht auf andere Geräte mit).
function karteAus(k) { const a = S.db && S.db.einst && S.db.einst.aus; return Array.isArray(a) && a.includes(k); }
function kartenWahlTeil() {
  const E = S.db.einst, liste = [["woche", "Wochenziel-Ring", "Startseite"], ["erholung", "Erholung der Muskeln", "Startseite"], ["monat", "Monatsrückblick", "Startseite"], ["heute", "Vorschlag für heute", "Startseite"],
    ["rueckblick", "Jahresrückblick", "Fortschritt"], ["wochenvergleich", "Woche im Vergleich", "Fortschritt"], ["muskelverlauf", "Muskeln über 12 Wochen", "Fortschritt"], ["balance", "Balance Drücken/Ziehen", "Fortschritt"],
    ["kraftniveau", "Kraftniveau", "Fortschritt"], ["bestwerte", "Alle Bestwerte", "Fortschritt"], ["masse", "Körpermaße", "Fortschritt"], ["health", "Apple Health", "Fortschritt und Einstellungen"], ["bilder", "Fortschrittsfotos", "Fortschritt"], ["rangliste", "Wochen-Rangliste", "Freunde"]];
  const zeile = ([k, t, wo]) => h("label", { class: "schalter" }, h("span", { class: "dehn stapel eng" }, h("span", null, t), k === "health" ? h("span", { class: "mini leise" }, wo) : null),
    h("input", { type: "checkbox", role: "switch", switch: "", "data-k": "karte-" + k, checked: !karteAus(k), onchange: (e) => { const a = new Set(E.aus || []); if (e.target.checked) a.delete(k); else a.add(k); E.aus = [...a]; E.t = jetzt(); sichern(); render(); } }));
  // ab 3.266 nach Ort geordnet, statt ihn unter jede Zeile zu schreiben
  return h("section", { class: "karte stapel", "data-k": "karten-wahl" }, h("h2", null, "Karten anzeigen"), h("p", { class: "klein leise" }, "Was du nicht brauchst, blendest du hier aus. Deine Daten bleiben erhalten."),
    ["Startseite", "Fortschritt", "Freunde"].map((ort) => [h("h3", { class: "karten-gruppe" }, ort), liste.filter((x) => x[2].startsWith(ort)).map(zeile)]));
}


// Wenig Zeit (ab 3.71, Vorbild: Fitbod lässt die Dauer von 15 bis 90 Minuten wählen). Knopf mit Uhr neben „Starten“: 30, 45 oder 60 Minuten.
// kurzVorlage streicht erst Sätze bei den hinteren Übungen (bis 2 je Übung), dann hintere Übungen (mindestens 2 bleiben), bis die grobe
// Dauer (je Satz 45 s plus Pause) passt. Das Training trägt tr.kurz und schlägt keine Planänderungen vor.
function kurzSek(ue) { return ue.reduce((a, x) => a + (x.saetze || 3) * (45 + pauseVon(x)), 0); }
function kurzVorlage(v, min) {
  const ue = v.uebungen.map((x) => ({ ...x, saetze: x.saetze || 3 })), ziel = min * 60;
  while (kurzSek(ue) > ziel) {
    let i = ue.length - 1; while (i >= 0 && ue[i].saetze <= 2) i--;
    if (i >= 0) ue[i].saetze--; else if (ue.length > 2) ue.pop(); else break;
  }
  return { ...v, uebungen: ue };
}
function kurzStarten(v, min) { S.kurzFuer = null; S.dialog = null; starteTraining(kurzVorlage(v, min)); if (S.aktiv) { S.aktiv.kurz = min; sichern(); } }
function kurzKnopf(v) {
  if (!v || v.mobility || kurzSek(v.uebungen) <= 35 * 60) return null;
  return h("button", { type: "button", class: "text-knopf hell klein kurz-knopf", "data-k": "kurz-" + v.id, "aria-label": "Wenig Zeit: kürzer trainieren", "aria-expanded": S.kurzFuer === v.id ? "true" : "false",
    onclick: () => { S.kurzFuer = S.kurzFuer === v.id ? null : v.id; render(); } }, "Kürzer"); // ab 3.187: Wort statt Uhr-Symbol, das verstand man nicht
}
function kurzWahl(v) {
  if (!v || S.kurzFuer !== v.id) return null; const voll = kurzSek(v.uebungen) / 60;
  return h("div", { class: "kurz-wahl", "data-k": "kurz-wahl-" + v.id }, h("span", { class: "klein" }, "Wenig Zeit? Starten mit"),
    [30, 45, 60].filter((m) => m < voll - 5).map((m) => { const k = kurzVorlage(v, m), n = k.uebungen.reduce((a, x) => a + x.saetze, 0);
      return h("button", { type: "button", class: "kurz-chip", "data-k": "kurz-" + m + "-" + v.id, onclick: () => kurzStarten(v, m) }, h("strong", null, m + " min"), h("span", { class: "mini" }, k.uebungen.length + " Übungen, " + n + " Sätze")); }));
}

// Balance (ab 3.72, Vorbild: Jefit „Movement Balance“). Arbeitssätze der letzten 4 Wochen nach Hauptmuskeln: Drücken (Brust, vordere
// Schulter) gegen Ziehen (breiter und oberer Rücken, hintere Schulter), Kniebewegungen (Oberschenkelvorderseite) gegen Hüftbewegungen
// (Oberschenkelrückseite und Gesäß). Faustregel aus der Trainingspraxis (keine harte Studienlage).
// ab 3.242 (Fabian: Knie 3 zu Hüfte 31 hieß „Ausgewogen“): jeder Satz zählt je Zeile nur einmal (Schrägbank war 2× Drücken, Kreuzheben
// 2× Hüfte), Kniebeuge und Beinpresse zählen als Knie, nicht zusätzlich als Hüfte, und das Urteil prüft beide Richtungen.
function balanceDaten() {
  const ab = jetzt() - 28 * TAG, n = { druck: 0, zug: 0, knie: 0, huefte: 0 };
  for (const tr of trainingsNeu()) { if (tr.start < ab) break; if (tr.mobility) continue;
    for (const x of tr.uebungen) { const z = x.saetze.filter(zaehlt).length, g = uebung(x.u).gruppe; if (!z || g === "Dehnen" || g === "Ausdauer") continue;
      const haupt = muskelnVon(x.u).haupt, hat = (...ks) => ks.some((k) => haupt.includes(k));
      if (hat("brust", "sv")) n.druck += z;
      if (hat("lat", "oben", "sh")) n.zug += z;
      if (hat("quad")) n.knie += z; else if (hat("ham", "po")) n.huefte += z; } }
  return [{ k: "oben", links: ["Drücken", n.druck], rechts: ["Ziehen", n.zug] }, { k: "beine", links: ["Knie", n.knie], rechts: ["Hüfte", n.huefte] }];
}
function balanceUrteil(k, a, b) {
  if (a + b < 6) return "Zu wenig Sätze für eine Aussage.";
  if (k === "oben") return b < a * 0.9 ? "Mehr Drücken als Ziehen. Ein, zwei Zugübungen mehr tun den Schultern gut." : a < b * 0.6 ? "Viel mehr Ziehen als Drücken. Ein, zwei Drückübungen mehr gleichen das aus." : "Ausgewogen.";
  return b < a * 0.6 ? "Die Beinrückseite kommt zu kurz. Zum Beispiel Rumänisches Kreuzheben oder Beinbeuger dazu." : a < b * 0.6 ? "Die Oberschenkelvorderseite kommt zu kurz. Zum Beispiel Kniebeugen, Beinpresse oder Beinstrecker dazu." : "Ausgewogen.";
}
function balanceTeil() {
  if (karteAus("balance")) return null; const d = balanceDaten(); if (d.every((z) => z.links[1] + z.rechts[1] < 6)) return null;
  const zeile = (z) => { const a = z.links[1], b = z.rechts[1], sum = a + b || 1, anteil = Math.round((a / sum) * 100);
    const urteil = balanceUrteil(z.k, a, b);
    return h("div", { class: "stapel eng balance-zeile", "data-k": "balance-" + z.k }, h("div", { class: "zeile klein" }, h("span", { class: "dehn" }, z.links[0] + " " + a), h("span", null, b + " " + z.rechts[0])),
      h("div", { class: "balance-balken", role: "img", "aria-label": z.links[0] + " " + a + " Sätze, " + z.rechts[0] + " " + b + " Sätze" }, h("i", { style: "width:" + anteil + "%" })), h("span", { class: "klein leise" }, urteil)); };
  return h("section", { class: "karte stapel", "data-k": "balance" }, h("h2", null, "Balance"), h("p", { class: "klein leise" }, "Arbeitssätze der letzten 4 Wochen. Knie: zum Beispiel Kniebeugen, Beinpresse, Beinstrecker. Hüfte: zum Beispiel Kreuzheben, Beinbeuger, Hip Thrust."), d.filter((z) => z.links[1] + z.rechts[1] >= 6).map(zeile));
}

// Training als Text (ab 3.73, Vorbild: Hevy schickt Trainings an ChatGPT und Claude). „Als Text kopieren“ in der Trainingsansicht und in den
// Einstellungen „Für eine KI kopieren“: die letzten 4 Wochen als lesbarer Text mit einer Bitte um Rückmeldung, zum Einfügen in einen Chat.
function trainingText(trs) {
  return trs.map((tr) => { const d = new Date(tr.start), min = tr.ende > tr.start ? Math.round((tr.ende - tr.start) / 60000) : null;
    const kopf = (tr.name || "Training") + " · " + d.toLocaleDateString(gebiet(), { weekday: "short", day: "numeric", month: "numeric", year: "numeric" }) + (min ? " · " + min + " min" : "") + (tr.leicht ? " · leichte Woche" : "");
    const z = tr.uebungen.map((x) => { const e = standardBereich(x.u).einheit, s = x.saetze.filter((y) => y.ok).map((y) => (y.art === "w" ? "Aufwärmen " : y.art === "d" ? "Drop " : "") + (e === "wdh" ? (y.kg ? (istHilfe(x.u) ? "Hilfe " : "") + kgText(y.kg) + " kg × " : "") + y.wdh : y.wdh + (e === "s" ? " s" : " min")) + (y.rir != null ? " (" + y.rir + " in Reserve)" : y.art === "f" ? " (bis zum Versagen)" : "") + (istRekord(x.u, y) ? " Rekord" : ""));
      return s.length ? "- " + uebung(x.u).name + ": " + s.join(", ") : null; }).filter(Boolean);
    return [kopf, ...z, tr.notiz ? "Notiz: " + tr.notiz : null].filter(Boolean).join("\n"); }).join("\n\n");
}
function textKopieren(text, meldung) {
  const fertig = () => { S.hinweis = meldung; render(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(fertig, () => textFallback(text, meldung)); else textFallback(text, meldung);
}
function textFallback(text, meldung) {
  const f = document.createElement("textarea"); f.value = text; f.setAttribute("readonly", ""); f.style.position = "fixed"; f.style.opacity = "0"; document.body.append(f); f.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} f.remove(); S.hinweis = ok ? meldung : "Kopieren ging nicht. Versuch es in Safari oder Chrome."; render();
}
function kiText() {
  const ab = jetzt() - 28 * TAG, trs = trainingsNeu().filter((tr) => tr.start >= ab && !tr.mobility).slice().reverse(), g = gewichte(), kg = g.length ? g[g.length - 1].kg : null;
  return "Hier sind meine Krafttrainings der letzten 4 Wochen aus meiner App Kraftbuch" + (kg ? " (Körpergewicht etwa " + kgText(kg) + " kg)" : "") + ". Bitte gib mir eine kurze Rückmeldung: Was läuft gut, wo stagniere ich, und was sollte ich in den nächsten Wochen ändern?\n\n" + (trs.length ? trainingText(trs) : "(keine Trainings)");
}
function kiTextTeil() {
  if (!trainingsNeu().length) return null;
  return h("section", { class: "karte stapel", "data-k": "ki-text" }, h("h2", null, "Für eine KI kopieren"),
    h("p", { class: "klein leise" }, "Die letzten 4 Wochen als Text, zum Einfügen in ChatGPT, Claude oder Gemini."),
    h("div", { class: "zeile" }, knopf("Text kopieren", () => textKopieren(kiText(), "Kopiert. Jetzt in einen KI-Chat einfügen."), "ki-text-kopieren", "klein zweit")));
}

// Fertige Vorlagen (ab 3.75, Vorbild: Hevy hat 26 fertige Programme, Strong Beispiel-Routinen). Neben „Neue Vorlage“ klappt „Fertige“ eine
// kleine Bibliothek auf; Antippen legt eine eigene Kopie an, die sich danach frei ändern lässt. Bereiche nach der Standardregel der App.
function bibliothek() {
  const v = (u, saetze, ziel, bis) => ({ u, saetze, ziel, bis });
  return [
    { id: "ganz-a", name: "Ganzkörper A", text: "Für 2 bis 3 Tage pro Woche, im Wechsel mit B", uebungen: [v("kniebeugen", 3), v("bankdruecken", 3), v("lh-rudern", 3), v("seitheben", 2), v("kh-curls", 2), v("crunches", 2)] },
    { id: "ganz-b", name: "Ganzkörper B", text: "Im Wechsel mit A", uebungen: [v("rdl", 3), v("schulterdruecken", 3), v("latziehen", 3), v("ausfall", 2), v("trizeps-kabel", 2), v("beinheben", 2)] },
    { id: "oben", name: "Oberkörper", text: "Oberkörper/Unterkörper, 4 Tage pro Woche", uebungen: [v("bankdruecken", 3), v("kabelrudern", 3), v("kh-schulter", 3), v("latziehen", 3), v("hammercurls", 2), v("trizeps-ueberkopf", 2)] },
    { id: "unten", name: "Unterkörper", text: "Im Wechsel mit Oberkörper", uebungen: [v("kniebeugen", 3), v("rdl", 3), v("beinpresse", 3), v("beinbeuger", 3), v("waden", 3), v("abroller", 2)] },
    { id: "zuhause", name: "Zuhause mit Kurzhanteln", text: "Nur Kurzhanteln und eine Bank", uebungen: [v("goblet", 3), v("kh-bank", 3), v("kh-rudern", 3), v("kh-rdl", 3), v("kh-schulter", 2), v("kh-curls", 2)] },
    { id: "kraft-a", name: "Kraft 5×5 A", text: "Klassisch schwer, 3 Tage pro Woche im Wechsel mit B, jedes Mal etwas mehr", uebungen: [v("kniebeugen", 5, 5, 5), v("bankdruecken", 5, 5, 5), v("lh-rudern", 5, 5, 5)] }, /* ab 3.87 */
    { id: "kraft-b", name: "Kraft 5×5 B", text: "Im Wechsel mit A", uebungen: [v("kniebeugen", 5, 5, 5), v("schulterdruecken", 5, 5, 5), v("kreuzheben", 1, 5, 5)] },
    { id: "arme", name: "Arme und Schultern", text: "Als Zusatztag", uebungen: [v("seitheben", 3), v("reverse-fly", 3), v("kh-curls", 3), v("stirndruecken", 3), v("hammercurls", 2), v("trizeps-kabel", 2)] },
  ];
}
// Bekannte Programme (ab 3.95, aus der Ideenliste, Vorbild: Hevy und Boostcamp bieten fertige Programme): ein Antippen legt alle Tage eines
// Programms als eigene Vorlagen an. Feste Wiederholungen (ziel = bis) steigern über die bestehende Empfehlung: alle Sätze geschafft → mehr Gewicht.
// GZCLP nach Cody Lefever: T1 schwer 5×3, T2 3×10, T3 leicht 3×15. Push/Pull/Beine im Bereich der Standardregel. 5/3/1 bewusst nicht, es rechnet mit Prozenten vom Trainingsmaximum.
function programme() {
  const v = (u, saetze, ziel, bis) => ({ u, saetze, ziel, bis });
  return [
    { id: "ppl", name: "Push / Pull / Beine", text: "3 oder 6 Tage pro Woche, jeder Muskel ein- oder zweimal", tage: [
      { name: "Push", uebungen: [v("bankdruecken", 3), v("kh-schraeg", 3), v("kh-schulter", 3), v("seitheben", 3), v("trizeps-kabel", 3)] },
      { name: "Pull", uebungen: [v("latziehen", 3), v("lh-rudern", 3), v("kabelrudern", 3), v("reverse-fly", 3), v("kh-curls", 3)] },
      { name: "Beine", uebungen: [v("kniebeugen", 3), v("rdl", 3), v("beinpresse", 3), v("beinbeuger", 3), v("waden", 3)] }] },
    { id: "gzclp", name: "GZCLP", text: "4 Tage im Wechsel, 3 bis 4 pro Woche: schwer, mittel, leicht in jedem Training", tage: [
      { name: "GZCLP A1", uebungen: [v("kniebeugen", 5, 3, 3), v("bankdruecken", 3, 10, 10), v("latziehen", 3, 15, 15)] },
      { name: "GZCLP B1", uebungen: [v("schulterdruecken", 5, 3, 3), v("kreuzheben", 3, 10, 10), v("kh-rudern", 3, 15, 15)] },
      { name: "GZCLP A2", uebungen: [v("bankdruecken", 5, 3, 3), v("kniebeugen", 3, 10, 10), v("latziehen", 3, 15, 15)] },
      { name: "GZCLP B2", uebungen: [v("kreuzheben", 5, 3, 3), v("schulterdruecken", 3, 10, 10), v("kh-rudern", 3, 15, 15)] }] },
  ];
}
// ab 3.97: ohne eigenen Plan wird das Programm gleich „Mein Plan“, dann zeigt die Startseite, welcher Tag als Nächstes dran ist (Wechsel A1, B1, A2, B2).
// Mit eigenem Plan nur die Vorlagen, damit der Plan nicht ungefragt ersetzt wird.
function programmNehmen(pr) {
  const alsPlan = !aktiverPlan(), pid = alsPlan ? "plan-" + neueId() : null;
  const ids = pr.tage.map((t, i) => vorlageAnlegen(t, pid ? { id: pid + "-" + (i + 1), plan: pid } : null));
  if (alsPlan) S.db.plan = { id: pid, name: pr.name, t: jetzt(), tage: ids, naechster: 0 };
  S.bibAuf = false; sichern();
  S.hinweis = "„" + pr.name + "“: " + pr.tage.length + " Vorlagen angelegt" + (alsPlan ? ", als dein Plan. Oben steht, welcher Tag dran ist." : " (" + pr.tage.map((t) => t.name).join(", ") + ")."); render();
}
function vorlageAnlegen(b, extra) {
  const id = (extra && extra.id) || neueId(); S.db.vorlagen[id] = { id, name: b.name, ...(extra && extra.plan ? { plan: extra.plan } : {}), t: jetzt(), uebungen: b.uebungen.map((x) => ({ u: x.u, saetze: x.saetze, ziel: x.ziel || standardBereich(x.u).ziel, bis: x.ziel ? x.bis || null : standardBereich(x.u).bis })) };
  return id;
}
function bibliothekNehmen(b) {
  vorlageAnlegen(b);
  S.bibAuf = false; sichern(); S.hinweis = "„" + b.name + "“ ist jetzt bei deinen Vorlagen. Du kannst sie frei ändern."; render();
}
function bibliothekTeil() {
  if (!S.bibAuf) return null;
  return h("section", { class: "karte stapel bibliothek", "data-k": "bibliothek" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Fertige Vorlagen"), h("button", { type: "button", class: "text-knopf klein", "data-k": "bib-zu", onclick: () => { S.bibAuf = false; render(); } }, "Schließen")),
    h("button", { type: "button", class: "bib-zeile", "data-k": "bib-link", onclick: teilenEinfuegen }, h("span", { class: "stapel eng dehn" }, h("strong", null, "Link einfügen"), h("span", { class: "klein leise" }, "Vorlage oder Plan, den dir jemand geschickt hat")), ic("plus")), // ab 3.157
    h("h3", { class: "bib-gruppe" }, "Programme"),
    programme().map((pr) => h("button", { type: "button", class: "bib-zeile", "data-k": "prog-" + pr.id, onclick: () => programmNehmen(pr) },
      h("span", { class: "stapel eng dehn" }, h("strong", null, pr.name), h("span", { class: "klein leise" }, pr.text), h("span", { class: "mini leise" }, pr.tage.length + " Vorlagen: " + pr.tage.map((t) => t.name).join(" · "))), ic("plus"))),
    h("h3", { class: "bib-gruppe" }, "Einzelne Vorlagen"),
    bibliothek().map((b) => h("button", { type: "button", class: "bib-zeile", "data-k": "bib-" + b.id, onclick: () => bibliothekNehmen(b) },
      h("span", { class: "stapel eng dehn" }, h("strong", null, b.name), h("span", { class: "klein leise" }, b.text), h("span", { class: "mini leise" }, b.uebungen.map((x) => uebung(x.u).name).join(" · "))), ic("plus"))));
}

// Alle Bestwerte (ab 3.76, Vorbild: der Reiter „Records“ in Strong). Im Fortschritt eine Karte mit den Übungen, nach geschätztem Maximum
// sortiert: Maximum, schwerstes Gewicht, bester Satz und wann das Maximum erreicht wurde. Erst 5, „Alle zeigen“ klappt auf.
function bestwerteListe() {
  const b = {};
  for (const tr of trainingsNeu()) { if (tr.mobility) continue; for (const x of tr.uebungen) { if (standardBereich(x.u).einheit !== "wdh" || istHilfe(x.u)) continue;
    for (const s of x.saetze) if (zaehlt(s) && s.kg > 0) { const e = e1rm(s.kg, s.wdh), r = b[x.u] || (b[x.u] = { u: x.u, e1rm: 0, kg: 0, satz: null, wann: 0, n: 0 });
      if (e > r.e1rm) { r.e1rm = e; r.wann = tr.start; } if (s.kg > r.kg) r.kg = s.kg; if (!r.satz || s.kg * s.wdh > r.satz.kg * r.satz.wdh) r.satz = { kg: s.kg, wdh: s.wdh }; } } }
  return Object.values(b).sort((a, c) => c.e1rm - a.e1rm);
}
function bestwerteTeil() {
  if (karteAus("bestwerte")) return null; const l = bestwerteListe(); if (l.length < 2) return null; const zeigen = S.bestAlle ? l : l.slice(0, 5);
  return h("section", { class: "karte stapel", "data-k": "bestwerte" }, h("h2", null, "Alle Bestwerte"),
    h("div", { class: "best-kopf mini leise" }, h("span", { class: "dehn" }, "Übung"), h("span", null, "Maximum"), h("span", null, "Bester Satz")),
    zeigen.map((r) => h("button", { type: "button", class: "best-zeile", "data-k": "best-" + r.u, onclick: () => zeige("uebung", { id: r.u }) },
      h("span", { class: "stapel eng dehn" }, h("span", { class: "fett" }, uebung(r.u).name), h("span", { class: "mini leise" }, datumText(r.wann) + " · schwerstes " + gewText(r.u, r.kg))),
      h("strong", { class: "zahl nowrap" }, gewText(r.u, r.e1rm, true)), h("span", { class: "klein zahl" }, satzKurz(r.u, r.satz, true)))),
    l.length > 5 && !S.bestAlle ? h("button", { type: "button", class: "text-knopf klein links", "data-k": "best-alle", onclick: () => { S.bestAlle = true; render(); } }, zwei("Alle " + l.length + " zeigen", "Show all " + l.length)) : null);
}

// ab 3.77 (Fabian: wie bei Strong und Hevy): Zuletzt benutzte Übungen oben in der Übungswahl
function zuletztUebungen(gruppe, n) {
  const raus = [], gesehen = new Set();
  for (const tr of trainingsNeu()) {
    for (const x of tr.uebungen) {
      const u = uebung(x.u); if (!u || u.name === "Unbekannte Übung") continue;
      const haupt = u.v && VARIANTEN[u.v] && VARIANTEN[u.v].length > 1 ? uebung(VARIANTEN[u.v][0]) : u;
      if (gesehen.has(haupt.id) || (gruppe && haupt.gruppe !== gruppe)) continue;
      gesehen.add(haupt.id); raus.push(haupt);
      if (raus.length >= (n || 6)) return raus;
    }
  }
  return raus;
}
// ab 3.163 (als neuer Nutzer durchgespielt: Gerät besetzt, „Übung tauschen“ zeigte nur die ganze Gruppe nach Alphabet): zuerst, was dieselben
// Muskeln trifft. Gleiches Bewegungsmuster aus dem Plan vor gleichen Muskeln, bekannte Übungen vor seltenen; nichts, was schon im Training steht.
function ersatzListe(uid, belegt, anzahl = 5, heim = false) {
  const von = uebung(uid), m = muskelnVon(uid);
  if (!m.haupt.length || von.gruppe === "Ausdauer" || von.gruppe === "Dehnen") return [];
  const familie = (id) => { const u = uebung(id); return variantenVon(u).length ? u.v : id; }, weg = new Set([uid, ...belegt].map(familie));
  const imMuster = (liste) => liste.some((id) => familie(id) === familie(uid));
  const gleich = new Set(Object.values(MUSTER).map((x) => x.flat()).filter(imMuster).flat().map(familie));
  // ab 3.201 daheim: auch Kurzhantel-Varianten, die sich in der Liste hinter einer Kabel- oder Stangenübung verstecken (Fliegende, Curls), je Familie eine
  const da = new Set(), pool = heim ? [...Object.values(UEBUNGEN), ...Object.values(KATALOG).filter((u) => !u.aus)].filter((u) => passtDaheim(u.id)).map(lokal) : alleUebungen();
  return pool.filter((u) => !u.selten && u.gruppe !== "Ausdauer" && u.gruppe !== "Dehnen" && !weg.has(familie(u.id))).map((u) => {
    const c = muskelnVon(u.id), beide = c.haupt.filter((k) => m.haupt.includes(k));
    if (!beide.length || (!gleich.has(familie(u.id)) && !beide.includes(m.haupt[0]))) return null; // ohne gleiches Muster muss der erste Zielmuskel passen (sonst Schulterdrücken für Schrägbankdrücken)
    const punkte = (gleich.has(familie(u.id)) ? 10 : 0) + 6 * beide.length / new Set([...c.haupt, ...m.haupt]).size + c.hilf.filter((k) => m.hilf.includes(k)).length + (UEBUNGEN[u.id] ? 3 : 0);
    return { u, punkte, beide };
  }).filter(Boolean).sort((a, b) => b.punkte - a.punkte).filter((e) => !heim || (!da.has(familie(e.u.id)) && !!da.add(familie(e.u.id)))).slice(0, anzahl);
}
function ersatzTeil(D, zeileVon) {
  if (!D.einzeln || suchForm(D.suche || "")) return [];
  const uebungen = D.plan ? S.planEntwurf && S.planEntwurf.plan.tage[D.tag].uebungen : D.fuer === "tr-tausch" ? S.db.trainings[S.para.id] && S.db.trainings[S.para.id].uebungen : S.aktiv && S.aktiv.uebungen, x = uebungen && uebungen[D.xi];
  if (!x || (D.gruppe && D.gruppe !== uebung(x.u).gruppe)) return [];
  const liste = ersatzListe(x.u, uebungen.map((y) => y.u), 5, nurKurzhanteln(D.plan ? S.planEntwurf.plan.optionen : (aktiverPlan() || {}).optionen)); // ab 3.201
  // ab 3.164: ohne andere Übung (z. B. Wadenheben) sagen, wo das andere Gerät steckt
  if (!liste.length) return variantenVon(uebung(x.u)).length ? [h("p", { class: "klein leise wahl-hinweis", "data-k": "wahl-ersatz-variante" }, "Nur ein anderes Gerät? Wähl es direkt an der Übung bei „Variante“.")] : [];
  return [h("p", { class: "wahl-titel klein leise fett", "data-k": "wahl-ersatz" }, "Passt als Ersatz"),
    ...liste.map((e) => zeileVon(e.u, "e-", e.beide.map((k) => MUSKEL_NAME[k]).join(", ")))];
}

function zuletztTeil(D, zeileVon) {
  if (suchForm(D.suche || "")) return [];
  const da = D.einzeln && D.fuer === "tausch" && S.aktiv ? new Set(S.aktiv.uebungen.map((x) => x.u)) : null;
  const favs = favoritenListe().map(uebung).filter((u) => (!D.gruppe || u.gruppe === D.gruppe) && (!da || !da.has(u.id))).slice(0, 8);
  const liste = zuletztUebungen(D.gruppe, 6).filter((u) => (!da || !da.has(u.id)) && !favs.some((f) => f.id === u.id));
  if (!liste.length && !favs.length) return [];
  return [...(favs.length ? [h("p", { class: "wahl-titel klein leise fett", "data-k": "wahl-favoriten" }, "Favoriten"), ...favs.map((u) => zeileVon(u, "f-"))] : []),
    ...(liste.length ? [h("p", { class: "wahl-titel klein leise fett", "data-k": "wahl-zuletzt" }, "Zuletzt benutzt"), ...liste.map((u) => zeileVon(u, "z-"))] : []),
    h("p", { class: "wahl-titel klein leise fett" }, "Alle Übungen")];
}

// ab 3.78 (Fabian: Startseite ruhiger): von mehreren Hinweiskarten nur die wichtigste zeigen, die nächste kommt nach „Später“ oder Erledigen
function einHinweis(...karten) { return karten.find(Boolean) || null; }

// ab 3.80 (Vorbild Fitbod): Vorschlag für heute. Nimmt Muskeln, die erholt sind und in den letzten 7 Tagen unter dem Richtwert liegen,
// und wählt dafür deine meistgenutzten Übungen (sonst Grundübungen aus der Liste), Mehrgelenkübungen zuerst, 3 Sätze je Übung.
function heuteVorschlag() {
  const muede = new Set(erholung().filter((e) => e.prozent < 85).map((e) => e.k)), n = saetzeProMuskel(jetzt() - 7 * TAG).n;
  const muskeln = ["quad", "brust", "lat", "ham", "po", "oben", "ss", "sh", "bizeps", "trizeps", "waden", "bauch"].filter((k) => !muede.has(k) && RICHTWERT[k] && n[k] < RICHTWERT[k][0])
    .sort((a, b) => n[a] / RICHTWERT[a][0] - n[b] / RICHTWERT[b][0]);
  if (!muskeln.length) return { muskeln: [], ids: [] };
  const oft = {}; for (const tr of trainingsNeu().slice(0, 60)) if (!tr.mobility) for (const x of tr.uebungen) oft[x.u] = (oft[x.u] || 0) + 1;
  const pool = [...new Set([...Object.keys(oft), ...Object.keys(UEBUNGEN)])].filter((id) => { const u = uebung(id), m = muskelnVon(id);
    return u.name !== "Unbekannte Übung" && (!nurKurzhanteln((aktiverPlan() || {}).optionen) || passtDaheim(id)) && !u.selten && !["Dehnen", "Ausdauer"].includes(u.gruppe) && standardBereich(id).einheit === "wdh" && m.haupt.length && !m.haupt.some((k) => muede.has(k)); });
  const ids = [], gedeckt = {}, je = {};
  for (let runde = 0; runde < 2 && ids.length < 5; runde++) for (const k of muskeln) {
    if (ids.length >= 5 || (runde && (gedeckt[k] || 0) >= 2)) continue; if (!runde && gedeckt[k]) continue;
    const id = pool.filter((i) => !ids.includes(i) && muskelnVon(i).haupt.includes(k)).sort((a, b) => (oft[b] || 0) - (oft[a] || 0) || muskelnVon(b).haupt.length - muskelnVon(a).haupt.length || a.localeCompare(b))[0];
    if (!id) continue; ids.push(id); je[id] = k; for (const m of muskelnVon(id).haupt) gedeckt[m] = (gedeckt[m] || 0) + 1;
  }
  ids.sort((a, b) => muskelnVon(b).haupt.length - muskelnVon(a).haupt.length);
  return { muskeln: muskeln.filter((k) => gedeckt[k]), ids, je };
}
function heuteStarten() {
  const V = heuteVorschlag(); if (!V.ids.length) return;
  S.heuteAuf = false;
  starteTraining({ id: null, name: "Vorschlag für heute", uebungen: V.ids.map((u) => ({ u, saetze: 3, ziel: standardBereich(u).ziel, bis: standardBereich(u).bis, pause: null })) });
}
function heuteTeil() {
  if (S.aktiv || karteAus("heute")) return null;
  const knopfEl = h("button", { type: "button", class: "text-knopf heute-knopf", "data-k": "heute-auf", "aria-expanded": S.heuteAuf ? "true" : "false", onclick: () => { S.heuteAuf = !S.heuteAuf; render(); } }, ic("funken"), "Vorschlag für heute");
  if (!S.heuteAuf) return knopfEl;
  return h("div", { class: "stapel eng" }, knopfEl, heuteKarte());
}
function heuteKarte() {
  const V = heuteVorschlag();
  return h("section", { class: "karte stapel eng heute-karte", "data-k": "heute" },
    V.ids.length ? [h("p", { class: "klein leise" }, "Erholt und diese Woche noch unter dem Richtwert: " + V.muskeln.map((k) => MUSKEL_NAME[k]).join(", ") + "."),
      h("ul", { class: "heute-liste" }, V.ids.map((id) => h("li", { class: "zeile", "data-k": "heute-" + id }, daumen(id), h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, uebung(id).name), h("span", { class: "mini leise" }, "3 Sätze · für " + MUSKEL_NAME[V.je[id]])))),
      ),
      knopf("Vorschlag starten", () => { S.dialog = null; heuteStarten(); }, "heute-start", "haupt breit")]
      : h("p", { class: "klein leise" }, "Alle erholten Muskeln haben diese Woche schon genug Sätze. Gönn dir Pause oder mach Mobility."));
}

// ab 3.83 (wie „nach Häufigkeit“ in Strong): Filter „Gemacht“ in der Übungsliste, deine Übungen nach Anzahl Trainings, Varianten zusammengefasst
function gemachtZahlen() {
  const z = {};
  for (const tr of trainingsNeu()) { const da = new Set();
    for (const x of tr.uebungen) { if (!x.saetze.some((s) => s.ok)) continue; const u = uebung(x.u); if (u.name === "Unbekannte Übung") continue;
      const id = u.v && VARIANTEN[u.v] && VARIANTEN[u.v].length > 1 ? VARIANTEN[u.v][0] : u.id; if (da.has(id)) continue; da.add(id);
      const e = z[id] || (z[id] = { n: 0, zuletzt: 0 }); e.n++; e.zuletzt = Math.max(e.zuletzt, tr.start); } }
  return z;
}
function gemachtTreffer(suche, z) {
  const ids = Object.keys(z), w = suchForm(suche).split(" ").filter(Boolean);
  const liste = ids.map(uebung).filter((u) => !w.length || w.every((x) => suchForm(listenName(u) + " " + u.name).includes(x)));
  return liste.sort((a, b) => z[b.id].n - z[a.id].n || z[b.id].zuletzt - z[a.id].zuletzt);
}
function gemachtUnter(e) { return e ? e.fav && !e.n ? "noch nicht trainiert" : e.n + "× trainiert · zuletzt " + datumText(e.zuletzt) : ""; }

// ab 3.84: Satz kurz als Text ohne „0 × 8“ bei Körpergewicht; Sekunden und Minuten mit Einheit
function satzKurz(uid, s, eng) {
  const e = standardBereich(uid).einheit, x = eng ? "×" : " × ", w = () => kgText(gewZahl(uid, s.kg)), lb = istLb(uid) && !eng ? " lb" : ""; // kurz (eng) wie bei kg ohne Einheit // ab 3.167 in der Einheit der Übung
  if (istHilfe(uid) && s.kg && e === "wdh") return "Hilfe " + gewText(uid, s.kg) + x + s.wdh;
  if (e === "s") return (s.kg ? gewText(uid, s.kg) + x : "") + s.wdh + " s";
  if (e === "min") return s.wdh + " min";
  if (!s.kg) return s.wdh + " Wdh.";
  return (uebung(uid).geraet === "kg" ? "+" : "") + w() + lb + x + s.wdh;
}

// ab 3.88 (wie in Hevy und Strong): Rückgängig nach Satz löschen, Übung entfernen und Training löschen. Der Hinweis unten bleibt 6 Sekunden.
function rueckMerken(text, fn) { S.rueck = fn; S.hinweis = [text]; }
function rueckgaengig() { const fn = S.rueck; S.rueck = null; S.hinweis = null; if (fn) fn(); render(); }
// ab 3.220 (Dauerauftrag): Gelöschtes aus S.db[feld] mit einem Tipp zurück. marke: Felder, die neben { weg, t } im Gelöschten bleiben.
// Rückgängig legt die alte Fassung mit neuerer Zeit wieder hin. So gewinnt sie auch dann, wenn das Löschen schon online oder auf anderen Geräten ist.
function wegMitRueck(feld, id, marke, text, danach) {
  const alt = S.db[feld][id]; if (!alt) return; const kopie = JSON.parse(JSON.stringify(alt));
  S.db[feld][id] = { id, ...marke, t: jetzt(), weg: true };
  rueckMerken(text, () => { const w = S.db[feld][id]; if (w && !w.weg) return; const x = { ...kopie, t: Math.max(jetzt(), ((w && w.t) || 0) + 1) }; S.db[feld][id] = x; if (danach) danach(x); sichern(); });
}
// Vorlage: eine entfernte Übung zurück (ganze Liste, damit auch Supersätze wieder stimmen)
function vorlageMerken(v, text) {
  const vorher = JSON.stringify(v.uebungen), id = v.id;
  rueckMerken(text, () => { const w = S.db.vorlagen[id]; if (w && !w.weg) { w.uebungen = JSON.parse(vorher); w.t = Math.max(jetzt(), (w.t || 0) + 1); sichern(); } });
}
// Beim selben Plan gewinnt im Abgleich immer das Beenden (11-abgleich.js, Regel 4). Zurück kommt er darum als neu angelegter Plan mit denselben Tagen.
function planBeenden() {
  const P = aktiverPlan(); if (!P) return; const kopie = JSON.parse(JSON.stringify(P));
  S.db.plan = { id: P.id, weg: true, t: jetzt() };
  rueckMerken("Plan beendet.", () => {
    const w = S.db.plan; if (!w || !w.weg || w.id !== kopie.id) return; const pid = "plan-" + neueId();
    for (const id of kopie.tage) { const v = S.db.vorlagen[id]; if (v && !v.weg && v.plan === kopie.id) { v.plan = pid; v.t = Math.max(jetzt(), (v.t || 0) + 1); } }
    S.db.plan = { ...kopie, id: pid, t: jetzt(), seit: jetzt() }; sichern();
  });
  sichern(); render();
}
function aktivMerken(text) {
  if (!S.aktiv) return; const id = S.aktiv.id, vorher = JSON.stringify({ uebungen: S.aktiv.uebungen, stoppuhr: S.aktiv.stoppuhr || null, letzter: S.aktiv.letzter });
  rueckMerken(text, () => { if (S.aktiv && S.aktiv.id === id) { Object.assign(S.aktiv, JSON.parse(vorher)); sichern(); } }); // ab 3.217 mit Stoppuhr, sonst zeigte sie nach dem Zurücknehmen auf den falschen Satz
}
function trainingMerken(id) {
  const alt = S.db.trainings[id]; if (!alt) return; const kopie = JSON.parse(JSON.stringify(alt)), plan = aktiverPlan(), pid = plan && plan.id, dran = plan && plan.naechster;
  rueckMerken("Training gelöscht.", () => { S.db.trainings[id] = { ...kopie, t: jetzt() }; const P = aktiverPlan(); if (P && P.id === pid && P.naechster !== dran) { P.naechster = dran; P.t = jetzt(); } sichern("t-" + monatVon(kopie.start)); zeige("tr", { id }); });
}

// ab 3.91 (Fabian: „bringt das anklicken von RiR etwas?“): sofortige Rückmeldung, was die Angabe bewirkt

/* ab 3.94 (Fabian, 11.12.: „Ja, mit Foto an die KI“): Nährwerte einer Mahlzeit schätzen.
   Das Foto geht verkleinert (640 px, JPEG) an die eigene KI (Schritt „essen“ in ki/kern.mjs, seit 3.255 Cloudflare, Ersatz Groq).
   ab 3.282: Es kommt eine Zutatenliste mit Gramm zurück (auch ohne Foto, nur aus der Beschreibung). Ändert man eine Menge, rechnet die Summe sofort mit.
   Die Zahlen landen in den Feldern des Blatts und lassen sich vor dem Speichern ändern. Gespeichert in e.makros mit quelle "ki", die Zutaten nicht. */
function kiBildKlein(url) {
  return new Promise((ok, nein) => { const i = new Image(); i.onerror = () => nein(new Error("Bild")); i.onload = () => {
    const f = Math.min(1, 640 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(i.naturalWidth * f)); c.height = Math.max(1, Math.round(i.naturalHeight * f));
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
    ok(c.toDataURL("image/jpeg", 0.72)); }; i.src = url; });
}
async function essenKiSchaetzen(D) {
  if (!S.nutzer || D.kiLaeuft) return;
  if (!D.bild && String(D.notiz || "").trim().length < 3) { D.kiFehler = "Schreib zuerst auf, was es gab."; return render(); }
  if (!kiDarf(() => essenKiSchaetzen(D), true)) return; // ab 3.147
  D.kiLaeuft = true; D.kiFehler = null; render();
  try {
    const bild = D.bild ? await kiBildKlein(D.bild) : "", token = await S.nutzer.getIdToken();
    const r = await fetch(KI_URL, { signal: kiFrist(), method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ was: "essen", bild, notiz: String(D.notiz || "").slice(0, 300), sprache: S.db.einst.sprache === "en" ? "en" : "de" }) });
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) throw { meldung: (j && j.meldung) || "Die KI ist gerade nicht erreichbar." };
    if (j.essen === false) D.kiFehler = bild ? "Auf dem Foto erkennt die KI kein Essen." : "Darin erkennt die KI kein Essen.";
    else {
      essenPortionVergessen(D); D.eiweiss = String(j.eiweiss); D.kcal = String(j.kcal); D.kh = String(j.kohlenhydrate); D.fett = String(j.fett); D.kiQuelle = true;
      D.ki = { name: j.name || "", sicher: j.sicher || "mittel", hinweis: j.hinweis || "", zutaten: (Array.isArray(j.zutaten) ? j.zutaten : []).map((z) => ({ ...z })) };
      if (!String(D.notiz || "").trim() && j.name) D.notiz = j.name;
    }
  } catch (e) { D.kiFehler = (e && e.meldung) || "Keine Verbindung zur KI. Bist du online?"; }
  D.kiLaeuft = false; render();
}
// ab 3.282: Zutaten der Schätzung. Die Anzeige rechnet die gewählte Portion mit; wer eine Menge ändert, legt sie damit fest.
function zutatKcal(z, f) { return Math.round((Math.round(z.g * f) * z.kcal100) / 100); }
function zutatAendern(D, i, wert) {
  essenPortionVergessen(D);
  document.querySelectorAll('[data-k^="essen-portion-"]').forEach((b) => b.setAttribute("aria-pressed", b.getAttribute("data-k") === "essen-portion-1" ? "true" : "false"));
  const g = zahl(wert), liste = D.ki.zutaten; liste[i].g = g > 0 ? Math.min(Math.round(g), 2000) : 0;
  const summe = (k, max) => String(Math.min(max, Math.round(liste.reduce((s, z) => s + (z.g * z[k]) / 100, 0))));
  D.kcal = summe("kcal100", 5000); D.eiweiss = summe("eiweiss100", 400); D.kh = summe("kh100", 600); D.fett = summe("fett100", 400);
  for (const k of ["kcal", "eiweiss", "kh", "fett"]) { const f = document.querySelector('[data-k="essen-' + k + '"]'); if (f) f.value = D[k]; }
  const t = document.querySelector('[data-k="zutat-kcal-' + i + '"]'); if (t) t.textContent = zutatKcal(liste[i], 1) + " kcal";
}
function zutatenTeil(D) {
  const liste = (D.ki && D.ki.zutaten) || []; if (!liste.length) return null;
  const f = D.portion || 1;
  return h("div", { class: "stapel eng", "data-k": "essen-zutaten" }, liste.map((z, i) => {
    const feld = h("input", { class: "zahl-eingabe", inputmode: "numeric", "data-k": "zutat-g-" + i, "aria-label": z.name + " in Gramm", onfocus: (e) => e.target.select(), oninput: (e) => zutatAendern(D, i, e.target.value) });
    feld.value = String(Math.round(z.g * f));
    return h("div", { class: "zutat" }, h("span", { class: "zutat-name", translate: "no" }, z.name), feld, h("span", { class: "klein leise" }, "g"),
      h("span", { class: "zutat-kcal klein leise zahl", "data-k": "zutat-kcal-" + i }, zutatKcal(z, f) + " kcal"));
  }));
}
function essenKiTeil(D) { // ab 3.230: die Felder auch ohne Foto, wenn es schon Werte gibt (vorher ließen sich Kalorien dann nicht ändern)
  if (D.kcal == null && D.id && S.db.essen[D.id] && S.db.essen[D.id].makros) { const m = S.db.essen[D.id].makros; D.kcal = m.kcal != null ? String(m.kcal) : ""; D.kh = m.kohlenhydrate != null ? String(m.kohlenhydrate) : ""; D.fett = m.fett != null ? String(m.fett) : ""; }
  const zahlFeld = (key, titel, einheit) => { const f = h("input", { class: "zahl-eingabe", inputmode: "numeric", "data-k": "essen-" + key, "aria-label": titel + " in " + einheit, placeholder: einheit, oninput: (e) => { D[key] = e.target.value; essenPortionVergessen(D); } }); f.value = D[key] || "";
    return h("label", { class: "stapel eng makro-feld" }, h("span", { class: "mini leise" }, titel), f); };
  const zeigt = D.ki || [D.kcal, D.kh, D.fett].some((x) => x != null && String(x).trim() !== "");
  if (!D.bild && !zeigt && !S.nutzer) return null;
  return h("div", { class: "stapel eng", "data-k": "essen-ki" },
    !S.nutzer ? (D.bild ? h("p", { class: "mini leise", "data-k": "essen-ki-anmelden" }, "Im Profil anmelden, dann schätzt die KI Kalorien und Eiweiß aus dem Foto.") : null)
      : knopf([ic("funken"), D.kiLaeuft ? (D.bild ? "Die KI schaut sich das Foto an …" : "Die KI rechnet …") : D.ki ? "Noch einmal schätzen" : "Nährwerte mit KI schätzen"], () => essenKiSchaetzen(D), "essen-ki-los", "zweit breit" + (D.kiLaeuft ? " laedt" : "")),
    D.kiFehler ? h("p", { class: "klein fehler", role: "status", "data-k": "essen-ki-fehler" }, D.kiFehler) : null,
    D.ki ? h("p", { class: "klein", role: "status", "data-k": "essen-ki-ergebnis", translate: "no" }, h("span", { class: "fett" }, D.ki.name || "Geschätzt"),
      " · Sicherheit " + D.ki.sicher + (D.ki.hinweis ? ". " + D.ki.hinweis : "")) : null,
    zutatenTeil(D),
    zeigt ? h("div", { class: "makro-felder" }, zahlFeld("kcal", "Kalorien", "kcal"), zahlFeld("kh", "Kohlenhydrate", "g"), zahlFeld("fett", "Fett", "g")) : null,
    D.ki ? h("p", { class: "mini leise" }, D.ki.zutaten.length ? "Stimmt eine Menge nicht? Ändere die Gramm." : "Nur eine Schätzung. Ändere die Zahlen ruhig.") : null);
}
function makrosUebernehmen(e, D) {
  if (D.kcal == null && !D.kiQuelle) return;
  const z = {}; let leer = 0;
  for (const [k, key, max] of [["kcal", "kcal", 5000], ["kohlenhydrate", "kh", 600], ["fett", "fett", 400]]) {
    const roh = String(D[key] == null ? "" : D[key]).trim(), n = Math.round(zahl(roh));
    if (!roh) leer++; else if (n >= 0 && n <= max) z[k] = n;
  }
  const m = { ...(e.makros || {}) }; delete m.kcal; delete m.kohlenhydrate; delete m.fett; Object.assign(m, z);
  if (D.kiQuelle) m.quelle = "ki";
  const werte = Object.keys(m).filter((k) => k !== "quelle" && k !== "t");
  if (werte.length) { m.t = jetzt(); if (!m.quelle) m.quelle = "hand"; e.makros = m; } else delete e.makros;
}

// Tagessumme im Essens-Tagebuch (ab 3.96, Folge der KI-Makros 3.94): Kalorien, Eiweiß, Kohlenhydrate und Fett des Tages unter der Überschrift,
// sobald mindestens eine Mahlzeit Kalorien hat. „etwa“, wenn nicht alle Mahlzeiten des Tages Werte haben.
function tagSumme(liste) {
  const z = { kcal: 0, eiweiss: 0, kohlenhydrate: 0, fett: 0, mit: 0 };
  for (const e of liste) { const m = e.makros; if (!m || !(m.kcal > 0)) continue; z.mit++; for (const k of ["kcal", "eiweiss", "kohlenhydrate", "fett"]) if (m[k] > 0) z[k] += m[k]; }
  return z;
}
function tagSummeTeil(liste, tag) {
  const z = tagSumme(liste); if (!z.mit) return null;
  return h("p", { class: "klein leise", "data-k": "essen-summe-" + tag }, (z.mit < liste.length ? "etwa " : "") + z.kcal.toLocaleString(gebiet()) + " kcal · " + z.eiweiss + " g Eiweiß · " + z.kohlenhydrate + " g Kohlenhydrate · " + z.fett + " g Fett");
}

// Eindeutige Farben der Vorlagen (ab 3.98, Fabian: „die Farben sind unterschiedlich bei Training“, Ganzkörper C und Ganzkörper hatten beide Gelb):
// in der Reihenfolge der Startseite (Plan zuerst, dann nach Name) bekommt jede Vorlage ihre gewählte Farbe, wenn sie noch frei ist, sonst die nächste freie.
// Erst ab mehr als 6 Vorlagen wiederholen sich Farben. Zwischengespeichert, bis sich die Vorlagen ändern.
function vorlagenFarben() {
  const liste = lebend(S.db.vorlagen).sort((a, b) => (a.plan ? 0 : 1) - (b.plan ? 0 : 1) || String(a.name).localeCompare(String(b.name), "de"));
  const schluessel = liste.map((v) => v.id + ":" + (v.farbe || "")).join("|"); if (S.farbenCache && S.farbenCache.k === schluessel) return S.farbenCache.m;
  const m = {}, frei = () => [1, 2, 3, 4, 5, 6].filter((f) => !Object.values(m).includes(f));
  for (const v of liste) { const wunsch = v.farbe || (Array.from(String(v.id)).reduce((a, c) => a + c.charCodeAt(0), 0) % 6) + 1, f = frei();
    m[v.id] = !f.length ? wunsch : f.includes(wunsch) ? wunsch : f[0]; }
  S.farbenCache = { k: schluessel, m }; return m;
}

// ab 3.130 (Nachtschicht; Nutzerkritik an Hevy: „kein Weiter beim Eintragen“): Leiste direkt über der Zahlentastatur. „Weiter“ springt von kg zu
// Wiederholungen und zum nächsten offenen Satz, „Satz fertig“ hakt ab, ohne die Tastatur erst zu schließen. Sichtbar nur, solange ein Satzfeld den Fokus hat (stil.css).
function tastFeld() { const el = document.activeElement; return el && el.matches && el.matches(".satz input.zahl-eingabe") ? el : null; }
function tastLeiste() {
  const knopfT = (text, klasse, k, was) => h("button", { type: "button", class: "knopf " + klasse, "data-k": k, ontouchend: (e) => { e.preventDefault(); was(); }, /* am Handy: ohne Klick-Nachbildung, der Fokus bleibt im Feld und die Tastatur offen */ onmousedown: (e) => e.preventDefault(), onclick: was }, text);
  return h("div", { class: "tast-leiste", "data-k": "tast-leiste" }, h("p", { class: "tast-platten klein leise zahl", "data-k": "tast-platten" }, plattenZeile(tastFeld())), knopfT("Weiter", "zweit", "tast-weiter", tastWeiter), knopfT([ic("haken"), "Satz fertig"], "haupt", "tast-fertig", tastFertig));
}
// ab 3.140 (Nachtschicht; Alpha Progression zeigt die Scheiben direkt beim Eintragen): beim kg-Feld einer Lang- oder SZ-Hantel steht über der Tastatur, was auf jede Seite gehört.
function plattenZeile(el) {
  const m = el && /^kg-(\d+)-\d+$/.exec(el.getAttribute("data-k") || ""), x = m && S.aktiv && S.aktiv.uebungen[+m[1]], g = x && uebung(x.u).geraet;
  const kg = x && zahl(el.value || el.placeholder);
  const sch = hatStange(g) && kg > 0 ? scheibenFuer(istLb(x.u) ? lbZuKg(kg) : kg, g, x.u) : null; // Feld und Platzhalter stehen in der Einheit der Übung
  if (!sch) return "";
  const e = " " + sch.einheit;
  if (!sch.seite.length && !sch.rest) return "Nur die Stange (" + kgText(sch.stange) + e + ")";
  return "Pro Seite: " + (sch.seite.map(kgText).join(" + ") || "nichts") + e + (sch.rest ? " · " + kgText(sch.rest) + e + " gehen nicht auf" : "");
}
for (const art of ["focusin", "input"]) document.addEventListener(art, (e) => {
  const p = document.querySelector(".tast-platten"); if (p && e.target.matches && e.target.matches(".satz input.zahl-eingabe")) p.textContent = plattenZeile(e.target);
});
function tastWeiter() {
  const el = tastFeld(); if (!el) return;
  const alle = [...document.querySelectorAll(".satz:not(.ok) input.zahl-eingabe")], n = alle[alle.indexOf(el) + 1];
  if (n && rahmenEl) fokusRuhig(n); else if (n) { n.focus(); n.scrollIntoView({ block: "nearest" }); } else el.blur();
}
function tastFertig() {
  const el = tastFeld(); if (!el) return;
  const m = /^(?:kg|wdh)-(\d+)-(\d+)$/.exec(el.getAttribute("data-k") || ""); el.blur(); if (!m) return;
  const x = S.aktiv && S.aktiv.uebungen[+m[1]], s = x && x.saetze[+m[2]]; if (s && !s.ok) satzAbhaken(+m[1], +m[2]);
}

// ab 3.135 (Nachtschicht; Wunsch bei Strong: Verlauf je Wiederholungsbereich): das schwerste Gewicht je Wiederholungszahl, nur zum Nachsehen.
function jeWdhTeil(uid, ort) {
  const best = {};
  for (const tr of trainingsNeu()) for (const x of tr.uebungen) if (x.u === uid && (ort === undefined || ortVon(x) === ort)) for (const s of x.saetze) {
    const n = Math.round(s.wdh); if (zaehlt(s) && (s.kg > 0 || istHilfe(uid)) && n >= 1 && n <= 20 && (!best[n] || (istHilfe(uid) ? s.kg < best[n].kg : s.kg > best[n].kg))) best[n] = { kg: s.kg, wdh: n, wann: tr.start };
  }
  const l = Object.values(best).sort((a, b) => a.wdh - b.wdh); if (l.length < 2 || standardBereich(uid).einheit !== "wdh") return null;
  return h("section", { class: "karte stapel", "data-k": "je-wdh" }, h("button", { type: "button", class: "zeile je-wdh-auf", "data-k": "je-wdh-auf", "aria-expanded": S.jeWdhAuf ? "true" : "false", onclick: () => { S.jeWdhAuf = !S.jeWdhAuf; render(); } },
    h("span", { class: "stapel eng dehn" }, h("span", { class: "fett" }, istHilfe(uid) ? "Wenigste Hilfe je Wiederholung" : "Rekorde je Wiederholung")), ic("rechts")),
    S.jeWdhAuf ? l.map((r) => h("div", { class: "zeile je-wdh-zeile", "data-k": "je-wdh-" + r.wdh }, h("span", { class: "fett dehn" }, r.wdh + (r.wdh === 1 ? " Wiederholung" : " Wiederholungen")), h("span", { class: "klein leise" }, datumText(r.wann)), h("strong", { class: "zahl" }, satzKurz(uid, r)))) : null);
}

// ab 3.209: Abhaken und die Frage nach der Reserve zeichnen die Seite neu. Der angetippte Satz bleibt dabei unter dem Finger stehen (vorher sprang die
// Seite um bis zu 650 Pixel: die fertige Übung klappt ein, die Frage beim Satz davor verschwindet). Danach rückt sie nur dann weiter, wenn der nächste
// offene Satz unter den Leisten liegt, also ohne Wischen erreichbar ist.
function satzHalten(xi, si, tun) {
  const zeile = () => document.querySelector('[data-k="satz-' + xi + "-" + si + '"]'), vor = zeile(), oben = vor && vor.getBoundingClientRect().top;
  tun();
  const nach = zeile(); if (vor && nach) rollen(nach.getBoundingClientRect().top - oben);
}
// Der nächste offene Satz nach diesem: im Supersatz beim Partner, sonst in derselben Übung, dann in den Übungen darunter.
function satzDanach(xi, si) {
  const a = S.aktiv.uebungen, x = a[xi], offen = (j, ab = 0) => { const k = a[j] ? a[j].saetze.findIndex((s, i) => i >= ab && !s.ok) : -1; return k < 0 ? null : { xi: j, si: k }; };
  const dann = x && x.saetze[si + 1]; if (dann && !dann.ok && dann.art === "d") return { xi, si: si + 1 }; // ab 3.217: Dropsatz sofort
  if (x && x.saetze[si] && x.saetze[si].art === "w") { const w = offen(xi, si + 1); if (w) return w; } // Aufwärmsätze am Stück
  if (x && x.ss) { const g = a.map((y, j) => j).filter((j) => a[j].ss === x.ss), reihe = [...g.filter((j) => j > xi), ...g.filter((j) => j <= xi)]; for (const j of reihe) { const n = offen(j); if (n) return n; } }
  let n = offen(xi, si + 1); for (let j = xi + 1; !n && j < a.length; j++) n = offen(j); return n;
}
function weiterSichtbar(xi, si) {
  let finger = false; const abbruch = () => { finger = true; aufraeumen(); };
  const eingaben = ["touchstart", "pointerdown", "wheel", "keydown"];
  function aufraeumen() { for (const art of eingaben) window.removeEventListener(art, abbruch, true); }
  for (const art of eingaben) window.addEventListener(art, abbruch, { capture: true, passive: true, once: true });
  const ruecken = () => {
    if (finger || S.dialog || !trainingOffen()) return;
    const el = (k) => document.querySelector('[data-k="' + k + '"]'), hier = el("satz-" + xi + "-" + si) || el("ue-" + xi), unten = document.querySelector(".unten"); if (!hier || !unten) return;
    const kopf = document.querySelector(".training-kopf"), oben = (kopf ? Math.max(0, kopf.getBoundingClientRect().bottom) : 0) + 8, frei = unten.getBoundingClientRect().top - 12;
    if (hier.classList.contains("zu-zeile")) { // ab 3.275: die eben fertige Übung ist eingeklappt, dann steht ihre Zeile oben und darunter die nächste
      const o = hier.getBoundingClientRect().top, n2 = satzDanach(xi, si), s2 = n2 && el("satz-" + n2.xi + "-" + n2.si);
      if (o < oben || (s2 && s2.getBoundingClientRect().bottom > frei)) rollen(o - oben, document.documentElement.classList.contains("bewegt") ? "smooth" : "auto");
      return;
    }
    const r = hier.getBoundingClientRect(), n = S.aktiv.uebungen[xi] && S.aktiv.uebungen[xi].saetze[si] && S.aktiv.uebungen[xi].saetze[si].ok ? satzDanach(xi, si) : null;
    const ziel = n && el("satz-" + n.xi + "-" + n.si), z = ziel && ziel.getBoundingClientRect();
    let dy = 0;
    if (z && z.top < oben) dy = z.top - oben; // Supersatz: zurück zum Partner darüber
    else {
      const bis = Math.max(r.bottom, z ? z.bottom : 0);
      if (bis > frei) {
        // neue Übung: ihre Karte von oben zeigen, sonst nur so weit wie nötig (der nächste Haken sitzt dann immer an derselben Stelle)
        const fertigMit = n && n.xi !== xi && !hier.querySelector(".reserve");
        dy = fertigMit ? el("ue-" + n.xi).getBoundingClientRect().top - oben : bis - frei;
        // der eben abgehakte Satz und die Frage dazu bleiben sichtbar; auf kleinen Bildschirmen geht zur neuen Übung der nächste Satz vor
        const halt = Math.max(0, r.top - oben); if (dy > halt) dy = fertigMit && z.bottom - halt > frei ? Math.min(dy, z.bottom - frei) : halt;
      }
    }
    if (Math.abs(dy) > 2) rollen(dy, document.documentElement.classList.contains("bewegt") ? "smooth" : "auto");
  };
  requestAnimationFrame(() => requestAnimationFrame(ruecken));
  setTimeout(() => { ruecken(); aufraeumen(); }, 700); // Pausenleiste und Tastatur ändern die Höhe noch
}

// ab 3.110 (Fabian: Strong-Import legte englische Übungen ohne Bilder an): beim Start und nach dem Abgleich alle „eigen-imp-…“-Übungen
// auf die passende deutsche Übung umziehen. Sätze und Verlauf bleiben, nur die Kennung in Trainings, Vorlagen, Plan, Notizen und im laufenden Training wechselt.
function importReparatur() {
  if (!Object.keys(KATALOG).length) return 0; const weg = {};
  for (const e of Object.values(S.db.uebungen)) if (e && !e.weg && !e.bleibt && !e.zu && /^eigen-imp-/.test(e.id)) { const neu = strongName(e.name) || importSicher(e.name); if (neu && !/^eigen-/.test(neu)) weg[e.id] = neu; } /* ab 3.177: nur sichere Treffer */
  if (!Object.keys(weg).length) return 0;
  const tausch = (o) => { let n = 0; if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { if (typeof o[i] === "string" && weg[o[i]]) { o[i] = weg[o[i]]; n++; } else if (o[i] && typeof o[i] === "object") n += tausch(o[i]); } return n; }
    for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === "string" && weg[v]) { o[k] = weg[v]; n++; } else if (v && typeof v === "object") n += tausch(v);
      if (weg[k] && !(weg[k] in o)) { o[weg[k]] = o[k]; delete o[k]; n++; } } return n; };
  for (const tr of Object.values(S.db.trainings)) if (tr && tausch(tr)) { tr.t = jetzt(); S.offen.add("t-" + monatVon(tr.start)); }
  for (const k of ["vorlagen", "notizen"]) for (const x of Object.values(S.db[k] || {})) if (x && tausch(x)) x.t = jetzt();
  if (S.db.plan && tausch(S.db.plan)) S.db.plan.t = jetzt(); if (S.aktiv) tausch(S.aktiv); if (S.db.notizen) tausch(S.db.notizen);
  for (const e of Object.values(S.db.uebungen)) if (e && weg[e.zu]) { e.zu = weg[e.zu]; e.t = jetzt(); } // ab 3.186
  for (const id in weg) S.db.uebungen[id] = { id, weg: true, t: jetzt() };
  S.offen.add("stamm"); sichern(); return Object.keys(weg).length;
}

// ab 3.111 (Fabian: „Wenn man lange auf eine Übung drückt, sollen alle Übungen klein werden wie bei Strong und man schiebt sie an die Stelle“):
// Langdruck auf den Kopf einer Übungskarte öffnet eine kompakte Liste (Bild und Name), die gedrückte Übung hängt am Finger, Loslassen übernimmt die Reihenfolge.
function sortierWarten(e, xi) {
  if (S.aktiv == null || S.aktiv.uebungen.length < 2 || (e.pointerType === "mouse" && e.button !== 0) || e.target.closest("button:not(.link):not(.daumen-knopf):not(.fertig-auf), input, textarea, a")) return; /* ab 3.265: Langdruck auf dem Bild sortiert weiter */
  const x0 = e.clientX, y0 = e.clientY, id = e.pointerId; let fertig = false;
  const weg = () => { fertig = true; clearTimeout(t); document.removeEventListener("pointermove", bew); document.removeEventListener("pointerup", weg); document.removeEventListener("pointercancel", weg); };
  const bew = (ev) => { if (ev.pointerId === id && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 9) weg(); };
  const t = setTimeout(() => { if (fertig) return; weg(); sortierListe(xi, x0, y0, id); }, 450);
  document.addEventListener("pointermove", bew); document.addEventListener("pointerup", weg); document.addEventListener("pointercancel", weg);
}
function sortierListe(von, x0, y0, id) {
  const A = S.aktiv; if (!A || document.querySelector(".sortier")) return;
  try { navigator.vibrate && navigator.vibrate(18); } catch (f) {}
  const n = A.uebungen.length, zeilen = A.uebungen.map((x, i) => { const u = uebung(x.u);
    return h("div", { class: "sortier-zeile" + (i === von ? " hebt" : ""), "data-k": "sortier-" + i }, daumen(x.u), h("span", { class: "dehn sortier-name" }, u.name, h("span", { class: "klein leise" }, " · " + x.saetze.length + (x.saetze.length === 1 ? " Satz" : " Sätze") + (x.ss ? " · Supersatz" : ""))), ic("griff")); });
  const liste = h("div", { class: "sortier-liste", "data-k": "sortier-liste" }, zeilen), bl = h("div", { class: "sortier", "data-k": "sortier", role: "dialog", "aria-label": "Übungen verschieben" },
    h("p", { class: "klein leise mitte" }, "Halte die Übung und ziehe sie an die gewünschte Stelle. Loslassen übernimmt."), liste);
  document.body.appendChild(bl);
  const z0 = zeilen[0], schritt = zeilen.length > 1 ? zeilen[1].offsetTop - z0.offsetTop : z0.offsetHeight, rand = z0.offsetTop;
  bl.scrollTop = Math.max(0, zeilen[von].offsetTop - bl.clientHeight / 2 + schritt / 2); const s0 = bl.scrollTop, r0 = zeilen[von].getBoundingClientRect(), c0 = r0.top + r0.height / 2; let y = y0, ziel = von, lauf = 0;
  const setzen = () => { const dy = y - c0 + (bl.scrollTop - s0); /* die Zeile springt unter den Finger */ zeilen[von].style.transform = "translateY(" + dy + "px) scale(1.02)";
    ziel = Math.max(0, Math.min(n - 1, Math.round((zeilen[von].offsetTop - rand + dy) / schritt)));
    zeilen.forEach((z, j) => { if (j !== von) z.style.transform = von < ziel && j > von && j <= ziel ? "translateY(" + -schritt + "px)" : ziel < von && j >= ziel && j < von ? "translateY(" + schritt + "px)" : ""; }); };
  const rolle = () => { const r = bl.getBoundingClientRect(), d = y < r.top + 70 ? -10 : y > r.bottom - 70 ? 10 : 0; if (d) { bl.scrollTop += d; setzen(); } lauf = requestAnimationFrame(rolle); };
  const bew = (ev) => { y = ev.clientY; setzen(); }, halt = (ev) => ev.preventDefault();
  const ende = (ev) => { cancelAnimationFrame(lauf); document.removeEventListener("pointermove", bew); document.removeEventListener("pointerup", ende); document.removeEventListener("pointercancel", ende); document.removeEventListener("touchmove", halt);
    const klick = (c) => { c.stopPropagation(); c.preventDefault(); }; document.addEventListener("click", klick, true); setTimeout(() => document.removeEventListener("click", klick, true), 0);
    bl.remove(); if (ev.type !== "pointercancel" && ziel !== von && S.aktiv === A && mitZeigern(() => umstellen(A.uebungen, von, ziel))) { S.rirFrage = null; sichern(); render();
      setTimeout(() => { const el = document.querySelector('[data-k="ue-' + ziel + '"]'); if (el) { el.scrollIntoView({ block: "center" }); el.classList.remove("zeigen"); void el.offsetWidth; el.classList.add("zeigen"); } }); } };
  document.addEventListener("pointermove", bew); document.addEventListener("pointerup", ende); document.addEventListener("pointercancel", ende); document.addEventListener("touchmove", halt, { passive: false });
  setzen(); lauf = requestAnimationFrame(rolle);
}

// ab 3.115 (Nachtschicht 16.12., Vorbild Strong und Hevy): Ein beendetes Training lässt sich nachträglich bearbeiten (Tippfehler bei kg oder Wdh,
// vergessener Satz, falsches Datum). „Training bearbeiten“ in der Trainingsansicht schaltet S.trEdit auf die Kennung des Trainings; die Sätze werden dann
// zu Eingabefeldern. Jede Eingabe speichert sofort (tr.t neu, damit der Abgleich die neuere Fassung nimmt); wechselt der Monat, gehen beide Monate hoch.
function trEditSpeichern(tr, alterMonat) {
  tr.t = jetzt(); const m = monatVon(tr.start); sichern("t-" + m);
  if (alterMonat && alterMonat !== m && S.nutzer) { S.offen.add("t-" + alterMonat); offenMerken(); }
}
function trEditRueck(tr, text) {
  const vorher = JSON.parse(JSON.stringify(tr.uebungen)), id = tr.id;
  rueckMerken(text, () => { const t = S.db.trainings[id]; if (t) { t.uebungen = vorher; trEditSpeichern(t); } });
}
function trEditZeit(tr, d, z) {
  const neu = new Date(d + "T" + (z || "12:00")).getTime(); if (!isFinite(neu) || neu > jetzt()) return false;
  const alt = monatVon(tr.start), delta = neu - tr.start; tr.start = neu; if (tr.ende != null) tr.ende += delta; trEditSpeichern(tr, alt); return true;
}
function trEditSatz(tr, x, xi, s, si) {
  const e = standardBereich(x.u).einheit, ohneKg = e === "min", p = (n) => String(n).padStart(2, "0");
  const feld = (art, label, einheit) => {
    const el = h("input", { class: "zahl-eingabe", inputmode: art === "kg" ? "decimal" : "numeric", "data-k": "edit-" + art + "-" + xi + "-" + si, "aria-label": label + " Satz " + (si + 1), value: s[art] == null ? "" : String(s[art]).replace(".", ","), placeholder: einheit,
      oninput: (ev) => { const n = zahl(ev.target.value), gut = art === "kg" ? n >= 0 || ev.target.value.trim() === "" : n > 0; ev.target.setAttribute("aria-invalid", gut ? "false" : "true");
        if (!gut) return; s[art] = art === "kg" && !(n >= 0) ? 0 : n; trEditSpeichern(tr); },
      onfocus: (ev) => { const f = ev.target; setTimeout(() => { try { f.setSelectionRange(0, f.value.length); } catch (x2) { /* ältere Browser */ } }, 0); } });
    return h("label", { class: "edit-feld" }, el, h("span", { class: "leise klein" }, einheit));
  };
  return h("div", { class: "satz-edit", "data-k": "edit-satz-" + xi + "-" + si },
    h("button", { type: "button", class: "satz-nr art-" + (s.art || "n") + (ART_KURZ[s.art] ? " wort" : ""), "data-k": "edit-art-" + xi + "-" + si, title: ART_NAME[s.art || "n"] + " (tippen zum Ändern)", "aria-label": "Satz " + (si + 1) + ", " + ART_NAME[s.art || "n"] + ", Art ändern",
      onclick: () => { const f = ["n", "w", "d", "f"]; s.art = f[(f.indexOf(s.art || "n") + 1) % f.length]; trEditSpeichern(tr); render(); } }, satzZeichen(x, si)),
    ohneKg ? h("span", { class: "kein-kg", "aria-hidden": "true" }) : feld("kg", "Gewicht", "kg"), feld("wdh", ohneKg ? "Minuten" : e === "s" ? "Sekunden" : "Wiederholungen", ohneKg ? "min" : e === "s" ? "s" : "Wdh"),
    h("button", { type: "button", class: "edit-weg", "data-k": "edit-satz-weg-" + xi + "-" + si, "aria-label": "Satz " + (si + 1) + " löschen",
      onclick: () => { if (tr.uebungen.length === 1 && x.saetze.length === 1) { S.hinweis = "Der letzte Satz bleibt. Zum Entfernen das ganze Training löschen."; return render(); }
        trEditRueck(tr, "Satz gelöscht."); x.saetze.splice(si, 1); if (!x.saetze.length) tr.uebungen.splice(xi, 1); trEditSpeichern(tr); render(); } }, ic("x")));
}
function trainingBearbeiten(tr) {
  const p = (n) => String(n).padStart(2, "0"), d = new Date(tr.start), heute = new Date();
  const datum = h("input", { type: "date", class: "zahl-eingabe edit-datum", "data-k": "edit-datum", "aria-label": "Datum", value: d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()), max: heute.getFullYear() + "-" + p(heute.getMonth() + 1) + "-" + p(heute.getDate()) });
  const zeit = h("input", { type: "time", class: "zahl-eingabe edit-zeit", "data-k": "edit-zeit", "aria-label": "Uhrzeit", value: p(d.getHours()) + ":" + p(d.getMinutes()) });
  const zeitNeu = () => { if (!trEditZeit(tr, datum.value, zeit.value)) { S.hinweis = "Datum oder Uhrzeit passt nicht (nicht in der Zukunft)."; } render(); };
  datum.onchange = zeitNeu; zeit.onchange = zeitNeu;
  return [h("section", { class: "karte stapel eng edit-kopf", "data-k": "edit-kopf" }, h("h2", null, "Training bearbeiten"), h("input", { class: "suche edit-name", "data-k": "edit-name", "aria-label": "Name des Trainings", maxlength: 40, value: nameZeigen(tr.name), oninput: (e) => { const n = e.target.value.trim(); if (n) { tr.name = n.slice(0, 40); trEditSpeichern(tr); } } }), h("p", { class: "leise mini" }, "Jede Änderung ist sofort gespeichert. Auf die Satznummer tippen wechselt die Satzart."),
      h("div", { class: "zeile umbruch" }, h("label", { class: "edit-feld dehn" }, h("span", { class: "leise klein" }, "Datum"), datum), h("label", { class: "edit-feld" }, h("span", { class: "leise klein" }, "Uhrzeit"), zeit))),
    tr.uebungen.map((x, xi) => h("article", { class: "karte stapel", "data-k": "edit-ue-" + xi },
      h("h3", null, uebung(x.u).name),
      h("div", { class: "zeile umbruch" }, h("button", { type: "button", class: "text-knopf klein dehn links", "data-k": "edit-ue-tausch-" + xi, onclick: () => { S.dialog = { art: "wahl", fuer: "tr-tausch", xi, gew: [], gruppe: uebung(x.u).gruppe, einzeln: true }; render(); } }, "Andere Übung"),
        h("button", { type: "button", class: "text-knopf rot klein", "data-k": "edit-ue-weg-" + xi, onclick: () => { if (tr.uebungen.length === 1) { S.hinweis = "Die letzte Übung bleibt. Zum Entfernen das ganze Training löschen."; return render(); }
          trEditRueck(tr, uebung(x.u).name + " entfernt."); tr.uebungen.splice(xi, 1); trEditSpeichern(tr); render(); } }, "Übung entfernen")),
      x.saetze.map((s, si) => trEditSatz(tr, x, xi, s, si)),
      knopf([ic("plus"), "Satz"], () => { const l = x.saetze[x.saetze.length - 1] || {}; x.saetze.push({ kg: l.kg == null ? null : l.kg, wdh: l.wdh == null ? 8 : l.wdh, art: "n", ok: true }); trEditSpeichern(tr); render(); }, "edit-satz-dazu-" + xi, "zweit breit"))),
    knopf([ic("plus"), "Übung hinzufügen"], () => { S.dialog = { art: "wahl", fuer: "tr-edit", gew: [] }; render(); }, "edit-ue-dazu", "zweit breit")];
}
// ab 3.244: Sätze standen bei der falschen Übung: im Verlauf auf die richtige legen. Die Sätze bleiben, nur auf Wunsch, mit „Rückgängig“.
function trEditTauschen(xi, u) {
  const tr = S.db.trainings[S.para.id], x = tr && tr.uebungen[xi]; if (!x || x.u === u) return;
  trEditRueck(tr, "Übung geändert."); x.u = u; delete x.von; delete x.ort; trEditSpeichern(tr);
}
// ab 3.245 (Fabian): alle Sätze einer Übung (genau diese Variante) auf einmal aus dem Verlauf nehmen. Nur abgeschlossene Trainings, nie das laufende.
// Trainings ohne weitere Übung werden ganz gelöscht. „geleert“ merkt sich die Änderung, damit eine ältere Sicherung sie zurückholen kann.
const trainingsMit = (uid) => trainingsNeu().filter((tr) => tr.uebungen.some((x) => x.u === uid));
function loeschUmfang(uid) {
  const l = trainingsMit(uid);
  return { trainings: l.length, saetze: l.reduce((a, tr) => a + tr.uebungen.reduce((b, x) => b + (x.u === uid ? x.saetze.length : 0), 0), 0), ganz: l.filter((tr) => tr.uebungen.every((x) => x.u === uid)).length };
}
const satzWort = (n) => (n === 1 ? zwei("1 Satz", "1 set") : zwei(n + " Sätze", n + " sets"));
const trainingWort = (n) => (n === 1 ? zwei("1 Training", "1 workout") : zwei(n + " Trainings", n + " workouts"));
function alleSaetzeLoeschen(uid) {
  const u = loeschUmfang(uid), betroffen = trainingsMit(uid); S.dialog = null; if (!betroffen.length) return render();
  const kopien = JSON.parse(JSON.stringify(betroffen)), neuer = (e) => Math.max(jetzt(), ((e && e.t) || 0) + 1);
  for (const tr of betroffen) {
    const rest = tr.uebungen.filter((x) => x.u !== uid), t = neuer(tr);
    if (rest.length) { ssAufraeumen(rest); S.db.trainings[tr.id] = { ...tr, uebungen: rest, t, geleert: t }; } else S.db.trainings[tr.id] = { id: tr.id, weg: true, t, start: tr.start };
    S.offen.add("t-" + monatVon(tr.start));
  }
  sichern();
  const ganz = u.ganz ? " " + (u.ganz === 1 ? zwei("1 Training hatte nur diese Übung und ist ganz weg.", "1 workout had only this exercise and is gone completely.") : zwei(u.ganz + " Trainings hatten nur diese Übung und sind ganz weg.", u.ganz + " workouts had only this exercise and are gone completely.")) : "";
  rueckMerken(satzWort(u.saetze) + zwei(" gelöscht.", " deleted.") + ganz, () => { for (const k of kopien) { S.db.trainings[k.id] = { ...k, t: neuer(S.db.trainings[k.id]) }; S.offen.add("t-" + monatVon(k.start)); } sichern(); });
  render();
}
function trEditUebungenDazu(ids) {
  const tr = S.db.trainings[S.para.id]; if (!tr) return;
  for (const u of ids) tr.uebungen.push({ u, ziel: standardBereich(u).ziel, bis: standardBereich(u).bis, pause: null, saetze: [{ kg: null, wdh: standardBereich(u).ziel || 8, art: "n", ok: true }] });
  trEditSpeichern(tr);
}

// ab 3.115: Training nachtragen (vergessen aufzuzeichnen): Verlauf › „Training nachtragen“ wählt Übungen, legt ein Training für gestern 18 Uhr an
// (Sätze vom letzten Mal vorbelegt, sonst 3 × 8) und öffnet es im Bearbeiten-Modus mit Namensfeld, Datum und Uhrzeit.
function trNachtragen(ids) {
  const d = new Date(); d.setDate(d.getDate() - 1); d.setHours(18, 0, 0, 0); const start = d.getTime(), id = neueId();
  const uebungen = ids.map((u) => { const l = letzteMit(u), sb = standardBereich(u), alt = l ? l.x.saetze.filter(zaehlt) : [];
    return { u, ziel: sb.ziel, bis: sb.bis, pause: null, saetze: (alt.length ? alt.slice(0, 4) : [0, 1, 2]).map((s) => ({ kg: s && s.kg != null ? s.kg : null, wdh: s && s.wdh ? s.wdh : (sb.ziel || 8), art: "n", ok: true })) }; });
  if (!uebungen.length) return;
  S.db.trainings[id] = { id, name: "Nachgetragenes Training", start, ende: start + 3600e3, t: jetzt(), nachgetragen: true, uebungen };
  S.trEdit = id; sichern("t-" + monatVon(start)); zeige("tr", { id });
}

// ab 3.115 (Nachtschicht): Favoriten. Stern neben der Muskelgruppe in der Übungsansicht (`einst.fav = { übungId: true }`, geht per Konto mit),
// in der Übungsliste der Filter „Favoriten“ (nur sichtbar, wenn es welche gibt) und in der Übungswahl stehen Favoriten oben bei „Zuletzt benutzt“.
function favoritenListe() { const f = (S.db && S.db.einst && S.db.einst.fav) || {}; return Object.keys(f).filter((id) => f[id] && !istUmgezogen(id) && uebung(id).name !== "Unbekannte Übung"); }
function favoritenZahlen() {
  const z = {}, g = gemachtZahlen(); for (const id of favoritenListe()) { const k = (uebung(id).v && VARIANTEN[uebung(id).v] && VARIANTEN[uebung(id).v].length > 1 ? VARIANTEN[uebung(id).v][0] : id); z[id] = { fav: true, n: (g[k] || g[id] || {}).n || 0, zuletzt: (g[k] || g[id] || {}).zuletzt || 0 }; }
  return z;
}
function favKnopf(id) {
  const an = !!((S.db.einst.fav || {})[id]);
  return h("button", { type: "button", class: "symbol-knopf fav-knopf" + (an ? " an" : ""), "data-k": "fav-" + id, "aria-pressed": an ? "true" : "false", "aria-label": "Favorit", title: an ? "Aus Favoriten entfernen" : "Zu Favoriten",
    onclick: () => { const f = { ...(S.db.einst.fav || {}) }; if (an) delete f[id]; else f[id] = true; S.db.einst.fav = f; S.db.einst.t = jetzt(); sichern(); render(); } }, ic("stern"));
}

// ab 3.117: Vorlage duplizieren (zum Abwandeln, z. B. Push A → Push B). Kopie ohne Planzugehörigkeit, Name + „(Kopie)“.
function vorlageDuplizieren(v) {
  const id = neueId(), kopie = JSON.parse(JSON.stringify(v)); kopie.id = id; kopie.name = (v.name + " (Kopie)").slice(0, 40); kopie.t = jetzt(); delete kopie.plan; delete kopie.basis; delete kopie.weg;
  S.db.vorlagen[id] = kopie; sichern(); S.hinweis = "Kopie angelegt."; zeige("vorlage", { id });
}

// ab 3.119 (Nachtschicht, Vorbild JEFIT): optionale Plus-/Minus-Knöpfe unter dem Gewicht (Einstellungen › „Plus- und Minus-Knöpfe“, `einst.plusMinus`).
// Schritt = Gewichtssprung der Übung (`gewichtsSchritt`); Ausgangswert ist das Feld, sonst der Vorschlag. In Pfund-Übungen ändert er das Pfundfeld um 5 lb.
function gewichtSchritte(x, xi, s, si, v) {
  const lb = istLb(x.u), u = uebung(x.u), schritt = lb ? (eigenerSchritt(x.u) ? kgZuLb(eigenerSchritt(x.u)) : 5) : gewichtsSchritt(u.geraet, x.u) || 2.5;
  const aendern = (r) => {
    const kg0 = s.kg != null && s.kg !== "" ? zahl(s.kg) : v.kg != null ? zahl(v.kg) : 0, anz0 = lb ? kgZuLb(isFinite(kg0) ? kg0 : 0) : (isFinite(kg0) ? kg0 : 0);
    const neu = Math.max(0, Math.round((anz0 + r * schritt) * 100) / 100); s.kg = lb ? String(lbZuKg(neu)) : String(neu);
    if (s.wdh == null || s.wdh === "") { const w = vorschlag(x, si).wdh; if (w > 0) s.wdh = String(w); }
    sichern(); render();
  };
  return h("div", { class: "gewicht-schritte", "data-k": "schritte-" + xi + "-" + si },
    h("button", { type: "button", class: "schritt-knopf", "data-k": "minus-" + xi + "-" + si, "aria-label": "Gewicht um " + kgText(schritt) + (lb ? " lb" : " kg") + " verringern", onclick: () => aendern(-1) }, "− " + kgText(schritt)),
    h("button", { type: "button", class: "schritt-knopf", "data-k": "plus-" + xi + "-" + si, "aria-label": "Gewicht um " + kgText(schritt) + (lb ? " lb" : " kg") + " erhöhen", onclick: () => aendern(1) }, "+ " + kgText(schritt)));
}

// ab 3.120 (Nachtschicht, Vorbild Hevy „Ordner“): Vorlagen in Ordnern. Feld `ordner` (Text) an der Vorlage, im Vorlagen-Editor unter dem Namen.
// Auf der Startseite stehen Vorlagen ohne Ordner wie bisher, darunter je Ordner eine aufklappbare Zeile (`S.ordnerZu`: zugeklappt). Ohne Ordner ändert sich nichts.
function ordnerFeld(v, aend) {
  const namen = [...new Set(Object.values(S.db.vorlagen).filter((x) => x && !x.weg && x.ordner).map((x) => x.ordner))];
  const liste = h("datalist", { id: "ordner-liste" }, namen.map((n) => h("option", { value: n })));
  return h("label", { class: "ordner-feld" }, h("span", { class: "klein leise" }, "Ordner"),
    h("input", { class: "suche", list: "ordner-liste", maxlength: 30, "data-k": "vorlage-ordner", placeholder: "z. B. Push-Pull-Beine", "aria-label": "Ordner der Vorlage", value: v.ordner || "",
      oninput: (e) => { const t = e.target.value.trim().slice(0, 30); if (t) v.ordner = t; else delete v.ordner; aend(); } }), liste);
}
function vorlagenGruppiert(vorlagen) {
  const frei = vorlagen.filter((v) => !v.ordner), ordner = {};
  for (const v of vorlagen) if (v.ordner) (ordner[v.ordner] = ordner[v.ordner] || []).push(v);
  const namen = Object.keys(ordner).sort((a, b) => a.localeCompare(b, "de"));
  if (!namen.length) return h("div", { class: "raster" }, vorlagen.map(vorlageKachel));
  S.ordnerZu = S.ordnerZu || {};
  return h("div", { class: "stapel", "data-k": "vorlagen-ordner" },
    frei.length ? h("div", { class: "raster" }, frei.map(vorlageKachel)) : null,
    namen.map((n) => { const zu = !!S.ordnerZu[n];
      return h("section", { class: "stapel", "data-k": "ordner-" + n },
        h("button", { type: "button", class: "ordner-kopf", "data-k": "ordner-kopf-" + n, "aria-expanded": zu ? "false" : "true", onclick: () => { S.ordnerZu[n] = !zu; render(); } },
          h("span", { class: "fett dehn" }, n), h("span", { class: "klein leise" }, ordner[n].length + (ordner[n].length === 1 ? " Vorlage" : " Vorlagen")), ic(zu ? "rechts" : "hoch")),
        zu ? null : h("div", { class: "raster" }, ordner[n].map(vorlageKachel))); }));
}
// ab 3.121 (Kopf des laufenden Trainings): erledigte Sätze und bewegtes Gewicht zum Mitverfolgen, erst ab dem ersten erledigten Satz
function liveSumme(A) { let n = 0; for (const x of A.uebungen) for (const s of x.saetze) if (zaehlt(s)) n++; if (!n) return ""; const kg = volumen(A); return " · " + n + (n === 1 ? " Satz" : " Sätze") + (kg > 0 ? " · " + (kg >= 10000 ? (kg / 1000).toFixed(1).replace(".", ",") + " t" : Math.round(kg).toLocaleString(gebiet()) + " kg") : ""); }
