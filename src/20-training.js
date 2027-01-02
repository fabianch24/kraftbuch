/* ---------- Training: starten, Sätze eintragen, Pause, beenden ---------- */
const ART = { n: "", w: "A", d: "D", f: "V" }; // normal, Aufwärmen, Drop, bis zum Versagen
const ART_NAME = { n: "Normaler Satz", w: "Aufwärmsatz", d: "Dropsatz", f: "Bis zum Versagen" };
/* ab 3.270 (Fabian hasst Zeilenumbrüche): die Satzart steht als Wort an der Stelle der Nummer statt als Schild darunter.
   Gezählt werden nur Arbeitssätze, wie bei den Pausen („Satz 1“ ist der erste nach dem Aufwärmen). */
const ART_KURZ = { w: "W", d: "Drop", f: "Max" };
const satzZahl = (x, si) => x.saetze.slice(0, si + 1).filter((y) => y.art !== "w").length;
const satzZeichen = (x, si) => ART_KURZ[x.saetze[si].art] || String(satzZahl(x, si));
function neuerSatz() { return { kg: null, wdh: null, art: "n", ok: false }; }
// Bildschirm während des Trainings anlassen (ab 3.1): Ist das iPhone gesperrt, pausiert iOS die Web-App, dann kommt der Pausenton erst beim Entsperren
let wachSperre = null;
async function wachHalten() {
  try {
    const soll = !!S.aktiv && S.db.einst.wach !== false && document.visibilityState === "visible";
    if (soll && !wachSperre && navigator.wakeLock) { wachSperre = await navigator.wakeLock.request("screen"); wachSperre.addEventListener("release", () => { wachSperre = null; }); }
    else if (!soll && wachSperre) { const w = wachSperre; wachSperre = null; await w.release(); }
  } catch (e) { wachSperre = null; }
}
/* ab 3.158: Pause je Satz. Im Training steht sie am Satz (`s.pause`, Sekunden), in der Vorlage als Liste je Arbeitssatz (`pausen`) und je
   Aufwärmsatz (`wpausen`); leer oder null heißt: Pause der Übung. */
const PAUSEN = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
const pausenListe = (saetze, warm) => saetze.filter((s) => (s.art === "w") === warm).map((s) => s.pause || null);
const pausenKurz = (l) => { l = [...(l || [])]; while (l.length && !l[l.length - 1]) l.pop(); return l.length ? l : null; };
function pausenFelder(saetze) { const a = pausenKurz(pausenListe(saetze, false)), w = pausenKurz(pausenListe(saetze, true)); return { ...(a ? { pausen: a } : {}), ...(w ? { wpausen: w } : {}) }; }
function pausenSetzen(saetze, v) {
  let a = 0, w = 0;
  for (const s of saetze) { const p = s.art === "w" ? (v.wpausen || [])[w++] : (v.pausen || [])[a++]; if (p) s.pause = p; }
}
const pausenText = (v) => [...(v.pausen || []).map((p, i) => p && "Satz " + (i + 1) + ": " + uhr(p)), ...(v.wpausen || []).map((p, i) => p && "Aufwärmsatz " + (i + 1) + ": " + uhr(p))].filter(Boolean).join(", ");
/* ab 3.232: Dropsätze gehören zur Vorlage. `drop` nennt die Stellen unter den Arbeitssätzen (0 = erster); `saetze` zählt sie weiter mit,
   damit ältere Versionen dieselbe Satzzahl zeigen und das Feld nur überlesen. */
