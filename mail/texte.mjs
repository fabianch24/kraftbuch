// Texte der Kraftbuch-Mails (ab 3.31). Seite und Symbol kommen von der eigenen Kraftbuch-Seite. Layout mit Tabellen, damit es in Gmail, Apple Mail und Outlook gleich aussieht.
export const SEITE = "https://fabians-kraftbuch.netlify.app";
const ADRESSE = SEITE.replace("https://", "");
const BLAU = "#2F6BEA", TINTE = "#1d1d1f", LEISE = "#6e6e73", LINIE = "#e6e0d6", PAPIER = "#f5f1ea";
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const vorname = (name) => { const v = String(name || "").replace(/[\r\n<>]/g, " ").trim().split(/\s+/)[0] || ""; return v.slice(0, 30); };
const gruss = (name) => { const v = vorname(name); return v ? "Hallo " + v + "," : "Hallo,"; };

const SCHRITTE = {
  iphone: ["Öffne " + ADRESSE + " in Safari (nicht in einer anderen App).",
    "Tippe auf das Teilen-Symbol (Quadrat mit Pfeil nach oben). Siehst du es nicht, tippe zuerst unten rechts auf die drei Punkte.",
    "Scrolle im Menü nach unten und tippe auf „Zum Home-Bildschirm“.",
    "Tippe oben rechts auf „Hinzufügen“."],
  android: ["Öffne " + ADRESSE + " in Chrome.",
    "Tippe oben rechts auf die drei Punkte.",
    "Tippe auf „App installieren“ (oder „Zum Startbildschirm hinzufügen“) und bestätige mit „Installieren“."],
};
const LOESCHEN = ["iPhone: Halte das Kraftbuch-Symbol gedrückt, tippe auf „App entfernen“ und dann auf „Vom Home-Bildschirm entfernen“.", "Android: Halte das Symbol gedrückt und tippe auf „Deinstallieren“ (oder „Entfernen“)."];
const liste = (a) => a.map((s, i) => (i + 1) + ". " + s).join("\n");

// --- HTML-Bausteine ---
const p = (t, extra = "") => "<p style=\"margin:0 0 14px;font-size:16px;line-height:1.55;color:" + TINTE + ";" + extra + "\">" + t + "</p>";
const schrittHtml = (nr, text) => "<tr><td valign=\"top\" style=\"padding:0 12px 10px 0;width:26px\"><div style=\"width:24px;height:24px;line-height:24px;border-radius:12px;background:" + BLAU + ";color:#fff;font-size:13px;font-weight:600;text-align:center\">" + nr + "</div></td>"
  + "<td valign=\"top\" style=\"padding:0 0 10px;font-size:15px;line-height:1.5;color:" + TINTE + "\">" + text + "</td></tr>";
const schritteHtml = (a) => "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:0 0 6px\">" + a.map((s, i) => schrittHtml(i + 1, esc(s))).join("") + "</table>";
const karte = (titel, inhalt) => "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:0 0 16px;background:" + PAPIER + ";border-radius:12px\"><tr><td style=\"padding:16px 18px 8px\">"
  + "<div style=\"font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:" + LEISE + ";margin-bottom:12px\">" + esc(titel) + "</div>" + inhalt + "</td></tr></table>";
const knopf = (text) => "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:6px 0 22px\"><tr><td style=\"border-radius:10px;background:" + BLAU + "\"><a href=\"" + SEITE + "\" style=\"display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none\">" + esc(text) + "</a></td></tr></table>";
const rahmen = (kopfBild, inhalt, sprache = "de") => "<!doctype html><html lang=\"" + sprache + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head><body style=\"margin:0;padding:0;background:#ebe6dc\">"
  + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#ebe6dc\"><tr><td align=\"center\" style=\"padding:24px 12px\">"
  + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:560px;background:#ffffff;border-radius:16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif\">"
  + "<tr><td style=\"padding:28px 32px 0\">" + kopfBild + "</td></tr>"
  + "<tr><td style=\"padding:20px 32px 8px\">" + inhalt + "</td></tr>"
  + "<tr><td style=\"padding:0 32px 28px\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"border-top:1px solid " + LINIE + "\"><tr><td style=\"padding:16px 12px 0 0;width:44px\">"
  + "<img src=\"" + SEITE + "/icon-192.png\" width=\"36\" height=\"36\" alt=\"Kraftbuch\" style=\"border-radius:9px;display:block\"></td>"
  + "<td style=\"padding-top:16px;font-size:13px;line-height:1.4;color:" + LEISE + "\"><strong style=\"color:" + TINTE + "\">Kraftbuch</strong><br><a href=\"" + SEITE + "\" style=\"color:" + LEISE + ";text-decoration:none\">" + esc(ADRESSE) + "</a></td></tr></table></td></tr>"
  + "</table></td></tr></table></body></html>";
