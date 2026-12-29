// Durchlauf im iPhone-Simulator. Nur der Testbau lädt diese Datei (simulator.sh hängt sie an die index.html der gebauten App an), nie die echte App.
// Läuft in der echten WKWebView mit den echten Zusatzmodulen. Sagt dem Rechner über Dateien in „Dokumente“, wann er ein Bildschirmfoto machen soll.
(function () {
  "use strict";
  const fehler = [];
  addEventListener("error", (e) => fehler.push("Fehler: " + e.message));
  addEventListener("unhandledrejection", (e) => fehler.push("Abgelehnt: " + ((e.reason && e.reason.message) || e.reason)));
  const altFehler = console.error.bind(console);
  console.error = (...a) => {
    const text = a.map((x) => String((x && (x.message || x.errorMessage)) || x)).join(" ");
    // erwartet beim allerersten Start: die App sieht nach, ob es schon eine Kopie der Trainings gibt
    if (!/kraftbuch\.json'\s+does not exist/.test(text)) fehler.push("console.error: " + text.slice(0, 300));
    altFehler(...a);
  };

  const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const nativ = (modul, name, o) => window.Capacitor.nativePromise(modul, name, o || {});
  const schreibe = (path, data) => nativ("Filesystem", "writeFile", { path, data, directory: "DOCUMENTS", encoding: "utf8" });
  // Erst im Ordner nachsehen: Lesen einer fehlenden Datei schreibt Capacitor als Fehler ins Protokoll
  async function lies(path, directory = "DOCUMENTS") {
    const da = (await nativ("Filesystem", "readdir", { path: "", directory })).files.some((f) => (f.name || f) === path);
    return da ? (await nativ("Filesystem", "readFile", { path, directory, encoding: "utf8" })).data : null;
  }
  async function bis(was, pruefe, ms) {
    for (const ende = Date.now() + (ms || 30000); Date.now() < ende; await warte(300)) { const x = await pruefe(); if (x) return x; }
    throw new Error("nicht erschienen: " + was);
  }
  const knopf = (k) => bis(k, () => document.querySelector(`[data-k="${k}"]`));
  async function tippe(k) { (await knopf(k)).click(); await warte(600); }
  async function fuelle(k, wert) { const e = await knopf(k); e.value = wert; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); await warte(200); }

  let stand;
  const merke = () => schreibe("pruefung-stand.json", JSON.stringify(stand, null, 2));
  const pruefe = (ok, text) => { stand.punkte.push((ok ? "ok     " : "FEHLER ") + text); };
  // Bildschirmfoto: Schritt nennen, warten, bis der Rechner „gemacht“ meldet
  async function schritt(name) {
    await merke(); await warte(900);
    await schreibe("pruefung-schritt.txt", name);
    await bis("Antwort zu " + name, () => lies("pruefung-ok-" + name), 600000); // der Rechner auf GitHub ist manchmal minutenlang belegt
  }
  const kbDb = () => { try { return JSON.parse(localStorage.getItem("kb-db")); } catch (e) { return null; } };
  const saetze = (db) => Object.values((db && db.trainings) || {}).map((t) => t.uebungen.map((u) => u.u + " " + u.saetze.map((s) => s.kg + "×" + s.wdh).join(", ")).join("; "));
  const SOLL = JSON.stringify(["bankdruecken 60×8, 62.5×8"]);

  async function erstesMal() {
    const da = window.Capacitor.PluginHeaders.map((p) => p.name);
    const fehlt = ["App", "Filesystem", "Haptics", "LocalNotifications", "Share", "SplashScreen", "Clipboard", "KeepAwake", "FirebaseAuthentication"].filter((n) => !da.includes(n));
    pruefe(!fehlt.length, "Zusatzmodule da" + (fehlt.length ? ", es fehlen: " + fehlt.join(", ") : ""));
    pruefe(window.Capacitor.getPlatform() === "ios" && !!window.KB_HUELLE && window.KB_HUELLE.ios, "läuft als iPhone-App mit Brücke, Adresse " + location.origin);
    await schritt("1-start");
    await tippe("start-leer"); await tippe("uebung-dazu"); await tippe("wahl-bankdruecken"); await tippe("wahl-los");
    for (const [si, kg] of [[0, "60"], [1, "62,5"]]) {
      await fuelle("kg-0-" + si, kg); await fuelle("wdh-0-" + si, "8"); await tippe("ok-0-" + si);
      if (si === 0) { // Frage nach der Mitteilung: zeigen und schließen. Die Frage von iOS selbst ließe sich hier nicht wegtippen.
        await warte(1200);
        if (document.querySelector('[data-k="huelle-ja"]')) { await schritt("2-frage-mitteilung"); window.__kb.S.dialog = null; window.__kb.render(); await warte(500); }
      }
    }
    await schritt("3-training");
    await tippe("beenden"); await tippe("beenden-ja"); await warte(1500);
    pruefe(JSON.stringify(saetze(kbDb())) === SOLL, "Training gespeichert: " + saetze(kbDb()).join(" | "));
    await schritt("4-fertig");
  }
  async function nachNeustart() {
    pruefe(JSON.stringify(saetze(kbDb())) === SOLL, "nach Neustart noch da: " + saetze(kbDb()).join(" | "));
    const kopie = await lies("kraftbuch.json", "LIBRARY");
    pruefe(!!kopie && JSON.stringify(saetze(JSON.parse(kopie))) === SOLL, "zweite Kopie als Datei (kraftbuch.json) hat das Training");
    await schritt("5-neustart");
    await tippe("tab-fortschritt"); await warte(800); await schritt("6-fortschritt");
    await tippe("tab-profil"); await warte(800); await schritt("7-profil");
  }
  async function ausKopie() {
    pruefe(JSON.stringify(saetze(kbDb())) === SOLL, "Speicher der WebView geleert: Training kommt aus der Kopie zurück");
    await schritt("8-aus-kopie");
  }

  async function los() {
    stand = JSON.parse((await lies("pruefung-stand.json")) || '{"start":0,"punkte":[]}');
    // Speicher geleert: die App holt die Kopie und lädt die Seite selbst neu. Erst danach weiter.
    if (stand.geleert && !sessionStorage.getItem("kb-kopie")) { await warte(20000); stand.punkte.push("FEHLER die Kopie wurde nach dem Leeren nicht zurückgeholt"); await schritt("ende-3"); return; }
    stand.start++;
    try {
      await bis("App", () => window.__kb && document.querySelector(".tabs"), 180000);
      await warte(4500); // Startbild
      if (stand.start === 1) await erstesMal();
      else if (stand.start === 2) {
        pruefe(!sessionStorage.getItem("kb-kopie"), "Speicher der WebView hat den Neustart selbst überstanden (ohne die Kopie)");
        await nachNeustart();
        // Sicherheitsnetz der iPhone-App: iOS darf den Speicher der WebView leeren
        stand.geleert = true; await merke(); localStorage.removeItem("kb-db"); location.reload(); return;
      } else {
        await bis("Training aus der Kopie", () => saetze(kbDb()).length, 15000).catch(() => {});
        await ausKopie();
      }
    } catch (e) { pruefe(false, e.message); await schritt("x-abbruch").catch(() => {}); }
    pruefe(!fehler.length, "keine Fehler im Programm" + (fehler.length ? ": " + fehler.slice(0, 5).join(" / ") : ""));
    await schritt("ende-" + stand.start);
  }
  console.log("pruefung: geladen");
  schreibe("pruefung-geladen.txt", document.readyState).catch((e) => console.log("pruefung: Schreiben geht nicht: " + ((e && e.message) || e)));
  addEventListener("load", () => { console.log("pruefung: los"); los().catch((e) => console.log("pruefung: " + ((e && e.stack) || e))); });
})();
