// Netlify-Funktion „melden“ (ab 3.147): Eine angemeldete Person meldet einen Beitrag, Kommentar oder eine Person. Die Meldung geht als Mail
// an das eigene Konto des Kraftbuchs (MAIL_KONTO). Geht die Mail nicht hinaus (ab 3.282), wartet die Meldung bei Netlify (mail/warteschlange.mjs)
// und wird nachgeschickt. Im Protokoll stehen nur Art, Grund und der Fehler.
import { sendeMail } from "../../mail/smtp.mjs";
import { meldung, bremse } from "../../mail/meldung.mjs";
import { pruefeAusweis } from "../../mail/ausweis.mjs";
import { lege } from "../../mail/warteschlange.mjs";

const env = (k) => (globalThis.Netlify && globalThis.Netlify.env ? globalThis.Netlify.env.get(k) : undefined) ?? process.env[k];
const antwort = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const darf = bremse();

export default async (req) => {
  if (req.method !== "POST") return antwort(405, { ok: false, fehler: "eingabe" });
  const konto = env("MAIL_KONTO"), passwort = env("MAIL_PASSWORT");
  const token = (/^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "") || [])[1] || "";
  let nutzer, daten = null;
  try { nutzer = await pruefeAusweis(token, { projekte: String(env("FIREBASE_PROJEKT") || "fabians-kraftbuch").split(/[\s,;]+/).filter(Boolean) }); } catch (e) { return antwort(401, { ok: false, fehler: "anmeldung" }); }
  try { const roh = await req.text(); if (roh.length <= 5000) daten = JSON.parse(roh); } catch (e) { daten = null; }
  const m = meldung(daten, nutzer.uid);
  if (!m) return antwort(400, { ok: false, fehler: "eingabe" });
  if (!darf(nutzer.uid)) return antwort(429, { ok: false, fehler: "menge" });
  try {
    if (!konto || !passwort) throw new Error("Mail nicht eingerichtet");
    await sendeMail({ konto, passwort, an: konto, betreff: m.betreff, text: m.text, html: m.html, vonName: "Kraftbuch" });
  } catch (e) {
    console.log(JSON.stringify({ was: "melden", fehler: String(e && e.message).slice(0, 60) }));
    try { await lege(m); } catch (e2) { console.log(JSON.stringify({ was: "melden-lager", fehler: String(e2 && e2.message).slice(0, 60) })); return antwort(502, { ok: false, fehler: "senden" }); }
  }
  console.log(JSON.stringify({ was: "melden", art: daten.art, grund: daten.grund }));
  return antwort(200, { ok: true });
};
