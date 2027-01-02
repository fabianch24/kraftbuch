// Mailversand des Kraftbuchs (mail): SMTP-Dialog gegen einen nachgestellten Server, Texte, Ausweis-Prüfung. Aufruf: node tests/mail_test.mjs
import net from "node:net";
import { sendeMail, baueMail, gueltig } from "../mail/smtp.mjs";
import { willkommen, neuesSymbol, vorname } from "../mail/texte.mjs";
import { pruefeAusweis } from "../mail/ausweis.mjs";
import { meldung, bremse } from "../mail/meldung.mjs";
import { lege, nachsenden, HALTBAR } from "../mail/warteschlange.mjs";
let fehler = 0; const ok = (b, t) => { console.log((b ? "OK   " : "FEHLER ") + t); if (!b) fehler++; };

function fakeServer({ auth = "235 ok", rcpt = "250 ok" } = {}) {
  const log = []; let daten = "";
  const srv = net.createServer((s) => {
    s.write("220 fake ready\r\n"); let puffer = "", inData = false;
    s.on("data", (d) => { puffer += d; let i;
      while ((i = puffer.indexOf("\r\n")) >= 0) { const z = puffer.slice(0, i); puffer = puffer.slice(i + 2);
        if (inData) { if (z === ".") { inData = false; s.write("250 queued\r\n"); } else daten += z + "\r\n"; continue; }
        log.push(z.startsWith("AUTH") ? "AUTH" : z);
        if (z.startsWith("EHLO")) s.write("250-fake\r\n250-AUTH PLAIN\r\n250 8BITMIME\r\n");
        else if (z.startsWith("AUTH")) s.write(auth + "\r\n");
        else if (z.startsWith("MAIL")) s.write("250 ok\r\n");
        else if (z.startsWith("RCPT")) s.write(rcpt + "\r\n");
        else if (z === "DATA") { inData = true; s.write("354 go\r\n"); }
        else if (z === "QUIT") s.end("221 bye\r\n"); } });
  });
  return new Promise((res) => srv.listen(0, "127.0.0.1", () => res({ srv, log, daten: () => daten, port: srv.address().port })));
}
const verb = (port) => () => net.connect(port, "127.0.0.1");

