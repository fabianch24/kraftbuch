// Brücke zwischen der Web-App und dem Handy. Wird von bauen.mjs gebündelt und in www/index.html vor dem Skript der App geladen.
// Sie stellt window.KB_HUELLE bereit (benutzt in src/47-huelle.js) und ersetzt Browser-Funktionen, die es in einer App-Hülle nicht oder nur
// teilweise gibt: Teilen, Zwischenablage, Vibration, Bildschirm anlassen, Dateien speichern, Anfragen an die Netlify-Funktionen.
import { Capacitor, CapacitorHttp, SystemBars, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Clipboard } from "@capacitor/clipboard";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Share } from "@capacitor/share";
import { SplashScreen } from "@capacitor/splash-screen";
import { KeepAwake } from "@capacitor-community/keep-awake";

const WEB = "https://fabians-kraftbuch.netlify.app", ANDROID = Capacitor.getPlatform() === "android";
const PAUSE_ID = 1, KANAL = "pause", TON = "pause.wav", AUSFALL_IDS = [101, 102, 103], AUSFALL_KANAL = "ausfall";
const Anmeldung = registerPlugin("FirebaseAuthentication"); // ohne den Web-Teil des Zusatzmoduls, der noch ein Firebase mitbrächte
const Uhr = registerPlugin("Pausenuhr"); // android/…/Pausenuhr.java und ios/App/App/Pausenuhr.swift
const Health = registerPlugin("HealthConnect"); // android/…/HealthConnect.kt
const Kalender = registerPlugin("Kalender"); // android/…/Kalender.java
const still = (e) => console.warn("Hülle:", (e && e.message) || e);
const ersetze = (ziel, name, wert) => Object.defineProperty(ziel, name, { value: wert, configurable: true, writable: true });

/* ---------- Pausenende bei gesperrtem Handy ---------- */
// Die Mitteilung plant das Betriebssystem, sie kommt also auch, wenn iOS die App im Hintergrund anhält. Ist die App offen, meldet die Web-App
// selbst (Ton und Vibration): iOS zeigt die Mitteilung dann nicht (foreground: false). Android kennt das nicht, dort liegt sie eine Sekunde
// später und ist bis dahin abbestellt.
// Während der Pause läuft auf dem Sperrbildschirm eine Uhr mit dem nächsten Satz mit: auf Android als stille Mitteilung, auf dem iPhone als Live-Aktivität.
const rechte = { mitteilung: null, puenktlich: null }; // granted | denied | prompt | null = noch nicht bekannt
const NACH = ANDROID ? 1000 : 0;
let geplant = null, reihe = Promise.resolve(), wunsch = 0;
async function rechtePruefen() {
  const vorher = JSON.stringify(rechte), m = (await LocalNotifications.checkPermissions()).display;
  rechte.mitteilung = m === "prompt-with-rationale" ? "prompt" : m;
  rechte.puenktlich = ANDROID ? (await LocalNotifications.checkExactNotificationSetting()).exact_alarm : "granted";
  if (JSON.stringify(rechte) !== vorher && huelle.neuGeprueft) huelle.neuGeprueft();
}
// Nacheinander, und nur der letzte Wunsch zählt: „+15“ zweimal schnell getippt darf keine alte Zeit stehen lassen.
function anstellen(f) { const nr = ++wunsch; reihe = reihe.then(() => (nr === wunsch ? f() : null)).catch(still); return reihe; }
const abbestellen = () => LocalNotifications.cancel({ notifications: [{ id: PAUSE_ID }] });
const allesWeg = async () => { await Uhr.weg().catch(still); await abbestellen(); };
function pause({ ende, beginn, titel, text, uhr }) {
  geplant = null;
  return anstellen(async () => {
    await bereit; if (rechte.mitteilung !== "granted" || ende <= Date.now()) return allesWeg();
    await Uhr.zeigen({ ende, pause: beginn, vorbei: titel, ...uhr }).catch(still);
    await abbestellen();
    await LocalNotifications.schedule({ notifications: [{ id: PAUSE_ID, title: titel, body: text, sound: TON, channelId: KANAL, foreground: false, interruptionLevel: "timeSensitive",
      schedule: { at: new Date(ende + NACH), allowWhileIdle: true }, isExactNotification: rechte.puenktlich === "granted" /* ohne Erlaubnis würde das Zusatzmodul bei jeder Pause die Einstellungen öffnen */ }] });
    if (rechte.puenktlich === "granted") geplant = ende; // sonst kommt sie irgendwann, dann klingelt die Web-App, solange sie kann
  });
}
function pauseWeg() {
  // Gerade gemeldet und das Handy ist noch gesperrt: stehen lassen. Weggeräumt wird sie, wenn man zurückkommt.
  if (document.hidden && geplant && geplant <= Date.now()) return reihe;
  geplant = null; return anstellen(allesWeg);
}
// Soll die Web-App am Pausenende selbst klingeln? Nur wenn sie zu sehen ist, dann braucht es die Mitteilung nicht mehr. Sonst klingelt das Handy.
function selbstMelden(ende) {
  if (geplant && (document.hidden || Date.now() - ende >= 1500)) return false;
  geplant = null; anstellen(allesWeg); return true;
}