const titel = (t) => "<h1 style=\"margin:0 0 16px;font-size:24px;line-height:1.25;font-weight:700;color:" + TINTE + "\">" + esc(t) + "</h1>";
const unterschrift = "<p style=\"margin:20px 0 0;font-size:16px;line-height:1.5;color:" + TINTE + "\">Danke, dass du dabei bist.<br><strong>Fabian</strong></p>";

// Willkommensmail der Store-App: Sie ist schon installiert, also keine Anleitung zum Home-Bildschirm, sondern die ersten Schritte.
const APP_TEXTE = {
  de: { betreff: "Willkommen im Kraftbuch", gruss, einleitung: "schön, dass du im Kraftbuch dabei bist. So fängst du an:", karte: "Die ersten Schritte",
    schritte: ["Wähle eine Vorlage oder leg deinen eigenen Plan an und starte dein Training.",
      "Trag Gewicht und Wiederholungen ein und hake den Satz ab. Die Pausenuhr läuft dann von selbst.",
      "Unter „Fortschritt“ siehst du, wie du stärker wirst."],
    danach: "Du bist angemeldet, deine Trainings werden also in deinem Konto gesichert. Fragen oder Ideen? Antworte einfach auf diese Mail.", schluss: "Viel Erfolg beim Training!" },
  en: { betreff: "Welcome to Kraftbuch", gruss: (name) => { const v = vorname(name); return v ? "Hi " + v + "," : "Hi,"; }, einleitung: "great to have you in Kraftbuch. Here is how to get started:", karte: "First steps",
    schritte: ["Pick a template or create your own plan and start your workout.",
      "Enter weight and reps and tick off the set. The rest timer then starts by itself.",
      "Open “Progress” to see how you get stronger."],
    danach: "You are signed in, so your workouts are backed up to your account. Questions or ideas? Just reply to this email.", schluss: "Enjoy your training!" },
};
function willkommenApp(name, sprache) {
  const T = APP_TEXTE[sprache];
  const text = T.gruss(name) + "\n\n" + T.einleitung + "\n\n" + liste(T.schritte) + "\n\n" + T.danach + "\n\n" + T.schluss + "\nFabian\n";
  const html = rahmen("<img src=\"" + SEITE + "/icon-192.png\" width=\"64\" height=\"64\" alt=\"Kraftbuch\" style=\"border-radius:15px;display:block\">",
    titel(T.betreff) + p(esc(T.gruss(name))) + p(T.einleitung) + karte(T.karte, schritteHtml(T.schritte)) + p(T.danach)
    + p(T.schluss, "margin:0") + unterschrift.replace("Danke, dass du dabei bist.<br>", ""), sprache);
  return { betreff: T.betreff, text, html };
}

