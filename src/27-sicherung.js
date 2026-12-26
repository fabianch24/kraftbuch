/* ---------- Kraftbuch: Sicherung als Datei (ab 3.199 hier, vorher in 30-ansichten.js) ----------
   Beim Laden gilt: Die Datei wird zuerst ganz geprüft, dann in einem Zug eingemischt. Es wird nie etwas gelöscht oder durch Älteres ersetzt.
   Was hier gelöscht wurde, bleibt gelöscht, bis man es mit „Wiederherstellen“ zurückholt. Einstellungen werden Feld für Feld übernommen.
   S.sicherung = { titel, zeilen, fehler, geloescht } ist die Karte mit dem Ergebnis unter Einstellungen › Daten. Prüfung: tests/sicherung_test.js */
const istEintrag = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const gutesTraining = (x) => Number.isFinite(x.start) && Array.isArray(x.uebungen) && x.uebungen.every((u) => istEintrag(u) && typeof u.u === "string" && Array.isArray(u.saetze) && u.saetze.every(istEintrag));
const SICHER_PRUEFEN = { // was ein Eintrag mindestens braucht, damit die App ihn anzeigen kann; Gelöschtes ({ weg }) braucht nichts
  trainings: gutesTraining, vorlagen: (x) => typeof x.name === "string" && Array.isArray(x.uebungen) && x.uebungen.every((u) => istEintrag(u) && typeof u.u === "string"),
  uebungen: (x) => typeof x.name === "string", essen: (x) => Number.isFinite(x.zeit), koerper: () => true, notizen: () => true };
const zwei = (de, en) => (englisch() ? en : de); // ab 3.199: Sätze mit Zahlen gleich in beiden Sprachen
const anzahlText = (n, eins, viele) => n + " " + (n === 1 ? eins : viele);
function datenZeile(db) {
  const n = (f) => Object.values(db[f] || {}).filter((x) => istEintrag(x) && !x.weg).length;
  return [["trainings", "Training", "Trainings", "workout", "workouts"], ["vorlagen", "Vorlage", "Vorlagen", "template", "templates"], ["uebungen", "eigene Übung", "eigene Übungen", "custom exercise", "custom exercises"],
    ["essen", "Mahlzeit", "Mahlzeiten", "meal", "meals"], ["koerper", "Eintrag zu Körper und Laufen", "Einträge zu Körper und Laufen", "body or running entry", "body and running entries"], ["notizen", "Notiz", "Notizen", "note", "notes"]]
    .map(([f, a, b, c, d]) => (n(f) ? anzahlText(n(f), zwei(a, c), zwei(b, d)) : null)).filter(Boolean).join(", ");
}

async function sicherungSpeichern() {
  const bilder = await koerperBilderSammeln(); // ab 3.64: Fortschrittsfotos liegen nur im Browser, deshalb mit in die Datei
  const essen = await essenBilderSammeln(); // ab 3.170: Essensfotos auch
  const blob = new Blob([JSON.stringify({ ...S.db, abgl: undefined, defekt: ls.get("kb-defekt", undefined), /* ab 3.208 */ ...(bilder ? { koerperbilder: bilder } : {}), ...(essen ? { essenbilder: essen } : {}) }, null, 1)], { type: "application/json" }), a = h("a", { href: URL.createObjectURL(blob), download: "Kraftbuch-Sicherung " + new Date().toISOString().slice(0, 10) + ".json" });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  ls.set("kb-gesichert", jetzt()); // ab 3.63: für die Erinnerung ohne Anmeldung
  S.sicherung = { titel: zwei("Datei erstellt", "File created"), zeilen: [datenZeile(S.db), S.aktiv ? zwei("Das laufende Training ist noch nicht dabei. Beende es und speichere dann noch einmal.", "The workout in progress is not included yet. Finish it and save again.") : null] };
  if (S.ansicht === "mehr") render();
}