const dropListe = (saetze) => saetze.filter((s) => s.art !== "w").reduce((l, s, i) => (s.art === "d" ? [...l, i] : l), []);
const dropVon = (p) => (p.drop || []).filter((i) => i < (p.saetze || 3));
const dropFeld = (saetze) => { const d = dropListe(saetze); return d.length ? { drop: d } : {}; };
function dropSetzen(saetze, v) { const arbeit = saetze.filter((s) => s.art !== "w"); for (const i of v.drop || []) if (arbeit[i]) arbeit[i].art = "d"; }
const satzZahlText = (n, d) => (d.length ? n - d.length + " + " + d.length + " Drop" : String(n));
// Pause nach einem Satz; im Supersatz zählt die längste eigene Pause dieser Runde, sonst die längste Übungspause der Gruppe
function satzPause(gruppe, x, si) {
  // ab 3.217: dieselbe Runde zählt nach Arbeitssätzen, ein Aufwärmsatz nur bei einer Übung verschob sie sonst
  const warm = x.saetze[si].art === "w", nr = x.saetze.slice(0, si).filter((s) => (s.art === "w") === warm).length;
  const eigene = (warm ? [x] : gruppe).map((y) => { const s = y.saetze.filter((z) => (z.art === "w") === warm)[nr]; return s && s.pause; }).filter(Boolean);
  return Math.max(...(eigene.length ? eigene : gruppe.map(pauseVon)));
}
function starteTraining(vorlage) {
  if (S.aktiv) return trainingOeffnen();
  const t = jetzt();
  if (S.tabPos) delete S.tabPos["training:aktiv"]; // neues Training beginnt oben
  if (S.hinweis === "Dein Plan steht.") S.hinweis = null; // ab 3.281.1: lag sonst über „Fertig“ im Training
  S.trNotizAuf = null; // ab 3.44: Notiz zum Training beginnt zu
  S.aktiv = { id: neueId(), name: vorlage ? vorlage.name : nameNachZeit(t), start: t, vorlage: vorlage ? vorlage.id : null, mobility: (vorlage && vorlage.mobility) || undefined, je: 1,
    uebungen: vorlage ? vorlage.uebungen.map((x, vi) => ({ u: x.u, vi, ziel: x.ziel || standardBereich(x.u).ziel, bis: x.ziel ? x.bis || null : standardBereich(x.u).bis, pause: x.pause || null, ss: x.ss || null, ...(x.kg != null ? { kg: x.kg, kgT: x.kgT || 0 } : {}), ...(x.aw != null ? { aw: x.aw } : {}), saetze: Array.from({ length: x.saetze || 3 }, () => neuerSatz()) })) : [] };
  leichtAnwenden(S.aktiv); // ab 3.54: leichte Woche halbiert die Sätze
  sanftAnwenden(S.aktiv); // ab 3.154: die ersten 2 Wochen höchstens 2 Sätze
  aufwaermAutomatik(S.aktiv); // ab 3.112
  for (const x of S.aktiv.uebungen) if (x.vi != null) { pausenSetzen(x.saetze, vorlage.uebungen[x.vi]); dropSetzen(x.saetze, vorlage.uebungen[x.vi]); } // ab 3.158 und 3.232, nach den Aufwärmsätzen
  sichern(); trainingOeffnen(); tick(); /* ab 3.226: sonst stand die Dauer bis zum ersten Haken */
}
// ab 3.238: Eingabefelder übersetzt das Wörterbuch nicht. Den selbst vergebenen Namen dort übersetzt zeigen, gespeichert bleibt er, wie er ist.
const nameZeigen = (n) => (/^(Training am (Morgen|Mittag|Abend)|(Ganzkörper|Oberkörper|Unterkörper) [ABC]|(Oberkörper|Unterkörper)|(Push|Pull|Beine)( [AB])?)$/.test(n) ? enText(n) : n); // ab 3.281.1: auch die Namen der Plantage
const nameNachZeit = (t) => { const h = new Date(t).getHours(); return h < 11 ? "Training am Morgen" : h < 17 ? "Training am Mittag" : "Training am Abend"; };
/* ab 3.217: Supersatz, Dropsatz und Tausch mitten in der Übung */
// Ein Supersatz braucht zwei Übungen. Bleibt nach Löschen, Umbauen oder Beenden nur eine übrig, ist er aufgelöst (stand als „Supersatz mit “ ohne Namen da).
function ssAufraeumen(liste) { for (const x of liste) if (x.ss && !liste.some((y) => y !== x && y.ss === x.ss)) delete x.ss; }
// Stoppuhr, „zuletzt abgehakt“ und die Reserve-Frage merken sich Stellen (Übung, Satz). Wird etwas eingefügt, gelöscht oder verschoben, wandern sie mit.
function mitZeigern(tun) {
  const A = S.aktiv; if (!A) return tun();
  const satz = (xi, si) => A.uebungen[xi] && A.uebungen[xi].saetze[si], wo = (s) => { for (let xi = 0; xi < A.uebungen.length; xi++) { const si = A.uebungen[xi].saetze.indexOf(s); if (si >= 0) return [xi, si]; } return null; };
  const st = A.stoppuhr && satz(A.stoppuhr.xi, A.stoppuhr.si), le = A.letzter && satz(...A.letzter), rf = S.rirFrage && satz(S.rirFrage.xi, S.rirFrage.si);
  const r = tun();
  if (A.stoppuhr) { const p = st && wo(st); A.stoppuhr = p ? { ...A.stoppuhr, xi: p[0], si: p[1] } : null; }
  if (A.letzter) A.letzter = (le && wo(le)) || undefined;
  if (S.rirFrage) { const p = rf && wo(rf); S.rirFrage = p ? { xi: p[0], si: p[1] } : null; }
  return r;
}
// Dropsatz (ab 3.217): weniger Gewicht als der Satz davor. Wie beim letzten Mal, wenn das leichter war, sonst etwa 20 Prozent weniger (mit Hilfe: mehr Hilfe).
function dropVorschlag(x, i, alt) {
  const oben = x.saetze[i - 1]; if (!oben || oben.art === "w") return null;
  const v = oben.ok ? oben : vorschlag(x, i - 1), basis = zahl(oben.ok || oben.kg ? oben.kg ?? v.kg : v.kg), oWdh = zahl(oben.ok || oben.wdh ? oben.wdh ?? v.wdh : v.wdh), hilfe = istHilfe(x.u), g = uebung(x.u).geraet;
  if (!(basis > 0) || standardBereich(x.u).einheit !== "wdh") return null;
  const leichter = (kg) => (hilfe ? kg > basis : kg < basis);
  if (alt && leichter(zahl(alt.kg))) return { kg: alt.kg, wdh: alt.wdh };
  let kg = naechstesGewicht(hilfe ? basis / 0.8 : basis * 0.8, g, 0, x.u); if (!leichter(kg)) kg = naechstesGewicht(basis, g, hilfe ? 1 : -1, x.u);
  return { kg, wdh: alt ? alt.wdh : oWdh > 0 ? oWdh : x.ziel || null };
}
// Vorschlag für einen Satz: nach einem fertigen Arbeitssatz dessen Gewicht, sonst die Empfehlung, sonst der gleiche Satz vom letzten Mal
function vorschlag(x, i) {
  const ohne = S.aktiv && S.aktiv.id, l = letzteMit(x.u, ohne, ortAktuell(x.u), x), warm = !!(x.saetze[i] && x.saetze[i].art === "w");
  const sorte = (s) => (s && (s.art === "w" || s.art === "d") ? s.art : "n"), meine = sorte(x.saetze[i]), drop = meine === "d";
  const nr = x.saetze.slice(0, i).filter((s) => sorte(s) === meine).length; // Aufwärm-, Drop- und normale Sätze getrennt mit dem letzten Mal vergleichen
  const alt = l ? l.x.saetze.filter((s) => s.ok && sorte(s) === meine)[nr] || null : null;
  if (drop) { const d = dropVorschlag(x, i, alt); if (d) return { ...d, alt, runter: false, hoch: false }; }
  let oi = i - 1; if (!drop) while (oi >= 0 && x.saetze[oi].art === "d") oi--; // ab 3.217: nach einem Dropsatz zählt der Satz davor, nicht das leichte Drop-Gewicht
  const oben = oi >= 0 ? x.saetze[oi] : null, emp = empfehlung(x, ohne), pk = planKg(x, ohne);
  // ab 3.195: gerechnet wird vom letzten normalen Training. „Zuletzt“ zeigt auch eine leichte Woche, daraus kam sonst danach ein zu hoher Vorschlag.
  const normal = warm ? null : letzteZwei(x.u, ohne, x)[0], von = normal ? normal.x.saetze.filter((s) => s.ok && sorte(s) === meine)[nr] || null : alt, leichteW = !!(S.aktiv && S.aktiv.leicht);
  const grenze = (emp && emp.grenze) || Math.max(x.bis || 0, x.ziel || 0) || 999; // ab 3.195: auch bei fester Zahl (5 × 5) nie über das Ziel hinaus
  // Wiederholungen beim Gewicht der Empfehlung: Ausgangspunkt ist der gleiche Satz vom letzten Mal, bei anderem Gewicht (Pyramide, Zwischenschritt) der erste Satz mit diesem Gewicht
  const mehrWdh = (kg) => { const y = von && zahl(von.kg) === zahl(kg) ? von : normal && normal.x.saetze.find((s) => s.ok && s.art !== "w" && zahl(s.kg) === zahl(kg)); if (!y) return null;
    const vor = emp && emp.wieVor && emp.wieVor.length ? emp.wieVor[Math.min(nr, emp.wieVor.length - 1)] : null; if (vor) return Math.min(vor, grenze); if (!emp || !emp.mehr || leichteW) return y.wdh; const n = Math.min(y.wdh + 1, grenze); return standardBereich(x.u).einheit === "wdh" ? n : Math.max(n, y.wdh); };
  let kg = null, wdh = null;
  let runter = false, hoch = false;
  const hilfe = istHilfe(x.u), g = uebung(x.u).geraet; // ab 3.151: mit Hilfe heißt leichter = mehr Hilfe
  // ab 3.26 (Fabian: „den Vorschlag, das Gewicht zu reduzieren, soll es auch geben“): Satz davor am Limit (0 in Reserve oder bis zum Versagen) und unter dem Bereich
  // → nächster Satz etwa 10 Prozent leichter, damit die Wiederholungen wieder in den Bereich kommen (Plotkin u. a. 2022, Refalo u. a. 2023)
  const ziel0 = x.ziel || standardBereich(x.u).ziel;
  // ab 3.241: Pyramide, jeder Satz hat sein eigenes Gewicht. Wer heute leichter oder gleich schwer anfängt oder am Limit weniger schafft als letztes Mal, bekommt den normalen Vorschlag.
  const py = !warm && !drop && emp && emp.pyramide ? (leichteW ? emp.basis.map((s) => ({ kg: naechstesGewicht(s.kg * 0.9, g, 0, x.u), wdh: s.wdh })) : emp.pyramide) : null, fertigOben = !!(oben && oben.ok && oben.art !== "w");
  const pyPlan = py && py[nr] && (!nr || !fertigOben || (zahl(oben.kg) >= py[nr - 1].kg && zahl(oben.kg) <= py[nr].kg && !((oben.rir === 0 || oben.art === "f") && zahl(oben.wdh) < Math.min(ziel0 || 0, emp.basis[nr - 1].wdh)))) ? py[nr] : null;
  if (pyPlan) { kg = pyPlan.kg; wdh = nr && fertigOben && oben.rir != null ? Math.min(pyPlan.wdh, zahl(oben.wdh) + oben.rir) : pyPlan.wdh; }
  else if (oben && oben.ok && oben.art !== "w" && !warm && zahl(oben.kg) > 0 && ziel0 && zahl(oben.wdh) < ziel0 && (oben.rir === 0 || oben.art === "f") && standardBereich(x.u).einheit === "wdh") {
    // ab 3.150: beim ersten Mal mit der Übung darf der Schritt größer sein, bis das Gewicht passt
    const f = erstesMal(x.u, ohne) ? Math.min(0.9, (1 + zahl(oben.wdh) / 30) / (1 + (ziel0 + 2) / 30)) : 0.9;
    wdh = ziel0;
    if (hilfe) { kg = Math.max(naechstesGewicht(zahl(oben.kg) / f, g, 0, x.u), naechstesGewicht(zahl(oben.kg), g, 1, x.u)); runter = true; }
    else { kg = naechstesGewicht(zahl(oben.kg) * f, g, 0, x.u); if (!(kg < zahl(oben.kg))) kg = naechstesGewicht(zahl(oben.kg), g, -1, x.u); runter = kg < zahl(oben.kg);
      if (runter && kg > 0 && kg < zahl(oben.kg) * 0.85) wdh = Math.max(ziel0, Math.min(x.bis || ziel0, Math.floor(30 * (e1rm(zahl(oben.kg), zahl(oben.wdh)) / kg - 1)) - 2)); } } // ab 3.195: großer Schritt nach unten, dann auch mehr Wiederholungen
  else if (oben && oben.ok && oben.art !== "w" && !warm && !leichteW && zahl(oben.kg) > 0 && ziel0 && (oben.rir >= 4 || (oben.rir === 3 && zahl(oben.wdh) >= grenze)) && zahl(oben.wdh) >= ziel0 && standardBereich(x.u).einheit === "wdh"
    // ab 3.195: nicht in der leichten Woche (da soll Luft bleiben) und nicht, wenn der nächste Schritt viel zu groß ist. Beim ersten Mal darf weiter probiert werden.
    && (erstesMal(x.u, ohne) || zahl(oben.wdh) + oben.rir >= sprungWdh(x.u, zahl(oben.kg), naechstesGewicht(zahl(oben.kg), g, 1, x.u), ziel0))) {
    if (hilfe) { kg = naechstesGewicht(zahl(oben.kg), g, -1, x.u); wdh = ziel0; hoch = kg < zahl(oben.kg); }
    else { kg = naechstesGewicht(zahl(oben.kg), uebung(x.u).geraet, 1, x.u); if (erstesMal(x.u, ohne)) kg = Math.max(kg, naechstesGewicht(zahl(oben.kg) * 1.2, uebung(x.u).geraet, 0, x.u)); /* ab 3.150 */ wdh = ziel0; hoch = kg > zahl(oben.kg); } } /* ab 3.91 (Fabian: Reserve soll etwas bringen): 4+ in Reserve im Bereich, ab 3.274 auch 3 an der Obergrenze → nächster Satz schwerer (Helms u. a. 2016) */
  else if (oben && oben.ok && oben.art !== "w" && !warm) { kg = oben.kg;
    // ab 3.20 (Fabian: „letztes Mal 10, dann 11 vorschlagen“): auch die weiteren Sätze je eine Wiederholung mehr, solange das Gewicht gleich bleibt
    // ab 3.195: Bei anderem Gewicht als letztes Mal zählt der Satz eben (sonst hieß es nach 62,5 × 6 „62,5 × 10“, weil es letztes Mal 60 × 10 waren),
    // und mehr als eben plus die angegebene Reserve wird nie vorgeschlagen.
    wdh = von && zahl(oben.kg) === zahl(von.kg) ? mehrWdh(oben.kg) : oben.wdh;
    if (zahl(oben.wdh) > 0 && oben.rir != null) wdh = Math.min(wdh, zahl(oben.wdh) + oben.rir);
    // ab 3.274: 3 in Reserve heißt mindestens eine Wiederholung mehr als eben, bis zur Obergrenze
    if (oben.rir >= 3 && !leichteW && zahl(oben.wdh) > 0 && standardBereich(x.u).einheit === "wdh") wdh = Math.max(wdh || 0, Math.min(zahl(oben.wdh) + 1, grenze)); }
  else if (!warm && pk != null && !(emp && emp.kg === pk)) { kg = pk; wdh = x.ziel || (alt ? alt.wdh : null); } // ab 3.16: ins Plan übernommenes Gewicht
  else if (!warm && emp && emp.kg != null) { kg = emp.kg; wdh = emp.mehr || emp.wieVor ? mehrWdh(emp.kg) : emp.wdh; wdh = wdh || x.ziel || (von ? von.wdh : null); }
  else if (!warm && emp && von) { kg = von.kg; wdh = emp.vorsicht ? Math.min(emp.wdh, von.wdh) : mehrWdh(von.kg); } // ab 3.195: ohne Gewicht (Klimmzüge) stand hier jedes Mal dieselbe Zahl
  else if (alt) { kg = alt.kg; wdh = alt.wdh; }
  else if (oben) { const vo = vorschlag(x, oi); kg = zahl(oben.kg); wdh = zahl(oben.wdh); if (!(kg >= 0)) kg = vo.kg; if (!(wdh > 0)) wdh = vo.wdh; }
  if (wdh == null && x.ziel) wdh = x.ziel;
  if (kg == null && !warm) { const sg = startGewicht(x, ohne); if (sg && sg.kg) kg = sg.kg; } // ab 3.150: vorsichtiges Startgewicht (45-einstieg.js)
  if (S.aktiv && S.aktiv.leicht && !warm && !pyPlan && kg > 0 && !(oben && oben.ok && oben.art !== "w")) kg = naechstesGewicht(kg * (hilfe ? 1.1 : 0.9), g, 0, x.u); // ab 3.54: leichte Woche 10 Prozent leichter
  return { kg, wdh, alt, runter, hoch };
}
function satzAbhaken(xi, si) {
  const x = S.aktiv.uebungen[xi], s = x.saetze[si];
  S.rirFolge = null;
  const le = S.aktiv.letzter; // ab 3.281.1: Haken zurück nimmt auch die Pause dieses Satzes weg (lief sonst weiter)
  if (s.ok) { for (const y of S.aktiv.uebungen) delete y.offen; x.offen = true; /* ab 3.285: beim Korrigieren bleibt diese Übung auf */ s.ok = false; delete s.rekord; delete s.am; S.rirFrage = null; if (S.timer && le && le[0] === xi && le[1] === si) stoppeTimer(); aktivSichern(); return satzHalten(xi, si, render); }
  const uhrHier = S.aktiv.stoppuhr; if (uhrHier && uhrHier.xi === xi && uhrHier.si === si) return stoppuhr(xi, si); // ab 3.217: Haken bei laufender Stoppuhr nimmt die Zeit (sonst lief sie unsichtbar weiter)
  const ohneKg = standardBereich(x.u).einheit === "min"; // Ausdauer (ab 3.19): nur Minuten, kein Gewicht
  const v = vorschlag(x, si), kg = ohneKg ? 0 : s.kg != null && s.kg !== "" ? zahl(s.kg) : v.kg != null ? v.kg : brauchtGewicht(x.u) ? null : 0, wdh = s.wdh != null && s.wdh !== "" ? zahl(s.wdh) : v.wdh;
  if (kg == null) return gewichtFehlt(xi, si); // ab 3.150: vorher landete still ein Satz ohne Gewicht im Verlauf (null >= 0 ist wahr)
  if (!(kg >= 0) || !(wdh > 0)) { S.hinweis = ohneKg ? "Trag erst die Minuten ein." : "Trag erst Gewicht und Wiederholungen ein."; return render(); }
  if (typeof S.hinweis === "string" && S.hinweis.startsWith("Trag erst")) S.hinweis = null; // ab 3.200: erledigte Meldung nicht stehen lassen
  s.kg = kg; s.wdh = wdh; s.ok = true; s.am = jetzt(); // ab 3.160: Zeit des Hakens, nur im laufenden Training (siehe vergessenSeit)
  if (s.art !== "w" && istHilfe(x.u)) { // Hilfe: Rekord ist weniger Hilfe, oder bei der wenigsten Hilfe mehr Wiederholungen
    const ort = ortAktuell(x.u), davor = [];
    for (const tr of trainingsNeu()) if (tr.id !== S.aktiv.id) for (const y of tr.uebungen) if (y.u === x.u && ortVon(y) === ort) davor.push(...y.saetze.filter(zaehlt));
    for (const y of S.aktiv.uebungen) if (y.u === x.u) davor.push(...y.saetze.filter((z) => z !== s && zaehlt(z)));
    const min = Math.min(...davor.map((z) => z.kg)), wdhMin = Math.max(0, ...davor.filter((z) => z.kg === min).map((z) => z.wdh));
    const neu = s.kg < min ? ["weniger Hilfe"] : s.kg === min && s.wdh > wdhMin ? ["Wiederholungen"] : [];
    if (neu.length && davor.length && letzteMit(x.u, S.aktiv.id, ort)) { s.rekord = neu; ton("rekord"); konfetti(); } else delete s.rekord;
  } else if (s.art !== "w") { // Rekord gegen alle früheren Trainings und die Sätze davor in diesem Training
    const r = rekorde(x.u, S.aktiv.id, ortAktuell(x.u));
    for (const y of S.aktiv.uebungen) if (y.u === x.u) for (const z of y.saetze) if (z !== s && zaehlt(z)) { r.kg = Math.max(r.kg, z.kg); r.e1rm = Math.max(r.e1rm, e1rm(z.kg, z.wdh)); r.satzVol = Math.max(r.satzVol, z.kg * z.wdh); }
    const hatteDaten = letzteMit(x.u, S.aktiv.id, ortAktuell(x.u));
    const neu = []; if (s.kg > r.kg) neu.push("Gewicht"); if (e1rm(s.kg, s.wdh) > r.e1rm + 0.01) neu.push("Maximum"); if (s.kg * s.wdh > r.satzVol) neu.push("Volumen");
    if (neu.length && hatteDaten && s.kg > 0) { s.rekord = neu; ton("rekord"); konfetti(); } else delete s.rekord; // ab 3.61 Konfetti
  }
  // Supersatz (ab 3.2): nach jeder Übung außer der letzten der Gruppe direkt weiter, danach die längste Pause der Gruppe
  // ab 3.217: Partner ohne offenen Satz werden übersprungen, Aufwärmsätze wechseln nicht zum Partner, und vor einem Dropsatz gibt es weder Wechsel noch Pause
  const dann = x.saetze[si + 1], dropDann = !!(dann && !dann.ok && dann.art === "d");
  const alle = S.aktiv.uebungen, gruppe = x.ss ? alle.filter((y) => y.ss === x.ss) : [x], naechste = x.ss && s.art !== "w" && !dropDann ? alle.slice(xi + 1).find((y) => y.ss === x.ss && y.saetze.some((z) => !z.ok)) : null;
  const einheit = standardBereich(x.u).einheit;
  if (/\(Supersatz\)$/.test(S.hinweis || "") || S.hinweis === DROP_HINWEIS) S.hinweis = null; /* ab 3.137: alter Supersatz-Hinweis blieb nach der Runde stehen */
  if (dropDann) { stoppeTimer(); S.hinweis = DROP_HINWEIS; } else if (naechste) { stoppeTimer(); S.hinweis = "Weiter mit " + uebung(naechste.u).name + " (Supersatz)"; } else if (einheit !== "min") starteTimer(satzPause(gruppe, x, si));
  // Reserve nur bei Wiederholungen (ab 3.17, Fabian: „bei Ausdauerübungen macht es keinen Sinn, nach Reps in Reserve zu fragen“)
  S.rirFrage = s.art !== "w" && s.art !== "d" && !dropDann && S.db.einst.reserve !== false && einheit === "wdh" && uebung(x.u).gruppe !== "Ausdauer" ? { xi, si } : null;
  for (const y of alle) delete y.offen; S.notizAuf = {}; /* ab 3.185 (Fabian): wieder aufgeklappte, fertige Übungen klappen ein, sobald es woanders weitergeht; ab 3.285 auch die gerade abgehakte, sonst bliebe die nächste zu */
  S.frisch = xi + "-" + si; S.aktiv.letzter = [xi, si]; /* bleibt über das Neuzeichnen: für „Als Nächstes“ und das Einklappen */ if (navigator.vibrate) navigator.vibrate(12);
  aktivSichern(); satzHalten(xi, si, render);
  weiterSichtbar(xi, si); // ab 3.104 die Frage nach der Reserve, ab 3.209 auch der nächste Satz
}
const DROP_HINWEIS = "Gleich weiter mit dem Dropsatz, ohne Pause.";
function satzDazu(xi) { const x = S.aktiv.uebungen[xi]; x.saetze.push(neuerSatz()); aktivSichern(); render(); }
function satzWeg(xi, si) { const x = S.aktiv.uebungen[xi]; if (!x || !x.saetze[si]) return; aktivMerken("Satz gelöscht."); /* ab 3.88 Rückgängig */ mitZeigern(() => { x.saetze.splice(si, 1); if (!x.saetze.length) S.aktiv.uebungen.splice(xi, 1); ssAufraeumen(S.aktiv.uebungen); }); if (S.rirFrage && S.rirFrage.xi === xi) S.rirFrage = null; sichern(); render(); }
// Satzart in Worten wählen (ab 2.3, Fabian: „A, D, V“ war verwirrend)
function satzArtSetzen(xi, si, art) {
  const x = S.aktiv.uebungen[xi], s = x.saetze[si], davor = x.saetze[si - 1], le = S.aktiv.letzter; s.art = art; S.dialog = null;
  if (art === "w") delete s.rekord; // ab 3.217: ein Aufwärmsatz ist kein Rekord
  if (art === "d" && !s.ok && davor && davor.ok && le && le[0] === xi && le[1] === si - 1) { stoppeTimer(); S.rirFrage = null; S.hinweis = DROP_HINWEIS; } // ab 3.217: Pause läuft schon, jetzt doch Dropsatz
  sichern(); render();
}
function artWechseln(xi, si) { const s = S.aktiv.uebungen[xi].saetze[si], f = ["n", "w", "d", "f"]; s.art = f[(f.indexOf(s.art || "n") + 1) % f.length]; aktivSichern(); render(); }
function uebungenDazu(ids) { for (const u of ids) S.aktiv.uebungen.push({ u, ziel: standardBereich(u).ziel, bis: standardBereich(u).bis, pause: null, saetze: [neuerSatz(), neuerSatz(), neuerSatz()] }); sichern(); render(); }
function uebungWeg(xi) { aktivMerken(uebung(S.aktiv.uebungen[xi].u).name + " entfernt."); /* ab 3.88 */ mitZeigern(() => { S.aktiv.uebungen.splice(xi, 1); ssAufraeumen(S.aktiv.uebungen); }); if (/\(Supersatz\)$/.test(S.hinweis || "")) S.hinweis = null; sichern(); render(); }
// Rückmeldung nach dem Training (ab 2.4, Fabian: „Feedback nach jedem Training und Tipps, zum Beispiel wenn ich stagniere“).
// Vergleich: bester Satz als geschätztes Maximum (Epley), ohne Zusatzgewicht die meisten Wiederholungen. Stillstand: die letzten 3 Trainings nicht besser als die 3 davor.
function besterWert(saetze, uid) { const z = saetze.filter(zaehlt), mitKg = istHilfe(uid) || z.some((s) => s.kg > 0), gew = (s) => (istHilfe(uid) ? -s.kg : s.kg), last = Math.max(...z.map((s) => (s.wdh >= 3 ? gew(s) : -Infinity))); return { last, reihen: z.filter((s) => gew(s) === last), wert: Math.max(0, ...z.map((s) => mitKg ? leistung(uid, s.kg, s.wdh) : s.wdh)), wdh: !mitKg, ...(istHilfe(uid) && z.length ? { hilfe: Math.min(...z.map((s) => s.kg)) } : {}) }; }
// Steht eine Übung still? Die letzten 3 Trainings sind nicht besser als die 3 davor. null = zu wenig Trainings für ein Urteil (weniger als 6).
function stehtStill(tr, x, gruppen) {
  if (tr.leicht) return null;
  // ab 3.167: Stillstand je Wiederholungsbereich. Wer wechselt, kommt je Bereich seltener dran, darum dann 16 statt 8 Wochen.
  const ort = ortVon(x), tage = gruppen ? 112 : 56, ab = Math.max(seitPause(tr.start), tr.start - tage * 864e5);
  const reihe = trainingsNeu().filter((t) => t.ende && t.start <= tr.start && t.start >= ab && !t.leicht).reverse() // ab 3.195 ohne leichte Woche; ab 3.123: nur die letzten Wochen
    .map((t) => besterWert(t.uebungen.filter((y) => y.u === x.u && ortVon(y) === ort && bereichPasst(y, x)).flatMap((y) => y.saetze), x.u)).filter((v) => v.wert > 0).slice(-6);
  if (reihe.length < 6) return null;
  const wert = (a) => Math.max(...a.map((v) => v.wert));
  // ab 3.195: Nach jeder Steigerung (60 × 10, dann 62,5 × 6) sinkt das geschätzte Maximum kurz, und bei 5 × 5 bleibt es gleich, bis alle Sätze sitzen.
  // Wer schwerer trainiert oder beim gleichen Gewicht über alle Sätze mindestens 2 Wiederholungen mehr schafft (oder so viel mehr übrig hat), steht nicht still.
  const weiter = (n, a) => { if (n.last !== a.last) return n.last > a.last; const k = Math.min(n.reihen.length, a.reihen.length), mitRir = [...n.reihen, ...a.reihen].every((s) => s.rir != null), sum = (r) => r.slice(0, k).reduce((p, s) => p + s.wdh + (mitRir ? s.rir : 0), 0); return sum(n.reihen) >= sum(a.reihen) + 2; };
  return wert(reihe.slice(3)) <= wert(reihe.slice(0, 3)) * 1.005 && !reihe.slice(3).some((n) => reihe.slice(0, 3).every((a) => weiter(n, a)));
}
function trainingRueckmeldung(tr) {
  return tr.uebungen.filter((x) => x.saetze.some(zaehlt)).map((x) => { // ab 3.211: nur aufgewärmt ist kein Vergleich (stand als „Erstes Mal“ da)
    const ort = ortVon(x), jetzt1 = besterWert(x.saetze, x.u), vor = letzteMit(x.u, tr.id, ort, x), neuerBereich = !!vor && !bereichPasst(vor.x, x), alt = vor && !neuerBereich ? besterWert(vor.x.saetze, x.u) : null;
    const gruppen = bereiche(x.u, ort, tr.start - 112 * 864e5);
    const e = empfehlung({ u: x.u, ziel: x.ziel, bis: x.bis }), hilfe = istHilfe(x.u), rund = (d) => Math.round(d * 2) / 2;
    const diff = hilfe ? (alt && jetzt1.hilfe != null && alt.hilfe != null ? rund(gewZahl(x.u, jetzt1.hilfe) - gewZahl(x.u, alt.hilfe)) : null)
      : alt && alt.wdh === jetzt1.wdh && alt.wert > 0 ? rund(jetzt1.wdh ? jetzt1.wert - alt.wert : gewZahl(x.u, jetzt1.wert) - gewZahl(x.u, alt.wert)) : null;
    const gruppe = gruppen && gruppen.find((g) => g.xs.has(x));
    // ab 3.211: gezeigt werden die echten Sätze (letztes Mal → heute). Die Zahl aus dem geschätzten Maximum („+3,5 kg“ bei 2,5 kg mehr) verwirrte; sie entscheidet nur noch die Farbe.
    let urteil = alt && alt.wdh === jetzt1.wdh && alt.wert > 0 ? Math.sign(rund(jetzt1.wert - alt.wert)) : null;
    if (urteil < 0 && trainingsLuecke(vor.tr.start) >= PAUSE_TAGE) urteil = null; // ab 3.258: nach einer Pause ist weniger geplant, kein roter Pfeil
    return { uid: x.u, heute: besterSatz(x), vorher: alt ? besterSatz(vor.x) : null, urteil, rekord: x.saetze.some((s) => istRekord(x.u, s)), kurz: e ? naechstesKurz(x, e) : null,
      name: uebung(x.u).name, wdh: jetzt1.wdh, hilfe, diff, neuerBereich, einheit: gewEinheit(x.u), bereich: gruppe ? gruppe.name : null,
      stillstand: !!stehtStill(tr, x, gruppen),
      naechstes: e ? e.text.replace(/^Letztes Mal/, "Heute").replace(/\. Heute /, ". Nächstes Mal ") : null };
  });
}
// ab 3.211: Nach dem Training je Übung ein kurzer Satz, was beim nächsten Mal ansteht. Die lange Begründung bleibt, wenn es leichter wird.
function naechstesKurz(x, e) {
  const uid = x.u, hilfe = istHilfe(uid), einheit = standardBereich(uid).einheit, kg = e.kg > 0 ? gewText(uid, e.kg) + (hilfe ? zwei(" Hilfe", " assistance") : "") : "";
  const werte = x.saetze.filter(zaehlt).map((s) => s.kg || 0), top = (hilfe ? Math.min : Math.max)(...werte), vor = zwei("Nächstes Mal: ", "Next time: ");
  const lang = () => e.text.replace(/^Letztes Mal/, "Heute").replace(/\. Heute /, ". Nächstes Mal ");
  if (e.vorsicht) return lang();
  if (e.pyramide) return (e.mehr || e.wieVor ? vor : zwei("Nächstes Mal mehr Gewicht: ", "Next time more weight: ")) + e.pyramide.map((s) => gewText(uid, s.kg)).join(", ") + (e.wieVor ? ", " + zwei("die Wiederholungen von davor holen", "get back your earlier reps") : e.mehr ? ", " + zwei("je Satz 1 Wiederholung mehr", "1 more rep per set") : "");
  if (e.wieVor) return vor + (kg ? kg + ", " : "") + zwei("die Wiederholungen von davor holen", "get back your earlier reps");
  if (e.mehr) return vor + (kg ? kg + ", " : "") + (einheit === "wdh" ? zwei("je Satz 1 Wiederholung mehr", "1 more rep per set") : zwei("je Satz etwas länger", "a bit longer per set"));
  if (einheit !== "wdh" || e.kg == null || !e.wdh || !(e.kg > 0) || (hilfe ? e.kg > top : e.kg < top)) return lang();
  const satz = kg + " × " + e.wdh;
  if (e.kg === top) return vor + satz;
  return hilfe ? zwei("Nächstes Mal weniger Hilfe: ", "Next time less assistance: ") + satz : zwei("Nächstes Mal mehr Gewicht: ", "Next time more weight: ") + satz;
}
function supersatz(xi, an) { // mit der nächsten Übung verbinden oder lösen (ab 3.2)
  const a = S.aktiv.uebungen, x = a[xi];
  if (an) { const y = a[xi + 1]; if (!y) return; const id = x.ss || y.ss || neueId(); x.ss = id; y.ss = id; }
  else { const id = x.ss; delete x.ss; const rest = a.filter((y) => y.ss === id); if (rest.length < 2) for (const y of rest) delete y.ss; }
  sichern(); render();
}
// Supersatz mit frei gewählter Übung (ab 3.6, Fabians Wunsch): der Partner rückt direkt hinter die Übung
function supersatzMit(xi, j) {
  const a = S.aktiv.uebungen, x = a[xi], y = a[j]; if (!x || !y || x === y) return;
  mitZeigern(() => {
    if (y.ss && !x.ss) { a.splice(a.indexOf(x), 1); let ende = a.indexOf(y); while (a[ende + 1] && a[ende + 1].ss === y.ss) ende++; a.splice(ende + 1, 0, x); x.ss = y.ss; } // ab 3.217: zu einem Supersatz dazukommen, ohne ihn zu zerreißen
    else { a.splice(a.indexOf(y), 1); a.splice(a.indexOf(x) + 1, 0, y); const id = x.ss || neueId(); x.ss = id; y.ss = id; }
    ssAufraeumen(a);
  });
  sichern(); render();
}
function trainingVerwerfen() {
  const A = S.aktiv; S.aktiv = null; stoppeTimer(); S.dialog = null;
  if (A) rueckMerken("Training verworfen.", () => { if (!S.aktiv) { S.aktiv = A; sichern(); trainingOeffnen(); } }); // ab 3.220
  sichern(); render();
}
// Vergessenes Beenden (ab 3.160): Liegt der letzte Haken über eine halbe Stunde zurück, endet das Training dort und nicht beim Tippen auf „Fertig“.
const VERGESSEN_NACH = 30 * 60000;
function vergessenSeit(tr) {
  const am = Math.max(0, ...tr.uebungen.flatMap((x) => x.saetze.filter((s) => s.ok).map((s) => s.am || 0)));
  return am && jetzt() - am > VERGESSEN_NACH ? am : 0;
}
function trainingBeenden(bisJetzt) {
  const tr = S.aktiv; if (!tr) return;
  const ende = (bisJetzt !== true && vergessenSeit(tr)) || jetzt(); // vor dem Aufräumen, danach fehlen die Haken-Zeiten
  const aend = tr.leicht || tr.kurz ? null : planAenderungen(tr); // ab 3.54: leichte Woche ändert den Plan nicht. vor dem Aufräumen: auch nicht abgehakte, aber eingestellte Sätze zählen
  delete tr.letzter; delete tr.altNotizZu; /* ab 3.133: Anzeige-Merker (auch „offen“ unten) gehören nicht in den Verlauf */
  tr.uebungen = tr.uebungen.map(({ offen, geteilt, rest, ...x }) => ({ ...x, ...(ortAktuell(x.u) ? { ort: ortAktuell(x.u) } : {}), saetze: x.saetze.filter((s) => s.ok).map(({ kg, wdh, art, rekord, rir }) => ({ kg, wdh, art: art || "n", ok: true, ...(rekord ? { rekord } : {}), ...(rir != null ? { rir } : {}) })) })).filter((x) => x.saetze.length);
  if (!tr.uebungen.length) { S.dialog = null; S.hinweis = "Noch kein Satz abgehakt. Hake erst Sätze ab oder verwirf das Training."; return render(); }
  ssAufraeumen(tr.uebungen);
  tr.ende = Math.max(ende, tr.start || 0); /* ab 3.208: Uhr zurückgestellt */ tr.t = jetzt();
  S.db.trainings[tr.id] = tr; S.aktiv = null; stoppeTimer(); S.rirFrage = null;
  const P = S.db.plan; if (P && !P.weg && tr.vorlage && (P.tage || []).includes(tr.vorlage)) { planWeiter(P, tr.vorlage); }
  S.planAend = aend && aend.liste.length ? { ...aend, tr: tr.id } : null;
  S.dialog = { art: "fertig", id: tr.id }; // Erfolge ab 3.108 entfernt (Fabian will sie nicht)
  sichern("t-" + monatVon(tr.start)); render();
}
// Änderungen im Training in den Plan übernehmen (ab 3.16, Guide-Wunsch „Änderungen während des Trainings direkt in den Plan übernehmen“).
// Beim Beenden vergleicht planAenderungen() das Training mit seiner Vorlage (Tag im Plan oder eigene Vorlage): Übungen getauscht, dazu, weg oder
// umgestellt, Zahl der Arbeitssätze, Wiederholungsbereich, Pause und Gewicht. Die Zusammenfassung zeigt sie, übernommen wird nur nach Bestätigung.
// Gewicht: Die Vorlage hat kein festes Gewicht, sonst rechnet die Steigerung aus dem letzten Training. Ein übernommenes Gewicht (kg, kgT) gilt
// für das nächste Training dieser Übung, danach rechnet die Steigerung wieder von dort weiter.
function planKg(x, ohne) { return null; /* ab 3.129 (Fabian: „das Gewicht in mein neues Workout übernehmen ist Quatsch, nur Übungen, Sätze etc.“): Vorlagen und Pläne tragen kein Gewicht mehr */
  if (x.kg == null) return null; const l = letzteMit(x.u, ohne, ortAktuell(x.u)); return !l || (l.tr.ende || l.tr.start) <= (x.kgT || 0) ? x.kg : null; }