export function willkommen(name, { app = false, sprache = "de" } = {}) {
  if (app) return willkommenApp(name, sprache === "en" ? "en" : "de");
  const text = gruss(name) + "\n\nschön, dass du im Kraftbuch dabei bist. Damit es sich wie eine richtige App anfühlt (eigenes Symbol, ohne Browserleiste, schneller Start), leg dir die Seite auf den Home-Bildschirm. Das dauert eine halbe Minute.\n\n"
    + "iPhone (Safari)\n" + liste(SCHRITTE.iphone) + "\n\nAndroid (Chrome)\n" + liste(SCHRITTE.android)
    + "\n\nDanach startest du das Kraftbuch über das neue Symbol. Fragt es dort noch einmal nach der Anmeldung (am iPhone üblich), melde dich im Profil an, dann sind deine Trainings da.\n\nViel Erfolg beim Training!\nFabian\n\nKraftbuch · " + ADRESSE + "\n";
  const html = rahmen("<img src=\"" + SEITE + "/icon-192.png\" width=\"64\" height=\"64\" alt=\"Kraftbuch\" style=\"border-radius:15px;display:block\">",
    titel("Willkommen im Kraftbuch") + p(esc(gruss(name))) + p("schön, dass du dabei bist. Damit sich das Kraftbuch wie eine richtige App anfühlt (eigenes Symbol, ohne Browserleiste, schneller Start), leg es dir auf den Home-Bildschirm. Das dauert eine halbe Minute.")
    + karte("iPhone · Safari", schritteHtml(SCHRITTE.iphone)) + karte("Android · Chrome", schritteHtml(SCHRITTE.android))
    + p("Danach startest du das Kraftbuch über das neue Symbol. Fragt es dort noch einmal nach der Anmeldung (am iPhone üblich), melde dich im Profil an, dann sind deine Trainings da.") + knopf("Kraftbuch öffnen")
    + p("Viel Erfolg beim Training!", "margin:0") + unterschrift.replace("Danke, dass du dabei bist.<br>", ""));
  return { betreff: "Willkommen im Kraftbuch: so nutzt du es als App", text, html };
}

export function neuesSymbol(name) {
  const text = gruss(name) + "\n\nich habe dem Kraftbuch ein neues App-Symbol gegeben (Bild: " + SEITE + "/icon-512.png).\n\n"
    + "Damit du es siehst, musst du die App einmal löschen und neu hinzufügen, denn dein Handy merkt sich das alte Symbol. Deine Daten gehen dabei nicht verloren, sie liegen in deinem Konto.\n\n"
    + "1. Öffne das Kraftbuch noch einmal mit Internet, damit alles gespeichert ist.\n2. App löschen:\n   " + LOESCHEN.join("\n   ")
    + "\n3. Seite im Browser öffnen und neu hinzufügen:\n\niPhone (Safari)\n" + liste(SCHRITTE.iphone) + "\n\nAndroid (Chrome)\n" + liste(SCHRITTE.android)
    + "\n4. Melde dich an und tippe im Kraftbuch auf „Alte Daten übernehmen“ (auf der Profilseite). Dann kommen deine bisherigen Trainings, dein Essen, deine Posts und deine Freunde mit.\n\nDanke, dass du dabei bist.\nFabian\n\nKraftbuch · " + ADRESSE + "\n";
  const html = rahmen("<img src=\"" + SEITE + "/icon-512.png\" width=\"96\" height=\"96\" alt=\"Neues Kraftbuch-Symbol\" style=\"border-radius:22px;display:block\">",
    titel("Das Kraftbuch hat ein neues App-Symbol") + p(esc(gruss(name))) + p("ich habe dem Kraftbuch ein neues <strong>App-Symbol</strong> gegeben, das du oben siehst. Damit du es auch auf deinem Handy siehst, musst du die App einmal löschen und neu hinzufügen, denn dein Handy merkt sich das alte Symbol. Deine Daten gehen dabei nicht verloren, sie liegen in deinem Konto.")
    + karte("1 · Vorbereiten", p("Öffne das Kraftbuch noch einmal mit Internet, damit alles gespeichert ist.", "font-size:15px"))
    + karte("2 · App löschen", "<p style=\"margin:0 0 8px;font-size:15px;line-height:1.5\"><strong>iPhone:</strong> " + esc(LOESCHEN[0].replace("iPhone: ", "")) + "</p><p style=\"margin:0 0 10px;font-size:15px;line-height:1.5\"><strong>Android:</strong> " + esc(LOESCHEN[1].replace("Android: ", "")) + "</p>")
    + karte("3 · Neu hinzufügen · iPhone (Safari)", schritteHtml(SCHRITTE.iphone)) + karte("3 · Neu hinzufügen · Android (Chrome)", schritteHtml(SCHRITTE.android))
    + karte("4 · Daten holen", p("Melde dich an und tippe im Kraftbuch auf <strong>„Alte Daten übernehmen“</strong> (auf der Profilseite). Dann kommen deine bisherigen Trainings, dein Essen, deine Posts und deine Freunde mit.", "font-size:15px"))
    + knopf("Kraftbuch öffnen") + unterschrift);
  return { betreff: "Das Kraftbuch hat ein neues App-Symbol", text, html };
}
