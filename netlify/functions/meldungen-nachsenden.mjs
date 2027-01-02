// Zeitgesteuerte Netlify-Funktion (ab 3.282): schickt Meldungen nach, die beim Melden nicht als Mail hinausgingen. Von außen nicht aufrufbar.
import { sendeMail } from "../../mail/smtp.mjs";
import { nachsenden } from "../../mail/warteschlange.mjs";

const env = (k) => (globalThis.Netlify && globalThis.Netlify.env ? globalThis.Netlify.env.get(k) : undefined) ?? process.env[k];

export default async () => {
  const konto = env("MAIL_KONTO"), passwort = env("MAIL_PASSWORT");
  if (konto && passwort) {
    const r = await nachsenden((m) => sendeMail({ konto, passwort, an: konto, betreff: m.betreff, text: m.text, html: m.html, vonName: "Kraftbuch" }));
    console.log(JSON.stringify({ was: "meldungen-nachsenden", ...r }));
  }
  return new Response("ok");
};
export const config = { schedule: "17 */3 * * *" };