function planGewicht(x, ohne) { // Arbeitsgewicht laut Plan für die Anzeige in „Mein Plan“ und den Vergleich beim Beenden
  const pk = planKg(x, ohne); if (pk != null) return pk;
  const e = empfehlung(x, ohne); if (e && e.kg != null) return e.kg;
  const l = letzteMit(x.u, ohne, ortAktuell(x.u), x), werte = l ? l.x.saetze.filter((s) => s.ok && s.art !== "w").map((s) => s.kg || 0) : [], top = werte.length ? (istHilfe(x.u) ? Math.min : Math.max)(...werte) : 0;
  return top > 0 ? top : null;
}
const warmN = (x) => x.saetze.filter((s) => s.art === "w").length; // Aufwärmsätze einer Übung im Training
function planAenderungen(tr) {
  const v = tr.vorlage && S.db.vorlagen[tr.vorlage]; if (!v || v.weg || !v.uebungen) return null;
  const alt = v.uebungen, liste = [], da = new Set(), name = (u) => uebung(u).name, bereich = (a, b) => (b > a ? a + "–" + b : String(a));
  tr.uebungen.forEach((x, xi) => {
    const p = x.vi != null && alt[x.vi] && !da.has(x.vi) ? alt[x.vi] : null;
    const arbeit = x.saetze.filter((s) => s.art !== "w").length, drop = dropListe(x.saetze), fertig = x.saetze.filter((s) => s.ok && s.art !== "w" && s.art !== "d" && s.kg != null);
    const kg = fertig.length ? Math.max(...fertig.map((s) => zahl(s.kg) || 0)) : null;
    if (!p) { // neu im Training
      if (x.rest) return; // ab 3.217: nur die restlichen Sätze auf ein anderes Gerät verlegt, die Vorlage bleibt
      if (!x.saetze.some((s) => s.ok)) return;
      const vor = tr.uebungen.slice(0, xi).reverse().find((y) => y.vi != null && alt[y.vi]);
      liste.push({ typ: "dazu", text: name(x.u) + " dazu", detail: arbeit + " × " + bereich(x.ziel || standardBereich(x.u).ziel, x.bis || standardBereich(x.u).bis),
        neu: { u: x.u, saetze: arbeit || 3, ziel: x.ziel || standardBereich(x.u).ziel, bis: x.bis || standardBereich(x.u).bis, pause: x.pause || null, ...pausenFelder(x.saetze), ...dropFeld(x.saetze), ...(warmN(x) ? { aw: warmN(x) } : {}) }, nach: vor ? vor.vi : -1, xi, an: true });
      return;
    }
    da.add(x.vi); const vi = x.vi, getauscht = x.u !== p.u;
    if (getauscht) liste.push({ typ: "tausch", vi, text: name(x.u) + " statt " + name(p.u), neu: x.u, warm: Math.min(3, warmN(x)), pausen: pausenFelder(x.saetze), an: true }); // ab 3.189: Aufwärmsätze und Pause je Satz der neuen Übung kommen mit
    const pn = p.saetze || 3, pd = dropVon(p);
    if (arbeit && !x.geteilt && (arbeit !== pn || drop.join() !== pd.join()) && !(tr.sanft && arbeit < pn)) // ab 3.232: ein Dropsatz heißt so und zählt nicht als „1 Satz mehr“
      liste.push({ typ: "saetze", vi, text: name(x.u) + (arbeit - drop.length === pn - pd.length ? ": Dropsatz" : ": Sätze"), alt: satzZahlText(pn, pd), neu: arbeit, drop, zeigen: satzZahlText(arbeit, drop), an: true });
    const pz = p.ziel || standardBereich(p.u).ziel, pb = p.ziel ? p.bis || p.ziel : standardBereich(p.u).bis, xz = x.ziel || pz, xb = x.bis || xz;
    if (!getauscht && (xz !== pz || xb !== pb)) liste.push({ typ: "bereich", vi, text: name(x.u) + ": Wiederholungen", alt: bereich(pz, pb), neu: [xz, xb], zeigen: bereich(xz, xb), an: true });
    if ((x.pause || null) !== (p.pause || null) && x.pause) liste.push({ typ: "pause", vi, text: name(x.u) + ": Pause", alt: uhr(pauseVon(p)), neu: x.pause, zeigen: uhr(x.pause), an: true });
    if (!getauscht) { // ab 3.158: Pause je Satz; Sätze, die heute fehlen (leichte Woche, sanfter Anfang), behalten ihren Wert aus der Vorlage
      const neu = {}; let anders = false;
      for (const [feld, warm] of [["pausen", false], ["wpausen", true]]) {
        const da2 = pausenListe(x.saetze, warm), vor = p[feld] || [];
        if (da2.some((s, i) => s !== (vor[i] || null))) anders = true;
        const l = pausenKurz([...da2, ...vor.slice(da2.length)]); if (l) neu[feld] = l;
      }
      if (anders) liste.push({ typ: "satzpause", vi, text: name(x.u) + ": Pause je Satz", detail: pausenText(neu) || "Wieder gleich für alle Sätze", neu, an: true });
    }
    if (!getauscht && warmN(x) !== (x.aw0 || 0)) { const jetztW = Math.min(3, warmN(x)), vorher = p.aw != null ? p.aw : (x.aw0 || 0); // ab 3.112: Aufwärmsatz im Training dazu oder weg -> in die Vorlage
      if (jetztW !== vorher || p.aw == null) liste.push({ typ: "aufwaerm", vi, text: name(x.u) + ": Aufwärmsätze", alt: String(vorher), neu: jetztW, zeigen: String(jetztW), an: true }); }
  });
  alt.forEach((p, vi) => { if (!da.has(vi)) liste.push({ typ: "weg", vi, text: name(p.u) + " entfernen", an: true }); });
  const folge = tr.uebungen.map((x) => x.vi).filter((vi) => vi != null && da.has(vi));
  if (folge.some((vi, i) => i && vi < folge[i - 1])) liste.push({ typ: "reihenfolge", text: "Reihenfolge wie im Training", folge, an: true });
  return { vorlage: v.id, name: v.name, plan: !!v.plan, liste };
}
function aenderungenUebernehmen() {
  const A = S.planAend, v = A && S.db.vorlagen[A.vorlage]; if (!v || v.weg) { S.planAend = null; return; }
  const an = A.liste.filter((a) => a.an), t = jetzt();
  let l = v.uebungen.map((p, vi) => ({ p: { ...p }, vi }));
  for (const a of an) {
    const e = a.vi != null ? l.find((q) => q.vi === a.vi) : null; if (!e) continue;
    if (a.typ === "tausch") { e.p.u = a.neu; delete e.p.kg; delete e.p.kgT; delete e.p.aw; delete e.p.pausen; delete e.p.wpausen; if (a.warm) e.p.aw = a.warm; Object.assign(e.p, a.pausen); } // Angaben der alten Übung gelten nicht für die neue
    else if (a.typ === "saetze") { e.p.saetze = a.neu; delete e.p.drop; if (a.drop.length) e.p.drop = a.drop; }
    else if (a.typ === "bereich") { e.p.ziel = a.neu[0]; e.p.bis = a.neu[1]; }
    else if (a.typ === "pause") e.p.pause = a.neu;
    else if (a.typ === "satzpause") { delete e.p.pausen; delete e.p.wpausen; Object.assign(e.p, a.neu); }
    else if (a.typ === "aufwaerm") e.p.aw = a.neu;
    else if (a.typ === "weg") e.weg = true;
  }
  const reihe = an.find((a) => a.typ === "reihenfolge");
  if (reihe) { const rang = new Map(reihe.folge.map((vi, i) => [vi, i])); l = [...l.filter((q) => rang.has(q.vi)).sort((a, b) => rang.get(a.vi) - rang.get(b.vi)), ...l.filter((q) => !rang.has(q.vi))]; }
  const zuletzt = new Map(); // mehrere neue Übungen hintereinander behalten ihre Reihenfolge
  for (const a of an.filter((b) => b.typ === "dazu")) { // hinter die Übung, die im Training davor stand
    const n = { p: { ...a.neu }, vi: null }, vor = zuletzt.get(a.nach), j = vor ? l.indexOf(vor) : l.findIndex((q) => q.vi === a.nach);
    l.splice(j >= 0 ? j + 1 : a.nach === -1 ? 0 : l.length, 0, n); zuletzt.set(a.nach, n); }
  const neu = l.filter((q) => !q.weg).map((q) => q.p);
  neu.forEach((p, i) => { if (p.ss && !neu.some((q, j) => j !== i && q.ss === p.ss)) delete p.ss; }); // Supersatz ohne Partner lösen
  v.uebungen = neu; v.t = t; S.planAend = { ...A, fertig: an.length };
  sichern(); S.hinweis = (A.plan ? "Plan" : "Vorlage") + " „" + v.name + "“ aktualisiert.";
}
// Aus einem Training die Übungen einer Vorlage, für „Als Vorlage“ und „Nochmal so trainieren“ (ab 3.217 gleich: Supersatz, Bereich, Aufwärmsätze getrennt)
function uebungenAus(tr) {
  const aus = tr.uebungen.map((x) => ({ u: x.u, ss: x.ss || null, saetze: x.saetze.filter((s) => s.art !== "w").length || x.saetze.length, ziel: x.ziel || Math.max(...x.saetze.map((s) => s.wdh || 0)) || 8, ...(x.ziel && x.bis ? { bis: x.bis } : {}), pause: x.pause || null, ...pausenFelder(x.saetze), ...dropFeld(x.saetze), ...(warmN(x) ? { aw: Math.min(3, warmN(x)) } : {}) }));
  ssAufraeumen(aus); return aus;
}
function alsVorlage(tr) {
  const id = neueId();
  S.db.vorlagen[id] = { id, name: tr.name, t: jetzt(), uebungen: uebungenAus(tr) };
  sichern(); S.hinweis = "Als Vorlage „" + tr.name + "“ gespeichert."; render();
}
// Arbeitsgewicht einer Übung: erster offener Arbeitssatz (eingetragen oder Vorschlag), sonst der letzte fertige
function arbeitsGewicht(x) {
  const i = x.saetze.findIndex((s) => s.art !== "w" && !s.ok);
  if (i >= 0) { const k = zahl(x.saetze[i].kg); return k >= 0 ? k : vorschlag(x, i).kg; }
  const fertig = x.saetze.filter((s) => s.ok && s.art !== "w"); return fertig.length ? fertig[fertig.length - 1].kg : null;
}
// Aufwärmsätze vor den Arbeitssätzen. Leiter nach Anzahl: 1 Satz 60 Prozent; 2 Sätze 50 und 75 Prozent; 3 Sätze 40, 60 und 80 Prozent (bei leichten Gewichten unter 60 kg höchstens 2 Stufen), gerundet
function aufwaermLeiter(w, g, n, uid) {
  const rund = (k) => naechstesGewicht(k, g, 0, uid); // ab 3.165: passt zur Stange (Scheiben lassen sich stecken)
  const roh = n <= 1 ? [[0.6, 5]] : n === 2 || w < 60 ? [[0.5, 6], [0.75, 3]] : [[0.4, 8], [0.6, 5], [0.8, 3]];
  return roh.map(([p, wdh]) => ({ kg: rund(w * p), wdh, art: "w", ok: false })).filter((s, i, a) => s.kg < w && (!i || s.kg > a[i - 1].kg));
}
/* ab 3.185 (Fabian: „Aufwärmsätze werden nicht übernommen“): Die Vorlage merkt sich nur die Anzahl. Gewicht und Wiederholungen kommen vom letzten
   Mal, soweit es unter dem Arbeitsgewicht liegt (mit Hilfe: über der Hilfe), sonst rechnet die Leiter. */
