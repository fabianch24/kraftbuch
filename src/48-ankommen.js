/* ---------- Ankommen über einen Link (ab 3.225) ----------
   Drei Dinge: 1. Geteilte Links laufen über einladung.html und teilen.html, damit WhatsApp und iMessage eine passende Vorschau zeigen
   (Code und Plan bleiben hinter dem #, sie erreichen keinen Server). 2. Im eingebauten Browser von Instagram & Co. klappt die Google-Anmeldung
   nicht und der Speicher ist getrennt: dort steht ein Hinweis. 3. Anleitung, wie das Kraftbuch auf den Home-Bildschirm kommt. */
const teilAdresse = (seite, hash) => new URL(seite, location.origin + location.pathname).href + hash;
const START_LINK = location.href; // vor einladungAusAdresse/teilenAusAdresse, die das # entfernen
const UA = navigator.userAgent || "";
const HUELLE = !!window.Capacitor; // die eigene App (huelle/) ist auch ein eingebauter Browser, dort gilt nichts davon
const HANDY_IOS = /iPhone|iPad|iPod/.test(UA), HANDY_ANDROID = /Android/.test(UA);
const alsAppOffen = () => !!(navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches));
const FREMD_APP = HUELLE ? null : /Instagram/.test(UA) ? "Instagram" : /FBAN|FBAV|FB_IAB/.test(UA) ? "Facebook" : /musical_ly|BytedanceWebview|TikTok/i.test(UA) ? "TikTok"
  : /Snapchat/.test(UA) ? "Snapchat" : /; wv\)/.test(UA) ? "" : null; // "" = eingebauter Browser einer unbekannten Android-App

function fremdKarte(link) {
  if (FREMD_APP === null) return null;
  const ziel = HANDY_IOS ? "Safari" : "Chrome";
  return h("section", { class: "karte stapel eng", "data-k": "fremd-browser" },
    h("h2", null, zwei("Öffne das Kraftbuch in " + ziel, "Open Kraftbuch in " + ziel)),
    h("p", { class: "klein" }, FREMD_APP ? zwei("Du bist im Browser von " + FREMD_APP + ". Dort klappt die Anmeldung nicht, und deine Trainings wären später weg.", "You are in the " + FREMD_APP + " browser. Signing in does not work there, and your workouts would be lost later.")
      : zwei("Du bist im Browser einer anderen App. Dort klappt die Anmeldung nicht, und deine Trainings wären später weg.", "You are in another app's browser. Signing in does not work there, and your workouts would be lost later.")),
    h("p", { class: "klein leise" }, zwei("Tippe oben auf die drei Punkte und dann „Im Browser öffnen“. Oder kopiere den Link und füge ihn in " + ziel + " ein.", "Tap the three dots at the top, then “Open in browser”. Or copy the link and paste it into " + ziel + ".")),
    knopf(zwei("Link kopieren", "Copy link"), () => teilKopieren(link || START_LINK), "fremd-kopieren", "zweit breit"));
}

let installFrage = null; // Android/Chrome: eigener Knopf statt Menü
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installFrage = e; });
const handyMoeglich = () => !HUELLE && FREMD_APP === null && (HANDY_IOS || HANDY_ANDROID) && !alsAppOffen();
function handySchritte() {
  const ios = HANDY_IOS;
  const schritte = ios ? [zwei("Tippe in Safari auf das Teilen-Symbol (Quadrat mit Pfeil nach oben). Siehst du es nicht, tippe zuerst auf die drei Punkte.", "In Safari, tap the share icon (square with an arrow). If you don't see it, tap the three dots first."),
      zwei("Wähle „Zum Home-Bildschirm“.", "Choose “Add to Home Screen”."), zwei("Tippe auf „Hinzufügen“.", "Tap “Add”.")]
    : [zwei("Tippe in Chrome oben rechts auf die drei Punkte.", "In Chrome, tap the three dots at the top right."),
      zwei("Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.", "Choose “Install app” or “Add to Home screen”."), zwei("Bestätige mit „Installieren“.", "Confirm with “Install”.")];
  return [h("section", { class: "karte stapel", "data-k": "handy-seite" },
    h("p", { class: "klein leise" }, zwei("Dann öffnet es sich wie eine App: eigenes Symbol, ohne Browserleiste, auch ohne Netz.", "It then opens like an app: own icon, no browser bar, works offline.")),
    installFrage ? knopf(zwei("Jetzt installieren", "Install now"), () => { const f = installFrage; installFrage = null; f.prompt(); render(); }, "handy-installieren", "haupt breit") : null,
    h("ol", { class: "stapel" }, schritte.map((s) => h("li", null, s))),
    ios && !S.nutzer && trainingsNeu().length ? h("p", { class: "klein fett", "data-k": "handy-speicher" }, zwei("Wichtig: Die App vom Home-Bildschirm hat am iPhone einen eigenen Speicher. Melde dich vorher im Profil an, sonst sind deine bisherigen Trainings dort nicht zu sehen.", "Important: on iPhone the Home Screen app has its own storage. Sign in on your profile first, otherwise your earlier workouts won't show up there.")) : null)];
}
function handyKarte() {
  if (!handyMoeglich() || ls.get("kb-handy-weg", false)) return null;
  return h("section", { class: "karte stapel eng", "data-k": "handy-karte" },
    h("h2", null, zwei("Kraftbuch als App aufs Handy", "Put Kraftbuch on your phone")),
    h("p", { class: "klein leise" }, HANDY_IOS && !trainingsNeu().length ? zwei("Am besten gleich, bevor du Trainings einträgst.", "Best done now, before you log workouts.") : zwei("Eigenes Symbol, ohne Browserleiste, in drei Schritten.", "Own icon, no browser bar, three steps.")),
    h("div", { class: "knopf-reihe" }, knopf(zwei("So geht's", "How to"), () => zeige("mehr", { teil: "handy" }), "handy-zeigen", "zweit"),
      knopf(zwei("Nicht jetzt", "Not now"), () => { ls.set("kb-handy-weg", true); render(); }, "handy-weg", "text-knopf")));
}
