/* ---------- Einstieg (ab 3.150): der erste Tag im Kraftbuch und das erste Mal mit einer Übung ----------
   Anlass: Vergleich mit Hevy, Strong, Alpha Progression und Fitbod (doku/ideen.md). Hevy setzt voraus, dass man Plan und Gewichte schon kennt,
   Anfänger bleiben dort allein. Im Kraftbuch war das Gewichtsfeld beim ersten Mal leer, und ein Haken speicherte still einen Satz ohne Gewicht. */

// Übungen, bei denen ein Satz ohne Gewicht keinen Sinn ergibt (Körpergewicht, Bänder und Sonstiges dürfen leer bleiben)
const MIT_GEWICHT = new Set(["lh", "sm", "sz", "kh", "kb", "ma", "ka"]);
const brauchtGewicht = (uid) => MIT_GEWICHT.has(uebung(uid).geraet) && standardBereich(uid).einheit === "wdh";
// Das letzte Training je Übung und Gym mit eingetragenem Gewicht, in einem Durchgang gesammelt und behalten, bis sich die Trainings ändern
let letzteGewichte = { liste: null, ohne: null, map: null };
function gewichteJe(ohne) {
  const liste = trainingsNeu(); if (letzteGewichte.liste === liste && letzteGewichte.ohne === ohne) return letzteGewichte.map;
  const map = new Map();
  liste.forEach((tr, nr) => { if (tr.id !== ohne) for (const x of tr.uebungen) {
    // Sätze ohne Gewicht (bis 3.149 möglich) zählen nicht als Vorgeschichte, eine eingetragene 0 schon
    const mit = x.saetze.filter((s) => zaehlt(s) && s.kg != null); if (!mit.length) continue; const best = Math.max(...mit.map((s) => e1rm(s.kg, s.wdh)));
    const orte = map.get(x.u) || new Map(); if (!orte.has(ortVon(x))) orte.set(ortVon(x), { nr, best }); map.set(x.u, orte); } });
  letzteGewichte = { liste, ohne, map }; return map;
}
const erstesMal = (uid, ohne) => { const o = gewichteJe(ohne).get(uid); return brauchtGewicht(uid) && !(o && o.has(ortAktuell(uid))); };
// Vorsichtiges Startgewicht: zuerst aus einer Variante, die man schon trainiert hat, sonst die leere Stange oder leichte Hanteln.
// Maschinen und Kabel sind je Gerät verschieden übersetzt, dort nennt das Kraftbuch keine Zahl. Die Werte sind absichtlich zu leicht statt zu schwer,
// die Reserve-Frage nach dem ersten Satz holt den Rest auf (vorschlag in 20-training.js).
// Kurzhantel zu Stange wird 1:1 gerechnet, weil manche je Hantel und manche beide zusammen eintragen.
function startUmrechnung(von, nach) {
  const stange = (g) => g === "lh" || g === "sm" || g === "sz", hand = (g) => g === "kh" || g === "kb";
  if (stange(von) && stange(nach)) return 1;
  if (stange(von) && hand(nach)) return 0.4;
  if (hand(von) && (hand(nach) || stange(nach))) return 1;
  return 0;
}
function startGewicht(x, ohne) {
  if (!erstesMal(x.u, ohne)) return null;
  if (istHilfe(x.u)) return { kg: null, art: "hilfe" };
  const u = uebung(x.u), g = u.geraet, m = gewichteJe(ohne), wdh = x.ziel || standardBereich(x.u).ziel; let quelle = null;
  for (const y of [u, ...variantenVon(u).filter((z) => z.id !== u.id && !istHilfe(z.id))]) { const f = startUmrechnung(y.geraet, g), orte = f && m.get(y.id); if (!orte) continue;
    for (const e of orte.values()) if (e.best > 0 && (!quelle || e.nr < quelle.nr)) quelle = { nr: e.nr, kg: (e.best * f * (y.id === u.id ? 0.9 : 0.8)) / (1 + (wdh + 3) / 30), name: y.name }; }
  if (quelle) { let kg = naechstesGewicht(quelle.kg, g, 0, x.u); if (kg > quelle.kg) kg = naechstesGewicht(quelle.kg, g, -1, x.u);
    return { kg: Math.max(kg, gewichtsSchritt(g, x.u)), art: "variante", name: quelle.name }; }
  const k = KATALOG[x.u], verbund = k ? k.art === "v" : GRUND.has(x.u), haupt = muskelnVon(x.u).haupt;
  if ((g === "sz" || ((g === "lh" || g === "sm") && verbund)) && stangeVon(g, x.u) > 0) return { kg: stangeVon(g, x.u), art: "stange" };
  if (g === "kh") return { kg: Math.max(gewichtsSchritt(g, x.u), naechstesGewicht(verbund ? (haupt[0] === "sv" ? 5 : 7.5) : haupt.some((h) => h === "ss" || h === "sh") ? 2.5 : 5, g, 0, x.u)), art: "hantel" };
  return { kg: null, art: "gefuehl" };
}
// Eine Zeile über den Sätzen, bis der erste Arbeitssatz abgehakt ist
function erstesMalZeile(x, xi) {
  if (x.saetze.some((s) => s.ok && s.art !== "w")) return null;
  const sg = startGewicht(x, S.aktiv.id); if (!sg) return null;
  const kg = sg.kg ? (istLb(x.u) ? kgText(kgZuLb(sg.kg)) + "\u00a0lb" : kgText(sg.kg) + "\u00a0kg") : "", ziel = x.ziel || standardBereich(x.u).ziel;
  const text = sg.art === "variante" ? "Erstes Mal hier: " + kg + " als Start, gerechnet aus „" + sg.name + "“."
    : sg.art === "stange" ? "Erstes Mal: Fang mit der leeren Stange an (" + kg + ")."
    : sg.art === "hantel" ? "Erstes Mal: Fang leicht an, etwa " + kg + " je Hantel."
    : sg.art === "hilfe" ? "Erstes Mal: Nimm so viel Hilfe, dass du " + ziel + " saubere Wiederholungen schaffst. Weniger Hilfe heißt stärker."
    : "Erstes Mal: Nimm ein Gewicht, das du " + ziel + "-mal sauber schaffst.";
  const mehr = xi === 0 && !trainingsNeu().length && S.db.einst.reserve !== false ? " Nach jedem Satz fragt das Kraftbuch, wie viel noch ging, und passt das Gewicht an." : "";
  return h("p", { class: "erstes-mal klein", "data-k": "erstes-mal-" + xi }, text + mehr);
}
// ab 3.165: Neue entdecken die Aufwärmsätze sonst zufällig. Ein Satz bei der ersten großen Übung, in den ersten drei Trainings, solange es keinen gibt.
function aufwaermZeile(x, xi) {
  const A = S.aktiv;
  if (A.mobility || A.leicht || trainingsNeu().length >= 3 || x.saetze.some((s) => s.ok)) return null;
  if (A.uebungen.findIndex((y) => grosseGrundUebung(y.u)) !== xi || A.uebungen.some((y) => y.saetze.some((s) => s.art === "w"))) return null;
  return h("p", { class: "klein leise", "data-k": "aufwaerm-tipp" }, "Aufwärmen: über die drei Punkte oben." + (S.db.einst.aufwaermAuto !== false ? " Ab 30 kg macht das Kraftbuch das künftig selbst." : ""));
}
// Haken ohne Gewicht: Satz bleibt offen und das Feld ist gleich bereit zum Tippen
function gewichtFehlt(xi, si) {
  S.hinweis = "Trag erst das Gewicht ein (ohne Gewicht: 0), dann zählt der Satz."; render();
  const f = document.querySelector('[data-k="kg-' + xi + "-" + si + '"]'); if (f) f.focus();
}