function aufwaermWieZuletzt(x, w, leiter, n) {
  const ohne = S.aktiv && S.aktiv.id, l = letzteZwei(x.u, ohne, x)[0] || letzteMit(x.u, ohne, ortAktuell(x.u), x), alt = l ? l.x.saetze.filter((s) => s.ok && s.art === "w") : []; // ab 3.195: leichte Woche (ohne Aufwärmsätze) überspringen
  // ab 3.195: Waren die Sätze vom letzten Mal nur die gerechnete Leiter, wächst sie mit dem Arbeitsgewicht mit (sonst wärmte man sich nach Monaten mit 60 kg noch
  // mit 20 und 22,5 kg auf). Selbst geänderte Gewichte bleiben, wie sie sind.
  const erst = l && l.x.saetze.find((s) => s.ok && s.art !== "w"), damals = erst && erst.kg > 0 && !istHilfe(x.u) ? aufwaermLeiter(erst.kg, uebung(x.u).geraet, alt.length, x.u) : [];
  if (alt.length && damals.length === alt.length && alt.every((s, i) => Math.abs(s.kg - damals[i].kg) < 0.02)) return Array.from({ length: n }, (_, i) => (leiter[i] && alt[i] ? { ...leiter[i], wdh: alt[i].wdh } : leiter[i])).filter(Boolean);
  const passt = (s) => s && s.wdh > 0 && s.kg >= 0 && (istHilfe(x.u) ? s.kg > w : s.kg < w);
  return Array.from({ length: n }, (_, i) => (passt(alt[i]) ? { kg: alt[i].kg, wdh: alt[i].wdh, art: "w", ok: false } : leiter[i])).filter(Boolean);
}
function aufwaermen(xi) {
  const x = S.aktiv.uebungen[xi], w = arbeitsGewicht(x), g = uebung(x.u).geraet;
  if (!(w > 0)) { S.hinweis = "Trag zuerst das Arbeitsgewicht ein, dann rechnet das Kraftbuch die Aufwärmsätze aus."; return; }
  const stufen = istHilfe(x.u) ? [{ kg: naechstesGewicht(w, g, 2, x.u), wdh: 6, art: "w", ok: false }] : aufwaermLeiter(w, g, 3, x.u); // Aufwärmen mit mehr Hilfe
  // ab 3.26 (Fabian: „wieso kommen gleich drei Aufwärmsätze, wenn man einen hinzufügen möchte“): je Tippen genau ein Satz, die nächste Stufe der Leiter
  const da = x.saetze.filter((s) => s.art === "w"), wie = aufwaermWieZuletzt(x, w, stufen, da.length + 1)[da.length], neu = wie || (stufen.length ? { ...stufen[stufen.length - 1] } : null);
  if (!neu) { S.hinweis = "Bei diesem Gewicht brauchst du keinen Aufwärmsatz."; return; }
  const pos = x.saetze.findIndex((s) => s.art !== "w"); mitZeigern(() => x.saetze.splice(pos < 0 ? x.saetze.length : pos, 0, neu));
  S.hinweis = "Aufwärmsatz mit " + gewText(x.u, neu.kg) + (istHilfe(x.u) ? " Hilfe" : "") + " eingefügt."; sichern();
}
// ab 3.112 (Fabian: „automatische Aufwärmsätze, vor allem vor großen Mehrgelenksübungen“): große Grundübungen mit Gewicht bekommen beim Start
// automatisch Aufwärmsätze (2, bei einer zweiten großen Übung für dieselbe Muskelgruppe 1). Grundlage: Aufwärmsätze mit der Übung selbst
// verbessern bei Bankdrücken und Kniebeuge Wiederholungen und Kraft, ohne zu ermüden (Ribeiro et al. 2020; Übersichtsarbeit Motricidade 2021);
// leichte Übungen (Isolation, Körpergewicht) brauchen sie nicht. Die Vorlage kann es je Übung überschreiben (x.aw: 0 bis 3, ohne Wert = automatisch).
function grosseGrundUebung(u) { const k = KATALOG[u];
  if (k) return k.art === "v" && (k.geraet === "lh" || k.geraet === "sm") && /quad|ham|po|brust|lat/.test(k.haupt);
  return GRUND_GROSS.has(u); }