/* ---------- Ausgelassener Trainingstag ---------- */
// Wann und was, entscheidet die Web-App (src/47-huelle.js). Hier wird nur ersetzt: alte Termine weg, neue vormerken. Ohne Ton, ohne Wecker-Erlaubnis.
let ausfallReihe = Promise.resolve();
function erinnern(liste) {
  ausfallReihe = ausfallReihe.then(async () => {
    await bereit; await LocalNotifications.cancel({ notifications: AUSFALL_IDS.map((id) => ({ id })) });
    if (rechte.mitteilung !== "granted" || !liste.length) return;
    await LocalNotifications.schedule({ notifications: liste.slice(0, AUSFALL_IDS.length).map((n, i) => ({ id: AUSFALL_IDS[i], title: n.titel, body: n.text, channelId: AUSFALL_KANAL,
      schedule: { at: new Date(n.wann), allowWhileIdle: true }, isExactNotification: false })) });
  }).catch(still);
  return ausfallReihe;
}

const huelle = window.KB_HUELLE = {
  web: WEB, ios: Capacitor.getPlatform() === "ios", plattform: Capacitor.getPlatform(),
  // Nur wenn bauen.mjs die Firebase-Datei der App gefunden hat, sonst gibt es keine Kontoauswahl (LIESMICH.md)
  anmeldung: __ANMELDUNG__[Capacitor.getPlatform()] ? (ANDROID ? ["google"] : ["apple", "google"]) : [],
  nachweis: async (art) => {
    const r = await (art === "apple" ? Anmeldung.signInWithApple() : Anmeldung.signInWithGoogle()), c = r.credential || {};
    if (!c.idToken) throw new Error("ohne Nachweis");
    return { idToken: c.idToken, accessToken: c.accessToken, nonce: c.nonce, code: c.authorizationCode, name: (r.user && r.user.displayName) || "" };
  },
  abmelden: () => { if (huelle.anmeldung.length) Anmeldung.signOut().catch(still); }, // damit das Handy beim nächsten Mal wieder nach dem Konto fragt
  // Health Connect gibt es nur auf Android (src/48-health-connect.js)
  health: ANDROID ? {
    stand: () => Health.stand(), erlauben: (was) => Health.erlauben({ was }), oeffnen: () => Health.oeffnen(),
    gewichte: async (seit) => (await Health.gewichte({ seit })).liste, trainings: async (liste) => (await Health.trainings({ liste })).fertig,
  } : null,
  kalender: ANDROID ? (termin) => Kalender.eintragen(termin) : null, // iPhone: Kalenderdatei über das Teilen-Menü
  rechte, erinnern, pause, pauseWeg, selbstMelden, zurueck: null, neuGeprueft: null,
  erlauben: async () => { try { await LocalNotifications.requestPermissions(); } catch (e) { still(e); } await rechtePruefen().catch(still); },
  puenktlich: async () => { try { await LocalNotifications.changeExactNotificationSetting(); } catch (e) { still(e); } await rechtePruefen().catch(still); },
};
const bereit = (async () => {
  if (ANDROID) await LocalNotifications.createChannel({ id: AUSFALL_KANAL, name: "Ausgelassener Trainingstag", description: "Kurze Erinnerung am Tag danach", importance: 3 });
  if (ANDROID) await LocalNotifications.createChannel({ id: KANAL, name: "Pause vorbei", description: "Ton und Mitteilung am Ende der Satzpause", importance: 4, visibility: 1, sound: TON, vibration: true });
  await rechtePruefen();
})().catch(still);
function wechsel() {
  if (document.hidden) return kopieSichern();
  rechtePruefen().catch(still); 
  // Android: nur „Pause vorbei“ wegräumen, die laufende Pausenuhr bleibt stehen
  (ANDROID ? LocalNotifications.removeDeliveredNotificationsById({ ids: [PAUSE_ID] }) : LocalNotifications.removeAllDeliveredNotifications()).catch(still);
}
document.addEventListener("visibilitychange", wechsel);
App.addListener("resume", wechsel); // aus den Handy-Einstellungen zurück