const keineSicherung = () => zwei("Diese Datei ist keine Kraftbuch-Sicherung.", "This file is not a Kraftbuch backup.");
// Liest die Datei. Wirft bei Unbrauchbarem, ohne irgendetwas zu ändern; kaputte einzelne Einträge werden gezählt und ausgelassen.
function sicherungLesen(text) {
  let d; try { d = JSON.parse(String(text).replace(/^\uFEFF/, "")); } catch (e) { throw new Error(/"trainings"\s*:/.test(text) ? zwei("Die Datei ist beschädigt oder unvollständig.", "The file is damaged or incomplete.") : keineSicherung()); }
  if (!istEintrag(d) || !istEintrag(d.trainings)) throw new Error(keineSicherung());
  const aus = { felder: {}, kaputt: 0, plan: null, einst: istEintrag(d.einst) ? d.einst : null, koerperbilder: d.koerperbilder, essenbilder: d.essenbilder };
  for (const [feld, gut] of Object.entries(SICHER_PRUEFEN)) {
    const gute = (aus.felder[feld] = {});
    for (const [id, x] of Object.entries(istEintrag(d[feld]) ? d[feld] : {})) { if (istEintrag(x) && (x.weg || gut(x))) gute[id] = x; else if (x != null) aus.kaputt++; }
  }
  if (istEintrag(d.plan) && (d.plan.weg || Array.isArray(d.plan.tage))) aus.plan = d.plan;
  return aus;
}

// Einstellungen: Was hier noch auf der Grundeinstellung steht, kommt aus der Datei, auch wenn hier gerade etwas anderes umgestellt wurde.
// Vorher gingen auf einem neuen Gerät alle Einstellungen still verloren, sobald man dort auch nur die Farbe geändert hatte.
// Zustimmungen und Sichtbarkeit (kiOk, regelnOk, freundeSicht) nur aus einer neueren Datei.
function einstAusSicherung(E, D) {
  if (!D) return false;
  const neuer = (D.t || 0) > (E.t || 0); let anders = false;
  for (const [k, d] of Object.entries(D)) {
    if (k === "t" || d === undefined) continue;
    const l = E[k]; let w = l;
    if (["kiOk", "regelnOk", "freundeSicht"].includes(k)) w = neuer ? d : l;
    else if (["lb", "fav", "ziele", "smOrte", "ort", "schrittJe"].includes(k) && istEintrag(d)) w = neuer ? { ...(l || {}), ...d } : { ...d, ...(l || {}) };
    else if (l === undefined || gleich(l, EINST_START[k]) || neuer) w = d;
    if (w !== undefined && !gleich(w, l)) { E[k] = w; anders = true; }
  }
  if (anders) E.t = jetzt();
  return anders;
}

function sicherungEinmischen(d) {
  const geloescht = [], neu = { trainings: {}, vorlagen: {}, uebungen: {}, essen: {}, koerper: {}, notizen: {} };
  for (const [feld, fremd] of Object.entries(d.felder)) {
    const hier = S.db[feld] || {};
    for (const [id, x] of Object.entries(fremd)) {
      const a = hier[id];
      if (!x.weg && a && (a.weg || (a.geleert && !x.geleert)) && (a.t || 0) >= (x.t || 0)) geloescht.push([feld, id, x]); /* ab 3.245: auch geleerte Trainings */
      else if (!x.weg && (!a || (x.t || 0) > (a.t || 0))) neu[feld][id] = x;
    }
    S.db[feld] = mische(hier, fremd);
  }
  if (d.plan && (!S.db.plan || (d.plan.t || 0) > (S.db.plan.t || 0))) S.db.plan = d.plan; // ab 3.64.1
  const einst = einstAusSicherung(S.db.einst, d.einst);
  for (const tr of Object.values(d.felder.trainings)) if (tr.start) S.offen.add("t-" + monatVon(tr.start));
  if (Object.keys(d.felder.essen).length) S.offen.add("essen");
  return { neu, einst, geloescht };
}