function aufwaermAutomatik(A) {
  if (!A || A.mobility || A.leicht) return;
  const auto = S.db.einst.aufwaermAuto !== false; // die Einstellung der Vorlage (x.aw) gilt immer, die Automatik nur, wenn sie an ist
  const warm = new Set();
  A.uebungen.forEach((x, xi) => {
    const hat = x.aw != null, n0 = hat ? x.aw : auto && grosseGrundUebung(x.u) ? (warm.has(uebung(x.u).gruppe) ? 1 : 2) : 0, g = uebung(x.u).geraet;
    if (!(n0 > 0) || x.saetze.some((s) => s.art === "w")) return;
    const w = arbeitsGewicht(x); if (!(w > 0) || (!hat && w < 30)) return;
    const leiter = aufwaermWieZuletzt(x, w, aufwaermLeiter(w, g, n0, x.u), n0); if (!leiter.length) return;
    x.saetze.unshift(...leiter); x.aw0 = leiter.length; warm.add(uebung(x.u).gruppe);
  });
}
// Scheibenrechner: welche Scheiben auf jede Seite der Stange. Ab 3.165 auch Multipresse (eigenes Stangengewicht je Gym) und Pfund-Übungen (Pfund-Scheiben).
const SCHEIBEN = [25, 20, 15, 10, 5, 2.5, 1.25], SCHEIBEN_LB = [45, 35, 25, 10, 5, 2.5];
function scheibenFuer(kg, g = "lh", uid) {
  const lb = !!uid && istLb(uid), in_ = (k) => (lb ? kgZuLb(k) : k), stange = in_(stangeVon(g, uid)); let rest = Math.round(((in_(kg) - stange) / 2) * 100) / 100;
  if (!(rest >= 0)) return null;
  const da = lb ? SCHEIBEN_LB : (S.db.einst.scheiben && S.db.einst.scheiben.length) ? S.db.einst.scheiben : SCHEIBEN;
  const seite = []; for (const p of [...da].sort((a, b) => b - a)) while (rest >= p - 0.001) { seite.push(p); rest = Math.round((rest - p) * 100) / 100; }
  return { stange, seite, rest: Math.round(rest * 200) / 100, einheit: lb ? "lb" : "kg" };
}
// ab 3.217: andere Einheit (Plank statt Bankdrücken) heißt anderer Bereich, sonst stand „8 Sekunden“ da
function neuerBereichFuer(x, u) { if (standardBereich(x.u).einheit !== standardBereich(u).einheit) { x.ziel = standardBereich(u).ziel; x.bis = standardBereich(u).bis; if (S.aktiv.stoppuhr && S.aktiv.uebungen[S.aktiv.stoppuhr.xi] === x) S.aktiv.stoppuhr = null; } }
// Tauschen, wenn schon Sätze fertig sind (ab 3.217): sonst gälten die am alten Gerät geschafften Sätze für die neue Übung (Rekorde, Steigerung)
function tauschWahl(xi, u) {
  const x = S.aktiv.uebungen[xi];
  if (x.u !== u && x.saetze.some((s) => s.ok && s.art !== "w")) { /* ab 3.244 (Fabian: 99 kg bei Kurzhantelflys): auch wenn alle Sätze fertig sind, nie still unter einer anderen Übung eintragen */ S.dialog = { art: "tauschwie", xi, u }; return; }
  S.dialog = null; tauschen(xi, u);
}
function tauschTeilen(xi, u) {
  const a = S.aktiv.uebungen, x = a[xi], fertig = x.saetze.filter((s) => s.ok), rest = x.saetze.filter((s) => !s.ok);
  const offen = rest.length ? rest : fertig.filter((s) => s.art !== "w").map((s) => ({ kg: null, wdh: null, art: s.art || "n", ok: false })); // ab 3.244: schon alles fertig: gleich viele neue Sätze
  const neu = { u, ziel: x.ziel, bis: x.bis, pause: x.pause, ...(x.ss ? { ss: x.ss } : {}), rest: true, saetze: offen };
  mitZeigern(() => { for (const s of offen) { s.kg = null; s.wdh = null; } x.saetze = fertig; a.splice(xi + 1, 0, neu); });
  if (standardBereich(x.u).einheit !== standardBereich(u).einheit) { neu.ziel = standardBereich(u).ziel; neu.bis = standardBereich(u).bis; }
  if (standardBereich(x.u).einheit !== standardBereich(u).einheit && S.aktiv.stoppuhr && S.aktiv.stoppuhr.xi === xi + 1) S.aktiv.stoppuhr = null;
  x.geteilt = true; delete x.ss; S.dialog = null; S.rirFrage = null; S.hinweis = "Getauscht gegen " + uebung(u).name + "."; sichern();
}
function tauschen(xi, u) { const x = S.aktiv.uebungen[xi]; neuerBereichFuer(x, u); x.u = u; delete x.kg; for (const s of x.saetze) if (!s.ok) { s.kg = null; s.wdh = null; } S.hinweis = "Getauscht gegen " + uebung(u).name + "."; sichern(); }
// Stoppuhr für Zeitübungen (ab 3.17, Fabian: „Ausdauerübungen mit einem Timer, den man stoppen kann, wenn man fertig ist, bzw. Stoppuhr bei Plank“).
// Start läuft mit der Startzeit (stimmt auch nach dem Sperren), Stopp trägt die Zeit in Sekunden oder Minuten ein und hakt den Satz ab.
function stoppuhr(xi, si) {
  const A = S.aktiv, l = A.stoppuhr;
  if (l && l.xi === xi && l.si === si) {
    const x = A.uebungen[xi], s = x && x.saetze[si], sek = (jetzt() - l.start) / 1000; A.stoppuhr = null;
    if (!s) { sichern(); return render(); }
    s.wdh = standardBereich(x.u).einheit === "min" ? Math.max(0.1, Math.round(sek / 6) / 10) : Math.max(1, Math.round(sek));
    if (s.kg == null || s.kg === "") s.kg = 0;
    return satzAbhaken(xi, si);
  }
  A.stoppuhr = { xi, si, start: jetzt() }; stoppeTimer(); sichern(); render(); tick();
}
// ab 3.274 (Fabian: Reserve soll spürbar wirken): Nach dem Tipp steht in der Pausenleiste, was sich am nächsten Satz ändert, und das Feld blinkt.
// Felder, in denen schon etwas Eigenes steht, bleiben unberührt und zählen nicht als Änderung.
function reserveFolge(xi, si, r, vorher) {
  const x = S.aktiv.uebungen[xi], ni = vorher ? vorher.ni : -1, vor = "Reserve " + (r >= 4 ? "4+" : r) + ": ", n = ni >= 0 ? x.saetze[ni] : null;
  if (!n) return { text: zwei(vor + "fürs nächste Mal gemerkt", "Reps in reserve " + (r >= 4 ? "4+" : r) + ": saved for next time"), felder: [] };
  const v = vorschlag(x, ni), leer = (a) => n[a] == null || n[a] === "", kgNeu = leer("kg") && v.kg != null && zahl(v.kg) !== zahl(vorher.kg), wdhNeu = leer("wdh") && v.wdh != null && zahl(v.wdh) !== zahl(vorher.wdh);
  const was = [kgNeu ? (istHilfe(x.u) ? zwei("Hilfe ", "assist ") : "") + gewText(x.u, v.kg) : null, wdhNeu ? v.wdh + " " + zwei("Wdh", "reps") : null].filter(Boolean).join(" × ");
  const en = "Reps in reserve " + (r >= 4 ? "4+" : r) + ": ";
  return { text: was ? zwei(vor + "nächster Satz " + was, en + "next set " + was) : zwei(vor + "passt so", en + "keep it"), felder: [kgNeu ? "kg-" + xi + "-" + ni : null, wdhNeu ? "wdh-" + xi + "-" + ni : null].filter(Boolean) };
}
// Der nächste Arbeitssatz derselben Übung und sein Vorschlag vor der Antwort
function reserveVorher(xi, si) {
  const x = S.aktiv.uebungen[xi], ni = x.saetze.findIndex((y, i) => i > si && !y.ok && y.art !== "w" && y.art !== "d");
  if (ni < 0) return { ni };
  const v = vorschlag(x, ni); return { ni, kg: v.kg, wdh: v.wdh };
}
function reserveSetzen(xi, si, r) {
  const s = S.aktiv.uebungen[xi].saetze[si]; if (!s) return;
  const vorher = reserveVorher(xi, si); s.rir = r; S.rirFrage = null;
  const f = reserveFolge(xi, si, r, vorher); S.rirFolge = f.text; S.blink = f.felder; ansage(f.text);
  aktivSichern(); satzHalten(xi, si, render); weiterSichtbar(xi, si);
}
function trainingLoeschen(id) { trainingMerken(id); /* ab 3.88 */ planZurueck(S.db.trainings[id]); /* ab 3.197 */ S.db.trainings[id] = { id, weg: true, t: jetzt(), start: S.db.trainings[id].start }; sichern("t-" + monatVon(S.db.trainings[id].start)); zeige("verlauf"); }