/* ---------- Zurück, Links, Statusleiste ---------- */
App.addListener("backButton", () => { if (!huelle.zurueck || !huelle.zurueck()) App.minimizeApp().catch(still); });
// Einladung, geteilte Vorlage und Apple Health kommen als https-Link mit #…: hier geht es weiter wie im Browser (hashchange in 90-los.js).
let letzterLink = "";
function linkOeffnen(url) {
  let u; try { u = new URL(url); } catch (e) { return; }
  if (u.origin !== WEB || !/^#(freund-|teilen=|health=)/.test(u.hash)) return;
  if (url === letzterLink) return; // beim Kaltstart kommt derselbe Link zweimal
  letzterLink = url; setTimeout(() => { letzterLink = ""; }, 3000);
  location.hash = u.hash;
}
App.addListener("appUrlOpen", (e) => linkOeffnen(e.url));
window.addEventListener("load", () => App.getLaunchUrl().then((r) => r && r.url && linkOeffnen(r.url)).catch(still));
function leisten() { const m = document.querySelector("#intro:not(.aus)") ? "dunkel" : document.documentElement.dataset.modus; // die Startanimation ist immer dunkel
  SystemBars.setStyle({ style: m === "dunkel" ? "DARK" : m === "hell" ? "LIGHT" : "DEFAULT" }).catch(still); }
new MutationObserver(leisten).observe(document.documentElement, { attributes: true, attributeFilter: ["data-modus"] });

/* ---------- Browser-Funktionen, die in der Hülle fehlen ---------- */
const abbruch = (e) => (/cancel/i.test((e && e.message) || "") ? new DOMException("Abgebrochen", "AbortError") : e);
const base64 = (blob) => new Promise((ja, nein) => { const r = new FileReader(); r.onload = () => ja(String(r.result).split(",")[1] || ""); r.onerror = () => nein(r.error); r.readAsDataURL(blob); });
async function alsDatei(blob, name) {
  const pfad = "teilen/" + name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-");
  return (await Filesystem.writeFile({ path: pfad, data: await base64(blob), directory: Directory.Cache, recursive: true })).uri;
}
ersetze(navigator, "canShare", () => true);
ersetze(navigator, "share", async ({ title, text, url, files } = {}) => {
  try {
    const liste = []; for (const f of files || []) liste.push(await alsDatei(f, f.name || "Kraftbuch"));
    await Share.share(liste.length ? { title, files: liste } : { title, text, url, dialogTitle: title });
  } catch (e) { throw abbruch(e); }
});
ersetze(navigator, "clipboard", { writeText: (t) => Clipboard.write({ string: String(t) }), readText: async () => { const r = await Clipboard.read(); return r.type && r.type !== "text/plain" ? "" : r.value || ""; } });
ersetze(navigator, "vibrate", (m) => {
  const ms = Array.isArray(m) ? m.filter((x, i) => i % 2 === 0).reduce((a, b) => a + b, 0) : +m || 0;
  if (ms) (ms <= 20 ? Haptics.impact({ style: ImpactStyle.Light }) : Haptics.vibrate({ duration: ms })).catch(still);
  return true;
});
ersetze(navigator, "wakeLock", { request: async () => {
  await KeepAwake.keepAwake();
  return Object.assign(new EventTarget(), { type: "screen", released: false, async release() { this.released = true; await KeepAwake.allowSleep(); this.dispatchEvent(new Event("release")); } });
} });
// Sicherung, Tabelle und Kalender speichert die Web-App über einen Link mit „download“. In der Hülle öffnet sich dafür das Teilen-Menü (Dateien, Mail …).
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest("a[download]"); if (!a || !a.href.startsWith("blob:")) return;
  e.preventDefault(); const name = a.download;
  fetch(a.href).then((r) => r.blob()).then((b) => alsDatei(b, name)).then((uri) => Share.share({ title: name, files: [uri] })).catch((x) => { if (abbruch(x).name !== "AbortError") still(x); });
}, true);
// Sicherung und Tabelle laden: Android graut Dateien aus, deren Art das Handy nicht kennt (aus Mail oder Messenger oft „octet-stream“, .json vor Android 10).
// Darum dort alle Dateien wählbar machen; ob die Datei passt, prüft die Web-App beim Lesen.
if (ANDROID) document.addEventListener("click", (e) => { const f = e.target; if (f.type === "file" && !/image/.test(f.accept)) f.accept = ""; }, true);
// Die Netlify-Funktionen erlauben nur die eigene Webseite. Über das Betriebssystem gestellt, gilt diese Browser-Sperre nicht; der Ausweis der Person bleibt Pflicht.
const webFetch = window.fetch.bind(window);
window.fetch = async (ziel, o = {}) => {
  if (typeof ziel !== "string" || !ziel.startsWith(WEB + "/.netlify/functions/")) return webFetch(ziel, o);
  const r = await CapacitorHttp.request({ url: ziel, method: o.method || "GET", headers: o.headers || {}, data: o.body ? JSON.parse(o.body) : undefined, connectTimeout: 15000, readTimeout: 60000 });
  return new Response(typeof r.data === "string" ? r.data : JSON.stringify(r.data), { status: r.status, headers: { "content-type": "application/json" } });
};