(async () => {
  let f = await fakeServer(); const m = neuesSymbol("Anna Beispiel");
  await sendeMail({ konto: "absender@gmail.com", passwort: "geheim", an: "anna@example.com", betreff: m.betreff, text: m.text, html: m.html, vonName: "Fabians Kraftbuch", verbinde: verb(f.port) });
  await new Promise((r) => setTimeout(r, 100));
  ok(f.log.join("|") === "EHLO kraftbuch|AUTH|MAIL FROM:<absender@gmail.com>|RCPT TO:<anna@example.com>|DATA|QUIT", "SMTP-Ablauf: EHLO, Anmeldung, Absender, Empfänger, Daten");
  const nachricht = f.daten(); ok(/^Subject: Das Kraftbuch hat ein neues App-Symbol/m.test(nachricht) && /multipart\/alternative/.test(nachricht) && !nachricht.includes("geheim"), "Nachricht hat Betreff, Text und HTML, das Passwort steht nicht darin");
  const html = Buffer.from(nachricht.split("text/html; charset=UTF-8")[1].split("\r\n\r\n")[1].split("--kb-")[0].replace(/\s/g, ""), "base64").toString("utf8");
  ok(/icon-512\.png/.test(html) && /Hallo Anna,/.test(html) && /neues App-Symbol/.test(html), "HTML zeigt das Symbol und begrüßt mit Vornamen"); f.srv.close();
  f = await fakeServer({ auth: "535 bad" });
  let e = null; await sendeMail({ konto: "a@gmail.com", passwort: "x", an: "b@example.com", betreff: "t", text: "t", html: "t", verbinde: verb(f.port) }).catch((x) => { e = x; });
  ok(e && /535/.test(e.message), "Falsches Passwort: klarer Fehler statt Absturz"); f.srv.close();
  f = await fakeServer({ rcpt: "550 no" }); e = null;
  await sendeMail({ konto: "a@gmail.com", passwort: "x", an: "b@example.com", betreff: "t", text: "t", html: "t", verbinde: verb(f.port) }).catch((x) => { e = x; });
  ok(e && /550/.test(e.message), "Abgelehnter Empfänger: Fehler"); f.srv.close();
  const roh = baueMail({ von: "a@gmail.com", vonName: "Fabians Kraftbuch", an: "b@example.com", betreff: "Größe\r\nBcc: x@evil.com", text: "Zeile\r\n.Punkt", html: "<p>x</p>" });
  ok(!/^Bcc:/m.test(roh) && /=\?UTF-8\?B\?/.test(roh.split("\r\n")[2]), "Betreff mit Umlauten kodiert, keine Kopfzeilen-Einschleusung");
  ok(!gueltig("a@b") && !gueltig("a b@c.de") && !gueltig("x@y.de\r\nBcc: z@y.de") && gueltig("anna@example.com"), "Adressen werden geprüft");
  const w = willkommen("Max Muster");
  ok(/Hallo Max,/.test(w.text) && /Safari/.test(w.text) && /Chrome/.test(w.text) && /Zum Home-Bildschirm/.test(w.text) && /App installieren/.test(w.text), "Willkommensmail: iPhone und Android, mit Vornamen");
  ok(/Hallo,/.test(willkommen("").text) && !/[<>]/.test(vorname("<b>x")), "Ohne Namen: neutrale Anrede");
  const a = willkommen("Max Muster", { app: true }), e2 = willkommen("Max", { app: true, sprache: "en" });
  ok(/Hallo Max,/.test(a.text) && !/Home-Bildschirm|Safari|Chrome/.test(a.text + a.html + a.betreff), "Willkommensmail in der Store-App: deutsch, ohne Home-Bildschirm");
  ok(e2.betreff === "Welcome to Kraftbuch" && /Hi Max,/.test(e2.text) && e2.html.includes("lang=\"en\"") && !/Home Screen|Safari|Willkommen|Viel Erfolg/.test(e2.text + e2.html), "Willkommensmail in der Store-App: englisch");
  ok(willkommen("Max", { sprache: "en" }).text === willkommen("Max").text, "Webseite: Willkommensmail unverändert");
  const n = neuesSymbol("Max"); ok(/löschen/.test(n.text) && /neu hinzufügen/.test(n.text) && n.html.includes("icon-512.png"), "Rundmail: Bild, löschen, neu hinzufügen");
  e = null; await pruefeAusweis("x.y.z", { projekte: ["p"], holen: async () => { throw new Error("kein Netz"); } }).catch((x) => { e = x; });
  ok(!!e, "Ungültiger Ausweis wird abgelehnt");
  const md = { art: "kommentar", grund: "hass", person: "maxUid123456", id: "maxUid123456_8", post: "leaUid123456_1", name: "Max", text: "<b>x</b>\r\nBcc: z@y.de" }, mm = meldung(md, "ichUid12345");
  ok(mm && /Hass/.test(mm.betreff) && mm.text.includes("feed/leaUid123456_1/kommentare/maxUid123456_8") && mm.text.includes("ichUid12345") && mm.html.includes("&lt;b&gt;x") && !mm.html.includes("<b>x"), "Meldung: Grund, Fundort und Absender stehen in der Mail, fremder Text nur als Text");
  ok(!/^Bcc:/m.test(baueMail({ von: "a@gmail.com", vonName: "Kraftbuch", an: "a@gmail.com", betreff: mm.betreff, text: mm.text, html: mm.html }).split("\r\n\r\n")[0]), "Meldung: keine Kopfzeilen-Einschleusung");
  ok(!meldung(null, "u") && !meldung({ ...md, art: "constructor" }, "u") && !meldung({ ...md, grund: "x" }, "u") && !meldung({ ...md, person: "a/b" }, "u") && !meldung({ ...md, post: "" }, "u") && !meldung(md, "maxUid123456"), "Meldung: ungültige Angaben und Meldungen gegen sich selbst werden abgelehnt");
  const darf = bremse(2, 1000); ok(darf("a", 0) && darf("a", 1) && !darf("a", 2) && darf("b", 2) && darf("a", 1500), "Meldung: Bremse je Person und Stunde");
  const inhalt = new Map(), lager = { setJSON: async (k, v) => inhalt.set(k, v), list: async () => ({ blobs: [...inhalt.keys()].map((key) => ({ key })) }), get: async (k) => inhalt.get(k), delete: async (k) => inhalt.delete(k) }, laden = async () => lager;
  await lege(mm, { laden, jetzt: 1000 }); await lege(mm, { laden, jetzt: 2000 });
  const r1 = await nachsenden(async () => { throw new Error("SMTP 535"); }, { laden, jetzt: 3000 });
  ok(r1.gesendet === 0 && r1.offen === 2 && inhalt.size === 2, "Warteschlange: bei Mail-Ausfall bleibt jede Meldung liegen");
  const raus = []; const r2 = await nachsenden(async (m) => raus.push(m), { laden, jetzt: 3000 });
  ok(r2.gesendet === 2 && !inhalt.size && raus[0].betreff === mm.betreff && raus[0].text === mm.text, "Warteschlange: nachgeschickt und gelöscht");
  await lege(mm, { laden, jetzt: 0 }); const r3 = await nachsenden(async () => {}, { laden, jetzt: HALTBAR + 1 });
  ok(r3.weg === 1 && !inhalt.size, "Warteschlange: nach 90 Tagen weg");
  console.log(fehler ? fehler + " Fehler" : "Mail: alles ok"); process.exit(fehler ? 1 : 0);
})();