/* Pausentimer: rechnet mit der Endzeit, stimmt also auch nach dem Sperren des Handys */
/* ab 3.159: die laufende Pause übersteht das Neuladen (iPhone beendet die App im Hintergrund), 90-los.js holt sie zurück */
function timerMerken() { ls.set("kb-timer", S.timer); }
function starteTimer(sek) { S.timer = { ende: jetzt() + sek * 1000, dauer: sek * 1000, fertig: false }; timerMerken(); tick(); }
function stoppeTimer() { S.timer = null; S.rirFrage = null; S.rirFolge = null; /* ab 3.274: die Frage gehört zur Pause */ timerMerken(); }
function timerPlus(sek) { if (!S.timer) return; S.timer.ende += sek * 1000; S.timer.dauer = Math.max(1000, S.timer.dauer + sek * 1000); if (S.timer.ende <= jetzt()) stoppeTimer(); else timerMerken(); render(); }
let tickUhr = null;
function tick() {
  clearTimeout(tickUhr);
  if (S.timer && S.timer.ende - jetzt() > (S.timer.dauer || 6e5) + 2000) { S.timer.ende = jetzt() + (S.timer.dauer || 0); timerMerken(); } // ab 3.208: Uhr zurückgestellt, sonst lief die Pause stundenlang
  if (S.timer && !S.timer.fertig && S.timer.ende <= jetzt()) { S.timer.fertig = true; ton("pause"); ansage("Pause vorbei, weiter geht's"); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); setTimeout(() => { if (S.timer && S.timer.fertig) { stoppeTimer(); renderLeise(); } }, 4000); }
  zielSignal();
  zeichneUhren();
  // ab 3.226 (Akku): ohne Pause und Stoppuhr reicht einmal je Sekunde, genau zum Sekundenwechsel
  if (S.timer) tickUhr = setTimeout(tick, 250);
  else if (S.aktiv) tickUhr = setTimeout(tick, S.aktiv.stoppuhr ? 250 : 1010 - Math.max(0, jetzt() - S.aktiv.start) % 1000);
}
// ab 3.131 (Nachtschicht; Wunsch bei Strong: Zeit-Übungen mit Signal): hat die Stoppuhr die Zielzeit erreicht, piepst und vibriert es einmal.
function stoppZiel(xi) { const x = S.aktiv.uebungen[xi]; if (!x) return 0; const s = standardBereich(x.u), ziel = +x.bis || +x.ziel || s.bis; return s.einheit === "min" ? ziel * 60 : ziel; }
function zielSignal() {
  const l = S.aktiv && S.aktiv.stoppuhr; if (!l) return;
  const z = stoppZiel(l.xi); if (!z || (jetzt() - l.start) / 1000 < z) return;
  if (!l.gemeldet) { l.gemeldet = true; ton("pause"); ansage("Zielzeit erreicht"); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
  const b = document.querySelector('[data-k="stoppuhr-' + l.xi + '-' + l.si + '"]'); if (b) b.classList.add("ziel-da");
}
// ab 3.226 (Akku): Text nur schreiben, wenn er sich ändert, jedes Schreiben zeichnet neu. Der Pausenbalken springt einmal je Sekunde mit
// transform statt weich über width (das rechnete das Seitenlayout die ganze Pause lang mit voller Bildrate neu).
function textSetzen(el, t) { if (el.textContent !== t) el.textContent = t; }
function zeichneUhren() {
  const t = document.querySelector("[data-k=timer-zeit]"); if (t && S.timer) { textSetzen(t, S.timer.fertig ? enText("Weiter geht's") : uhr((S.timer.ende - jetzt()) / 1000)); const b = document.querySelector(".timer-balken i"), w = "scaleX(" + Math.max(0, Math.min(1, Math.ceil((S.timer.ende - jetzt()) / 1000) * 1000 / S.timer.dauer)).toFixed(3) + ")"; if (b && b.style.transform !== w) b.style.transform = w; }
  if (S.aktiv) for (const el of document.querySelectorAll("[data-k=dauer]")) textSetzen(el, uhr((jetzt() - S.aktiv.start) / 1000));
  vollZeichnen(); // ab 3.260
  const su = document.querySelector("[data-k=stoppuhr-zeit]"); if (su && S.aktiv && S.aktiv.stoppuhr) textSetzen(su, uhr((jetzt() - S.aktiv.stoppuhr.start) / 1000));
}
let audio = null;
function ton(art) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const toene = art === "rekord" ? [[660, 0], [880, 0.12], [1320, 0.24]] : [[880, 0], [880, 0.35]];
    for (const [f, ab] of toene) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.18, audio.currentTime + ab); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ab + 0.25); o.connect(g).connect(audio.destination); o.start(audio.currentTime + ab); o.stop(audio.currentTime + ab + 0.26); }
  } catch (e) { /* ohne Ton */ }
}