/* ---------- Zweite Kopie der Trainings ---------- */
// iOS darf den Browser-Speicher einer App leeren, wenn der Platz knapp wird. Ohne Anmeldung wären die Trainings dann weg. Deshalb liegt eine
// Kopie als Datei in der App, sie wird nur gelesen, wenn der Browser-Speicher leer oder unlesbar ist.
const KOPIE = { path: "kraftbuch.json", directory: Directory.Library, encoding: Encoding.UTF8 };
let kopieStand = null;
const anfang = localStorage.getItem("kb-db"), lesbar = (t) => { try { return !!JSON.parse(t).trainings; } catch (e) { return false; } }; // JSON.parse(null) ist null
// Unlesbares hebt die Web-App in kb-defekt auf (src/28-pruefen.js). Nur dann darf die Kopie darüber.
const aufgehoben = () => { try { return JSON.parse(localStorage.getItem("kb-defekt")).some((d) => d.wert === anfang); } catch (e) { return false; } };
function kopieSichern() {
  const t = localStorage.getItem("kb-db"); if (!t || t === kopieStand || !lesbar(t)) return; // nie die gute Kopie mit Unlesbarem ersetzen
  Filesystem.writeFile({ ...KOPIE, data: t }).then(() => { kopieStand = t; }).catch(still);
}
async function kopieHolen() {
  if (sessionStorage.getItem("kb-kopie") || (anfang !== null && !aufgehoben())) return;
  const r = await Filesystem.readFile(KOPIE).catch(() => null); if (!r) return; // erster Start
  if (!lesbar(r.data)) return;
  sessionStorage.setItem("kb-kopie", "1"); localStorage.setItem("kb-db", r.data); location.reload();
  return new Promise(() => {}); // Startbild stehen lassen, bis neu geladen ist
}
const leer = !lesbar(anfang);
const startbildWeg = () => { leisten(); requestAnimationFrame(() => requestAnimationFrame(() => SplashScreen.hide().catch(still))); };
document.addEventListener("DOMContentLoaded", () => {
  const intro = document.getElementById("intro"); if (!intro) return;
  new MutationObserver(leisten).observe(intro, { attributes: true, attributeFilter: ["class"] });
  if (!leer) startbildWeg(); // Startanimation von Anfang an zeigen, nicht erst nach dem Laden
});
window.addEventListener("load", async () => {
  if (leer) await kopieHolen(); else setTimeout(kopieSichern, 5000);
  startbildWeg();
});