function sicherungLaden(datei) {
  if (!datei) return Promise.resolve();
  const fehler = (text) => { S.sicherung = { titel: zwei("Nicht geladen", "Not loaded"), zeilen: [text, zwei("Es wurde nichts geändert.", "Nothing was changed.")], fehler: true }; render(); };
  return datei.text().then((t) => {
    let d; try { d = sicherungLesen(t); } catch (e) { return fehler(e.message); }
    const r = sicherungEinmischen(d), fotos = Promise.all([koerperBilderLaden(d.koerperbilder), essenBilderLaden(d.essenbilder)]); // ab 3.64: Fotos
    sichern();
    const dazu = datenZeile(r.neu), n = r.geloescht.length;
    S.sicherung = { titel: zwei("Sicherung geladen", "Backup loaded"), geloescht: r.geloescht, fehler: !!(S.speicherVoll || d.kaputt), zeilen: [
      dazu ? zwei("Dazugekommen oder neuer: ", "Added or newer: ") + dazu + "." : zwei("Alles aus der Datei war schon da.", "Everything in the file was already here."),
      r.einst ? zwei("Einstellungen übernommen.", "Settings applied.") : null,
      d.kaputt ? anzahlText(d.kaputt, zwei("beschädigter Eintrag wurde ausgelassen.", "damaged entry was skipped."), zwei("beschädigte Einträge wurden ausgelassen.", "damaged entries were skipped.")) : null,
      n ? anzahlText(n, zwei("Eintrag aus der Datei hast du hier gelöscht. Er bleibt gelöscht.", "entry in the file was deleted here. It stays deleted."), zwei("Einträge aus der Datei hast du hier gelöscht. Sie bleiben gelöscht.", "entries in the file were deleted here. They stay deleted.")) : null,
      S.speicherVoll ? zwei("Achtung: Der Speicher ist voll. Die geladenen Daten sind weg, sobald du die App schließt. Behalte die Datei.", "Warning: storage is full. The loaded data will be gone when you close the app. Keep the file.") : null] };
    S.hinweis = "Sicherung geladen."; const karte = S.sicherung; render();
    return fotos.then((x) => { const weg = x[0] + x[1]; if (weg) { karte.zeilen.push(anzahlText(weg, zwei("Foto ließ sich nicht speichern.", "photo could not be saved."), zwei("Fotos ließen sich nicht speichern.", "photos could not be saved.")) + " " + zwei("Behalte die Datei.", "Keep the file.")); karte.fehler = true; render(); } });
  }).catch((e) => { console.error(e); S.sicherung = { titel: zwei("Beim Laden ging etwas schief", "Something went wrong while loading"), zeilen: [zwei("Behalte die Datei und versuch es noch einmal.", "Keep the file and try again.")], fehler: true }; render(); });
}

// Selbst Gelöschtes aus der Datei zurückholen: mit neuer Zeit, damit es auch gegen das Löschen auf anderen Geräten gilt.
function sicherungZurueckholen() {
  const K = S.sicherung, liste = (K && K.geloescht) || [];
  for (const [feld, id, x] of liste) { S.db[feld][id] = { ...x, t: jetzt() }; if (feld === "trainings") S.offen.add("t-" + monatVon(x.start)); if (feld === "essen") S.offen.add("essen"); }
  sichern();
  S.sicherung = { titel: zwei("Wiederhergestellt", "Restored"), zeilen: [anzahlText(liste.length, zwei("Eintrag ist wieder da.", "entry is back."), zwei("Einträge sind wieder da.", "entries are back."))] }; render();
}

function sicherungErgebnis() {
  const K = S.sicherung; if (!K) return null;
  return h("div", { class: "sicherung-ergebnis stapel eng", "data-k": "sicherung-ergebnis", role: K.fehler ? "alert" : "status" },
    h("strong", { class: K.fehler ? "fehler" : null }, K.titel), K.zeilen.filter(Boolean).map((z) => h("p", { class: "klein" }, z)),
    h("div", { class: "zeile umbruch" }, (K.geloescht || []).length ? knopf(zwei("Gelöschtes wiederherstellen", "Restore deleted"), sicherungZurueckholen, "sicherung-zurueckholen", "klein zweit") : null,
      knopf("OK", () => { S.sicherung = null; render(); }, "sicherung-ok", "klein text-knopf")));
}