// ab 3.200: Die App startet auf Deutsch. Ist das Handy anders eingestellt, steht beim ersten Öffnen ein Knopf für Englisch da (vorher nur im Profil unter
// „Sprache und Aussehen“, auf Deutsch kaum zu finden). Bewusst kein stilles Umstellen: Die Sprache wandert mit dem Konto auf alle Geräte.
const englischKnopf = () => ((S.db.einst.sprache || "de") === "de" && !/^de\b/i.test(navigator.language || "de")
  ? h("button", { type: "button", class: "text-knopf links", "data-k": "start-englisch", translate: "no", lang: "en", onclick: () => { document.documentElement.lang = "en"; S.db.einst.sprache = "en"; S.db.einst.t = jetzt(); sichern(); render(); } }, "Show in English") : null);

// Startseite, solange es weder Training noch Plan gibt: eine Frage, ein klarer Hauptknopf, die anderen Wege als Zeilen
const ganzNeu = () => !trainingsNeu().length && !aktiverPlan();
function einstiegKarte() {
  const zeile = (k, titel, text, klick) => h("button", { type: "button", class: "zeile einst-zeile", "data-k": k, onclick: klick },
    h("span", { class: "stapel eng dehn" }, h("span", { class: "fett" }, titel), h("span", { class: "klein leise" }, text)), ic("rechts"));
  return h("section", { class: "karte stapel einstieg", "data-k": "einstieg" }, h("h2", null, "Womit willst du anfangen?"),
    h("p", { class: "leise" }, "Trag deine Sätze ein, das Kraftbuch sagt dir, wann du mehr Gewicht nehmen kannst. Den Plan dazu stellt es dir nach zwei Fragen zusammen, ohne Anmeldung."),
    englischKnopf(),
    knopf("Plan erstellen", () => zeige("plan"), "plan-erstellen", "haupt breit"),
    h("div", { class: "einstieg-wege" },
      zeile("start-leer", "Leeres Training starten", "Du suchst die Übungen selbst aus", () => starteTraining(null)),
      zeile("einstieg-import", "Von Strong oder Hevy wechseln", "Deine bisherigen Trainings kommen mit", () => { zeige("mehr", { teil: "daten" }); const z = document.querySelector('[data-k="import-csv"]'); if (z) z.scrollIntoView({ block: "center" }); }),
      zeile("einstieg-link", "Ich habe einen Link bekommen", "Plan oder Vorlage von jemandem übernehmen", teilenEinfuegen),
      ichVorab() ? null : zeile("einstieg-anmelden", "Ich habe schon ein Konto", "Im Profil anmelden, dann sind deine Trainings wieder da", () => zeige("profil"))));
}
Object.assign(window.__kb, { startGewicht, erstesMal, passtDaheim, ersatzListe }); // für die Tests (40-start.js läuft vor dieser Datei)
