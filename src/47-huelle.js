/* ---------- App-Hülle für App Store und Google Play (Ordner huelle/) ----------
   Läuft nur, wenn huelle/bruecke.js window.KB_HUELLE gesetzt hat. Im Browser tut dieser Teil nichts.
   HUELLE.pause(...)    Mitteilung mit Ton zum Pausenende einplanen, klappt auch bei gesperrtem Handy; dazu die laufende Pausenuhr auf dem Sperrbildschirm
   HUELLE.pauseWeg()    wieder abbestellen
   HUELLE.anmeldung     womit man sich hier anmelden kann, z. B. ["apple", "google"]; leer, solange die Firebase-Datei der App fehlt
   HUELLE.nachweis(art) öffnet die Kontoauswahl des Handys, liefert den Nachweis für Firebase
   HUELLE.zurueck       Zurück-Geste oder -Taste von Android; false = die App tritt in den Hintergrund */
function huellePause() {
  const t = S.timer, an = S.db.einst.pauseMeldung !== false;
  if (!t || t.fertig || !an) return HUELLE.pauseWeg();
  const n = naechsterSatz();
  const satz = n ? enText("Als Nächstes") + ": " + enText(n.name) + (n.wert ? " · " + enText(n.wert) : "") : "";
  HUELLE.pause({ ende: t.ende, beginn: t.ende - t.dauer, titel: enText("Pause vorbei"), text: satz || enText("Weiter geht's"), uhr: { titel: enText("Pause läuft"), text: satz } });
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
// Beim Sperren den nächsten Satz auffrischen: Gewicht oder Reihenfolge können sich in der Pause geändert haben.
if (HUELLE) document.addEventListener("visibilitychange", () => { if (document.hidden && S.timer && !S.timer.fertig && S.timer.ende > jetzt()) huellePause(); });
function huelleNeu() { if (S.timer) huellePause(); renderLeise(); if (S.dialog) render(); }
function huelleKarte(karte, schalter, setz) { // Einstellungen › Training
  const R = HUELLE.rechte, an = S.db.einst.pauseMeldung !== false && R.mitteilung !== "denied" && R.mitteilung !== "prompt";
  return karte("Wenn das Handy gesperrt ist",
    schalter("pause-meldung", "Pausenende melden", "Uhr auf dem Sperrbildschirm, am Ende mit Ton", an, (x) => { setz("pauseMeldung", x); if (x && R.mitteilung !== "granted") huelleErlauben(); else huellePause(); }),
    R.mitteilung === "denied" ? h("p", { class: "mini leise" }, "Mitteilungen sind für das Kraftbuch ausgeschaltet. Einschalten kannst du sie in den Einstellungen deines Handys.") : null,
    an && R.puenktlich === "denied" ? knopf("Pünktlichen Ton erlauben", async () => { await HUELLE.puenktlich(); huelleNeu(); }, "huelle-puenktlich-mehr", "klein zweit") : null);
}

/* Ausgelassener Trainingstag: freiwillig, je Gerät (ls "kb-ausfall" = seit wann an). Ohne Server: Für die nächsten geplanten Tage (einst.kalender)
   ist eine Mitteilung am Morgen danach vorgemerkt, beim Öffnen und Verlassen der App wird neu gerechnet. Wer trainiert hat, bekommt keine.
   Höchstens drei im Voraus: Wer die App länger nicht öffnet, hört danach nichts mehr. */
const AUSFALL_UHR = 10;
const ausfallAn = () => ls.get("kb-ausfall", 0);
function ausfallListe() {
  const seit = ausfallAn(), K = S.db.einst.kalender; if (!seit || !K || !(K.tage || []).length) return [];
  const [hh, mm] = kalenderWahl().zeit.split(":").map(Number), trainiert = new Set(trainingsNeu().map((t) => tagSchluessel(new Date(t.start))));
  for (const k in laufTage()) trainiert.add(k);
  if (S.aktiv) trainiert.add(tagSchluessel(new Date(S.aktiv.start)));
  const aus = [], d = new Date(jetzt()); d.setHours(hh, mm, 0, 0); d.setDate(d.getDate() - 1);
  for (let i = 0; i < 30 && aus.length < 3; i++, d.setDate(d.getDate() + 1)) {
    const wt = (d.getDay() + 6) % 7, vor = new Date(d), nach = new Date(d); vor.setDate(vor.getDate() - 1); nach.setDate(nach.getDate() + 1); nach.setHours(AUSFALL_UHR, 0, 0, 0);
    if (!K.tage.includes(wt) || d.getTime() < seit || nach.getTime() <= jetzt()) continue;
    // am Tag selbst, am Morgen danach oder (außerhalb des Plans) am Tag davor trainiert: nichts ausgelassen
    if (trainiert.has(tagSchluessel(d)) || trainiert.has(tagSchluessel(nach)) || (!K.tage.includes((wt + 6) % 7) && trainiert.has(tagSchluessel(vor)))) continue;
    aus.push({ wann: nach.getTime(), titel: enText("Gestern war Trainingstag"), text: enText("Kein Stress. Wenn es heute passt, geht es da weiter, wo du warst.") });
  }
  return aus;
}
function ausfallPlanen() { if (HUELLE && HUELLE.erinnern) HUELLE.erinnern(ausfallListe()); }
async function ausfallSchalten(an) {
  if (!an) { ls.del("kb-ausfall"); render(); return ausfallPlanen(); }
  ls.set("kb-ausfall", jetzt()); kalenderSetzen({}); // die gezeigten Tage gelten, auch ohne dass man sie angetippt hat
  if (HUELLE.rechte.mitteilung === "prompt") await HUELLE.erlauben();
  ausfallPlanen(); huelleNeu();
}
function ausfallSchalter() {
  const R = HUELLE.rechte, gewuenscht = !!ausfallAn(), an = gewuenscht && R.mitteilung === "granted";
  return h("div", { class: "stapel eng" }, h("label", { class: "schalter" }, h("span", { class: "dehn stapel eng" }, h("span", null, "Erinnern, wenn ein Tag ausfällt"),
    h("span", { class: "mini leise" }, "Eine Mitteilung am Morgen danach, nur wenn du nicht trainiert hast")),
    h("input", { type: "checkbox", "data-k": "ausfall-melden", checked: an, onchange: (e) => ausfallSchalten(e.target.checked) })),
    R.mitteilung === "denied" ? h("p", { class: "mini leise" }, "Mitteilungen sind für das Kraftbuch ausgeschaltet. Einschalten kannst du sie in den Einstellungen deines Handys.") : null);
}

// Android öffnet den Kalender mit einem ausgefüllten Serientermin. Ohne Kalender-App bleibt die Datei.
function huelleKalender() {
  const W = kalenderWahl(), [hh, mm] = W.zeit.split(":").map(Number), tage = W.tage.slice().sort(), P = aktiverPlan(), d = new Date(jetzt());
  d.setHours(hh, mm, 0, 0); while (!tage.includes((d.getDay() + 6) % 7) || d.getTime() < jetzt()) d.setDate(d.getDate() + 1);
  const namen = P ? P.tage.map((id) => S.db.vorlagen[id]).filter((v) => v && !v.weg).map((v) => enText(v.name)) : [];
  kalenderGesehen(); render();
  return HUELLE.kalender({ beginn: d.getTime(), ende: d.getTime() + kalenderDauer() * 60000, regel: "FREQ=WEEKLY;BYDAY=" + tage.map((t) => ["MO", "TU", "WE", "TH", "FR", "SA", "SU"][t]).join(","),
    titel: "Training", text: enText("Geplant im Kraftbuch") + (namen.length ? ": " + namen.join(" · ") : "") }).catch(kalenderDatei);
}

/* Anmeldung (Fabian, 24.12.2026: Ja). Das Handy zeigt die Kontoauswahl, angemeldet wird wie im Web bei Firebase. Dasselbe Google-Konto bekommt also dieselben Daten.
   Apple gibt es nur in der iPhone-App: Pflicht neben Google (Apple 4.8). Browser und Android kennen nur Google. */
const APPLE_LOGO = "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701";
function anmeldeKnoepfe(k, cls) {
  if (!HUELLE) return knopf("Mit Google anmelden", anmelden, k, cls);
  const google = knopf("Mit Google anmelden", () => huelleAnmelden("google"), k, cls);
  if (!HUELLE.anmeldung.includes("apple")) return google;
  const NS = "http://www.w3.org/2000/svg", logo = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  logo.setAttribute("viewBox", "0 0 24 24"); logo.setAttribute("class", "apple-logo"); logo.setAttribute("aria-hidden", "true"); p.setAttribute("d", APPLE_LOGO); logo.append(p);
  const apple = knopf("Mit Apple anmelden", () => huelleAnmelden("apple"), k + "-apple", cls.replace("haupt", "apple")); apple.prepend(logo);
  return h("div", { class: "stapel anmelde-knoepfe" }, apple, google);
}
// getAuth lädt Googles Anmeldefenster mit und bleibt in der iPhone-Hülle hängen. Hier reicht der Speicher.
function huelleAuth(au, app) { return au.initializeAuth(app, { persistence: [au.indexedDBLocalPersistence, au.browserLocalPersistence] }); }
async function huelleNachweis(art) {
  const n = await HUELLE.nachweis(art);
  return { ...n, fuerFirebase: art === "apple" ? new FB.au.OAuthProvider("apple.com").credential({ idToken: n.idToken, rawNonce: n.nonce }) : FB.au.GoogleAuthProvider.credential(n.idToken, n.accessToken || null) };
}
async function huelleAnmelden(art) {
  if (S.meldetAn) return; S.fehler = null;
  if (!HUELLE.anmeldung.length) { S.fehler = "Die Anmeldung kommt in dieser App noch. Bis dahin bleiben deine Daten auf diesem Gerät."; return render(); }
  if (FB.auth && FB.auth.currentUser && !S.nutzer) return kontoGemeldet(FB.auth.currentUser); // Frage nach dem zweiten Konto weggetippt: noch einmal stellen
  S.meldetAn = true;
  try {
    try { await fbLaden(); } catch (e) { S.fehler = "Die Anmeldung lädt gerade nicht. Bist du online?"; return; }
    const n = await huelleNachweis(art), { user } = await FB.au.signInWithCredential(FB.auth, n.fuerFirebase);
    // Apple nennt den Namen nur beim allerersten Mal, Firebase übernimmt ihn nicht von selbst
    if (n.name && !user.displayName) { await FB.au.updateProfile(user, { displayName: n.name }).catch(() => {}); if (S.nutzer) ls.set("kb-angemeldet", { uid: user.uid, displayName: user.displayName || "" }); }
  } catch (e) {
    const code = String((e && e.code) || "");
    S.fehler = /SIGN_IN_CANCELED|SIGN_IN_REPLACED/.test(code) ? null : /account-exists-with-different-credential/.test(code) ? "Mit dieser Mailadresse gibt es schon ein Konto. Melde dich mit Google an."
      : /CREDENTIAL_NOT_AVAILABLE/.test(code) ? "Auf diesem Handy ist kein Google-Konto eingerichtet." : /network/.test(code) ? "Die Anmeldung lädt gerade nicht. Bist du online?" : "Anmeldung hat nicht geklappt (" + (code || "Fehler") + "). Versuch es noch einmal.";
  } finally { S.meldetAn = false; render(); }
}
// Vor dem Löschen noch einmal bestätigen. Bei Apple auch den Zugang der App widerrufen (Pflicht seit 2022); klappt das nicht, wird trotzdem gelöscht.
async function huelleBestaetigen(u) {
  const apple = HUELLE.anmeldung.includes("apple") && u.providerData.some((x) => x.providerId === "apple.com"), n = await huelleNachweis(apple ? "apple" : "google");
  await FB.au.reauthenticateWithCredential(u, n.fuerFirebase);
  if (apple && n.code) try {
    // Das Web-SDK kann nur Zugangsschlüssel widerrufen, das iPhone liefert aber einen Einmalcode. Deshalb derselbe Aufruf wie im iOS-SDK von Firebase.
    await fetch("https://identitytoolkit.googleapis.com/v2/accounts:revokeToken?key=" + FB.app.options.apiKey, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ providerId: "apple.com", tokenType: "CODE", token: n.code, idToken: await u.getIdToken() }) });
  } catch (e) { /* dann bleibt nur ein Eintrag in den iPhone-Einstellungen */ }
}
if (HUELLE) {
  HUELLE.zurueck = () => {
    if (S.dialog || document.querySelector("[data-k=zurueck]")) { zurueckWischen(); return true; }
    if (S.ansicht !== "training") { zeige("training"); return true; }
    return false;
  };
  setTimeout(ausfallPlanen, 0);
  document.addEventListener("visibilitychange", ausfallPlanen);
  setTimeout(huellePause, 0); // nach dem Neuladen: laufende Pause wieder einplanen, alte Mitteilung weg
  HUELLE.neuGeprueft = () => { if (S.ansicht === "mehr") renderLeise(); }; // Rechte in den Handy-Einstellungen geändert
}
