/* ---------- App-Hülle für App Store und Google Play (Ordner huelle/) ----------
   Läuft nur, wenn huelle/bruecke.js window.KB_HUELLE gesetzt hat. Im Browser tut dieser Teil nichts.
   HUELLE.pause(...)    Mitteilung mit Ton zum Pausenende einplanen, klappt auch bei gesperrtem Handy
   HUELLE.pauseWeg()    wieder abbestellen
   HUELLE.zurueck       Zurück-Geste oder -Taste von Android; false = die App tritt in den Hintergrund */
function huellePause() {
  const t = S.timer, an = S.db.einst.pauseMeldung !== false;
  if (!t || t.fertig || !an) return HUELLE.pauseWeg();
  const n = naechsterSatz();
  HUELLE.pause({ ende: t.ende, titel: enText("Pause vorbei"), text: n ? enText("Als Nächstes") + ": " + enText(n.name) + (n.wert ? " · " + enText(n.wert) : "") : enText("Weiter geht's") });
  if (HUELLE.rechte.mitteilung === "prompt" && !ls.get("kb-huelle-gefragt", false) && !S.dialog) setTimeout(huelleFragen, 900); // erst das Abhaken zu Ende zeichnen
}
// Einmal in eigenen Worten fragen, bevor das Handy fragt: iOS zeigt seine Frage nur ein einziges Mal.
function huelleFragen() {
  if (S.dialog || !S.timer || tipptGerade()) return; // sonst bei der nächsten Pause
  ls.set("kb-huelle-gefragt", true);
  S.dialog = { art: "aktion", titel: "Soll dein Handy klingeln, wenn die Pause vorbei ist? Das klappt dann auch bei gesperrtem Bildschirm.", aktionen: [["Ja, Bescheid geben", huelleErlauben, "huelle-ja"]] };
  render();
}
async function huelleErlauben() {
  S.dialog = null; render();
  await HUELLE.erlauben();
  if (HUELLE.rechte.mitteilung === "granted" && HUELLE.rechte.puenktlich === "denied") S.dialog = { art: "aktion", titel: "Damit der Ton pünktlich kommt, braucht Android noch „Wecker und Erinnerungen“ für das Kraftbuch.", aktionen: [["Einstellung öffnen", async () => { S.dialog = null; render(); await HUELLE.puenktlich(); huelleNeu(); }, "huelle-puenktlich"]] };
  huelleNeu();
}
function huelleNeu() { if (S.timer) huellePause(); renderLeise(); if (S.dialog) render(); }
function huelleKarte(karte, schalter, setz) { // Einstellungen › Training
  const R = HUELLE.rechte, an = S.db.einst.pauseMeldung !== false && R.mitteilung !== "denied" && R.mitteilung !== "prompt";
  return karte("Wenn das Handy gesperrt ist",
    schalter("pause-meldung", "Pausenende melden", "Mit Ton und Mitteilung auf dem Sperrbildschirm", an, (x) => { setz("pauseMeldung", x); if (x && R.mitteilung !== "granted") huelleErlauben(); else huellePause(); }),
    R.mitteilung === "denied" ? h("p", { class: "mini leise" }, "Mitteilungen sind für das Kraftbuch ausgeschaltet. Einschalten kannst du sie in den Einstellungen deines Handys.") : null,
    an && R.puenktlich === "denied" ? knopf("Pünktlichen Ton erlauben", async () => { await HUELLE.puenktlich(); huelleNeu(); }, "huelle-puenktlich-mehr", "klein zweit") : null);
}
if (HUELLE) {
  HUELLE.zurueck = () => {
    if (S.dialog || document.querySelector("[data-k=zurueck]")) { zurueckWischen(); return true; }
    if (S.ansicht !== "training") { zeige("training"); return true; }
    return false;
  };
  setTimeout(huellePause, 0); // nach dem Neuladen: laufende Pause wieder einplanen, alte Mitteilung weg
  HUELLE.neuGeprueft = () => { if (S.ansicht === "mehr") renderLeise(); }; // Rechte in den Handy-Einstellungen geändert
}
