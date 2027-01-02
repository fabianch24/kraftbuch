/* ---------- Lange drücken (ab 3.259, Fabian: „dass viel mehr damit erreicht werden kann … alles noch sehr internetseitenmäßig“) ----------
   Langer Druck (oder rechte Maustaste) öffnet ein Menü von unten mit den Aktionen zu dem, was man gerade hält. Die Geste selbst steckt in 34-gesten.js
   (data-lang/onlang). Alles hier geht auch ohne langes Drücken über die sichtbaren Knöpfe, das Menü ist nur die Abkürzung.
   Einträge: [Text, Funktion, data-k, rot]; leere Einträge fallen weg. Das Menü ist vor der Funktion schon zu. */
function halten(titel, eintraege) {
  return { "data-lang": "", onlang: () => {
    if (S.dialog) return;
    const aktionen = eintraege().filter(Boolean).map(([text, fn, k, rot]) => [text, () => { S.dialog = null; render(); fn(); }, k, rot]);
    if (!aktionen.length) return;
    S.dialog = { art: "aktion", titel, aktionen }; render();
  } };
}
const haltenVorlage = (v) => halten(v.name, () => [
  ["Starten", () => starteTraining(v), "halt-start"],
  ["Bearbeiten", () => zeige("vorlage", { id: v.id }), "halt-bearbeiten"],
  ["Duplizieren", () => vorlageDuplizieren(v), "halt-duplizieren"],
  v.uebungen.length ? ["Als Link teilen", () => teilenOeffnen("v", v.name, [v]), "halt-teilen"] : null,
  ["Löschen", () => { wegMitRueck("vorlagen", v.id, {}, "Vorlage gelöscht."); sichern(); render(); }, "halt-loeschen", true]]);
const haltenTraining = (tr) => halten(tr.name + " · " + datumText(tr.start), () => [
  ["Ansehen", () => zeige("tr", { id: tr.id }), "halt-ansehen"],
  ["Nochmal so trainieren", () => starteTraining({ id: null, name: tr.name, uebungen: uebungenAus(tr) }), "halt-nochmal"],
  ["Als Vorlage", () => alsVorlage(tr), "halt-vorlage"],
  ["Als Bild teilen", () => trainingTeilen(tr), "halt-bild"],
  ["Bearbeiten", () => { S.trEdit = tr.id; zeige("tr", { id: tr.id }); }, "halt-bearbeiten"],
  ["Löschen", () => { S.dialog = { art: "loeschen", id: tr.id }; render(); }, "halt-loeschen", true]]);
function haltenUebung(u) {
  return halten(u.name, () => { const id = bevorzugteVariante(u.id), fav = !!((S.db.einst.fav || {})[u.id]);
    return [
      ["Ansehen", () => zeige("uebung", { id }), "halt-ansehen"],
      S.aktiv ? ["Ins laufende Training", () => { uebungenDazu([id]); trainingOeffnen(); }, "halt-dazu"]
        : ["Damit Training starten", () => { starteTraining(null); uebungenDazu([id]); }, "halt-dazu"],
      [fav ? "Aus Favoriten entfernen" : "Zu Favoriten", () => { const f = { ...(S.db.einst.fav || {}) }; if (fav) delete f[u.id]; else f[u.id] = true; S.db.einst.fav = f; S.db.einst.t = jetzt(); sichern(); render(); }, "halt-fav"]];
  });
}
const haltenSatz = (x, xi, s, si) => halten(uebung(x.u).name + " · " + zwei("Satz ", "Set ") + (si + 1), () => [
  ["Art und Pause", () => { S.dialog = { art: "satzart", xi, si }; render(); }, "halt-art"],
  ["Satz verdoppeln", () => { mitZeigern(() => x.saetze.splice(si + 1, 0, { ...neuerSatz(), kg: s.kg, wdh: s.wdh, art: s.art || "n", ...(s.pause ? { pause: s.pause } : {}) })); S.rirFrage = null; aktivSichern(); render(); }, "halt-doppelt"],
  ["Satz löschen", () => satzWeg(xi, si), "halt-loeschen", true]]);
const haltenEssen = (e, bearbeiten) => halten((ESSEN_ART_NAME[e.art] || "Mahlzeit") + " · " + datumText(e.zeit), () => [
  ["Bearbeiten", bearbeiten, "halt-bearbeiten"],
  ["Nochmal essen", () => essenNochmal(e), "halt-nochmal"],
  e.foto && S.nutzer && !e.gepostet ? ["Im Feed posten", () => essenPosten(e.id), "halt-posten"] : null,
  [e.gepostet ? "Löschen (auch im Feed)" : "Löschen", () => essenLoeschen(e.id), "halt-loeschen", true]]);
const haltenLauf = (e) => halten((e.lauf.art || "Lauf") + " · " + datumText(e.datum), () => [
  ["Bearbeiten", () => laufBearbeiten(e), "halt-bearbeiten"],
  ["Im Feed posten", () => { S.dialog = { art: "posten", id: e.id }; render(); }, "halt-posten"],
  ["Löschen", () => laufLoeschen(e.id), "halt-loeschen", true]]);
// Schnellwahl auf den Reitern, wie beim Gedrückthalten eines App-Symbols
function haltenReiter(id) {
  if (id === "training") return halten("Training", () => { const P = aktiverPlan(), n = P && planNaechster(P);
    return S.aktiv ? [["Zum laufenden Training", trainingOeffnen, "halt-laeuft"]] : [
      n ? [zwei(n.name + " starten", "Start " + n.name), () => starteTraining(n), "halt-plantag"] : null,
      ["Leeres Training starten", () => starteTraining(null), "halt-leer"],
      laufenAn() ? ["Lauf eintragen", () => { S.laufForm = laufLeer(); S.laufAuf = true; zeige("laufen"); }, "halt-lauf"] : null]; });
  if (id === "fortschritt") return halten("Fortschritt", () => [["Verlauf", () => zeige("verlauf"), "halt-verlauf"], ["Training nachtragen", () => { S.dialog = { art: "wahl", fuer: "tr-neu", gew: [] }; render(); }, "halt-nachtragen"]]);
  if (id === "profil") return halten("Profil", () => [["Einstellungen", () => zeige("mehr"), "halt-einstellungen"], ["Studien", () => zeige("studien"), "halt-studien"]]);
  return {};
}
