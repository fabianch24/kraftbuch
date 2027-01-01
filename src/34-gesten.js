/* ---------- Gesten wie in nativen Apps (ab 3.26, Fabian: „soll sich auf dem iPhone wie eine echte App anfühlen“) ----------
   Elemente melden Gesten als eigene Ereignisse, die h() wie Klicks verbindet (onlang, ondoppel, onwisch):
   - data-lang: lange drücken (450 ms), zum Beispiel Kommentar löschen wie bei Instagram
   - data-doppel: zweimal tippen, zum Beispiel Foto im Feed liken
   - data-wisch: nach links wischen zeigt „Löschen“, ganz durchwischen löscht sofort (wie in der Mail-App), zum Beispiel ein Satz im Training
   Dazu: Blätter nach unten ziehen schließt sie, im Feed und im Profil oben herunterziehen lädt neu. */
(() => {
  if (typeof document === "undefined") return;
  const vib = (ms) => { if (navigator.vibrate) navigator.vibrate(ms); };
  let lang = null, langUhr = 0, langAus = false, tipp = { el: null, t: 0 };
  const langStop = () => { clearTimeout(langUhr); if (lang) lang.el.classList.remove("drueckt"); lang = null; };
  // ab 3.263: iOS markiert sonst nach dem Öffnen des Menüs den Text darunter. Das Ende der Berührung kommt nur am berührten Element an (die Seite ist dann neu).
  const los = () => document.documentElement.classList.remove("haelt");
  const halte = (ziel) => { document.documentElement.classList.add("haelt"); const weg = () => window.getSelection && window.getSelection().removeAllRanges(); weg();
    for (const n of ["touchend", "touchcancel"]) ziel.addEventListener(n, () => setTimeout(() => { weg(); los(); }, 350), { once: true }); };
  document.addEventListener("selectstart", (e) => { if (document.documentElement.classList.contains("haelt") || document.querySelector(".aktion-liste")) e.preventDefault(); });
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0], el = e.touches.length === 1 && e.target.closest && e.target.closest("[data-lang]"); langStop(); langAus = false; los();
    if (!el || e.target.closest("input, textarea, select")) return; // in Feldern bleibt langes Drücken beim Markieren
    lang = { el, x: t.clientX, y: t.clientY }; el.classList.add("drueckt");
    langUhr = setTimeout(() => { if (!lang) return; const z = lang.el; langStop(); langAus = true; halte(e.target); vib(15); z.dispatchEvent(new Event("lang")); }, 450);
  }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (!lang) return; const t = e.touches[0]; if (Math.abs(t.clientX - lang.x) > 8 || Math.abs(t.clientY - lang.y) > 8) langStop(); }, { passive: true });
  document.addEventListener("touchend", (e) => { langStop(); if (langAus) { e.preventDefault(); } }, { passive: false });
  document.addEventListener("contextmenu", (e) => { const el = e.target.closest && e.target.closest("[data-lang]"); if (el && !e.target.closest("input, textarea, select")) { e.preventDefault(); if (!langAus && !("ontouchstart" in window)) el.dispatchEvent(new Event("lang")); } }); // Maus: Rechtsklick
  document.addEventListener("click", (e) => {
    if (langAus) { langAus = false; e.preventDefault(); e.stopPropagation(); return; }
    const d = e.target.closest && e.target.closest("[data-doppel]");
    if (d) { const n = Date.now(); if (tipp.el === d && n - tipp.t < 320) { tipp = { el: null, t: 0 }; d.dispatchEvent(new Event("doppel")); } else tipp = { el: d, t: n }; }
  }, true);

  // Wischen zum Löschen
  // ab 3.28 (Fabian: „wenn man wischt und dann auf Löschen tippt, hakt man den Satz ab“): Das rote Feld fängt keine Berührung (pointer-events: none),
  // deshalb landete der Tipp auf dem Haken darunter. Jetzt prüft schon touchstart, ob der Finger im roten Feld liegt; touchend löscht dann sofort und
  // unterdrückt den Klick. Jeder andere Tipp schließt die offene Zeile nur, ohne etwas darunter auszulösen.
  let w = null, offen = null, loeschTipp = null, schluck = 0;
  const zu = (el) => { if (!el) return; el.style.transition = "transform .22s cubic-bezier(.2, .8, .2, 1)"; el.style.transform = ""; el.classList.remove("wisch-offen"); if (offen === el) offen = null; };
  const imRoten = (el, x, y) => { const r = el.getBoundingClientRect(); return x > r.right - 2 && y >= r.top - 4 && y <= r.bottom + 4; };
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0], el = e.touches.length === 1 && e.target.closest && e.target.closest("[data-wisch]"); loeschTipp = null; schluck = 0;
    if (offen) {
      if (e.touches.length === 1 && imRoten(offen, t.clientX, t.clientY)) { loeschTipp = { el: offen, x: t.clientX, y: t.clientY }; w = null; return; }
      if (offen !== el) { zu(offen); schluck = Date.now(); } else schluck = Date.now();
    }
    if (!el) { w = null; return; } w = { el, x: t.clientX, y: t.clientY, dx: 0, an: false, start: el === offen ? -88 : 0 };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (loeschTipp) { const t = e.touches[0]; if (Math.abs(t.clientX - loeschTipp.x) > 10 || Math.abs(t.clientY - loeschTipp.y) > 10) loeschTipp = null; }
    if (w && S.randWisch) { w.el.classList.remove("wischt"); zu(w.el); w = null; } // Zurückwischen vom Rand geht vor
    if (!w) return; const t = e.touches[0], dx = t.clientX - w.x, dy = t.clientY - w.y;
    if (!w.an) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { w = null; return; } if (Math.abs(dx) < 10) return; w.an = true; w.el.style.transition = "none"; w.el.classList.add("wischt"); }
    e.preventDefault(); w.dx = Math.min(0, w.start + dx); w.el.style.transform = "translateX(" + w.dx + "px)";
  }, { passive: false });
  document.addEventListener("touchend", (e) => {
    if (loeschTipp) { const el = loeschTipp.el; loeschTipp = null; e.preventDefault(); offen = null; schluck = Date.now(); vib(12);
      el.style.transition = "transform .18s ease-in, opacity .18s"; el.style.transform = "translateX(-100%)"; el.style.opacity = "0"; setTimeout(() => el.dispatchEvent(new Event("wisch")), 160); return; }
    if (!w) return; const { el, dx, an } = w; w = null; el.classList.remove("wischt"); if (!an) { if (el === offen) zu(el); return; }
    const breite = el.getBoundingClientRect().width;
    if (dx < -Math.min(220, breite * 0.55)) { el.style.transition = "transform .2s ease-in"; el.style.transform = "translateX(-100%)"; vib(12); offen = null; setTimeout(() => el.dispatchEvent(new Event("wisch")), 180); }
    else if (dx < -50) { el.style.transition = "transform .22s cubic-bezier(.2, .8, .2, 1)"; el.style.transform = "translateX(-88px)"; el.classList.add("wisch-offen"); offen = el; }
    else zu(el);
  }, { passive: false });
  document.addEventListener("click", (e) => {
    if (Date.now() - schluck < 700) { schluck = 0; e.preventDefault(); e.stopPropagation(); return; } // Tipp, der nur eine offene Zeile geschlossen hat
    if (!offen) return; const el = offen; // Maus: Klick auf „Löschen“ löscht, sonst schließt sich die Zeile
    if (imRoten(el, e.clientX, e.clientY)) { e.preventDefault(); e.stopPropagation(); offen = null; vib(12); el.dispatchEvent(new Event("wisch")); return; }
    e.preventDefault(); e.stopPropagation(); zu(el);
  }, true);

  // Blätter nach unten ziehen schließt sie (vom oberen Rand des Blatts aus)
  let b = null;
  document.addEventListener("touchstart", (e) => {
    const d = e.touches.length === 1 && e.target.closest && e.target.closest(".dialog"); b = null;
    if (!d || d.classList.contains("ki-blatt") && matchMedia("(max-width: 699px)").matches === false) return;
    const t = e.touches[0], r = d.getBoundingClientRect(); if (t.clientY - r.top > 64 || e.target.closest("input, textarea, select")) return;
    b = { d, y: t.clientY, dy: 0 };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (!b) return; const dy = e.touches[0].clientY - b.y; if (dy <= 0) { b.d.style.transform = ""; return; } e.preventDefault(); b.dy = dy; b.d.style.transition = "none"; b.d.style.transform = "translateY(" + dy + "px)"; }, { passive: false });
  document.addEventListener("touchend", () => {
    if (!b) return; const { d, dy } = b; b = null; d.style.transition = "transform .25s cubic-bezier(.2, .8, .2, 1)";
    const hg = d.closest(".dialog-hg");
    if (dy > 110 && hg && !(S.dialog && S.dialog.art === "fertig")) { d.style.transform = "translateY(110%)"; setTimeout(() => { hg.unten = true; hg.click(); }, 160); } else d.style.transform = "";
  }, { passive: true });

  // Oben herunterziehen zum Aktualisieren (wie bei Instagram): überall nach Updates suchen, im Feed und Profil auch Posts neu laden
  let z = null; const anzeige = document.createElement("div"); anzeige.id = "ziehen"; anzeige.setAttribute("aria-hidden", "true"); anzeige.innerHTML = '<i></i>';
  document.addEventListener("DOMContentLoaded", () => document.body.append(anzeige)); if (document.body) document.body.append(anzeige);
  const setzen = (y, laeuft) => { anzeige.style.transform = "translate(-50%, " + Math.min(y, 90) + "px) rotate(" + y * 3 + "deg)"; anzeige.style.opacity = laeuft ? 1 : Math.min(1, y / 70); anzeige.classList.toggle("laedt", !!laeuft); };
  document.addEventListener("touchstart", (e) => { z = null; if (S.dialog || S.voll || window.scrollY > 0 || e.touches.length !== 1 || anzeige.classList.contains("laedt")) return; z = { y: e.touches[0].clientY, dy: 0 }; }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (z && S.randWisch) { z = null; setzen(0); } if (!z) return; const dy = (e.touches[0].clientY - z.y) * 0.5; if (dy <= 0 || window.scrollY > 0) { z.dy = 0; setzen(0); return; } z.dy = dy; setzen(dy); }, { passive: true });
  document.addEventListener("touchend", () => {
    if (!z) return; const { dy } = z; z = null;
    if (dy < 70) { anzeige.style.transition = "transform .2s, opacity .2s"; setzen(0); setTimeout(() => { anzeige.style.transition = ""; }, 220); return; }
    vib(10); setzen(60, true); const fertig = () => { anzeige.style.transition = "transform .2s, opacity .2s"; setzen(0); setTimeout(() => { anzeige.style.transition = ""; anzeige.classList.remove("laedt"); }, 220); };
    // ab 3.27.2 (Fabian: „nicht schlimm, solange es nur kurz ist, aber es hat teilweise sehr lange geladen“): Kreis höchstens 2 Sekunden
    // ab 3.29 auf allen Reitern: sucht zusätzlich nach einer neuen App-Version und lädt sie sofort (Fabian)
    const ansicht = new Promise((r) => r(S.aktualisieren && S.aktualisieren())); // auch ein Fehler darf den Kreis nicht hängen lassen
    Promise.race([Promise.all([ansicht, updatePruefen(true)]), new Promise((r) => setTimeout(r, 2000))]).then(fertig, fertig);
  }, { passive: true });
  // Bricht iOS die Geste ab (Anruf, Systemgeste), verschwindet der Kreis trotzdem
  document.addEventListener("touchcancel", () => { if (!z) return; z = null; setzen(0); }, { passive: true });
})();

/* ---------- Zurück wie bei Apple (ab 3.243, Fabian: „beim Zurückwischen … fehlt mir so eine Animation wie bei Apple“) ----------
   Die Seite folgt dem Finger, darunter liegt leicht versetzt und abgedunkelt die vorige. Beim Loslassen gleitet sie nach Weg und Tempo fertig oder zurück.
   Selbst wischt die App nur, wenn sie als App offen ist: Safari zeigt beim Zurückwischen eine eigene Bewegung, dort käme sonst eine zweite dazu.
   Der Zurück-Knopf nimmt denselben Übergang. Die vorige Seite ist ein Abbild von dem Moment, als man sie verlassen hat (wie bei Safari).
   Nicht am PC und Tablet quer (Spalten) und nicht bei „Bewegung reduzieren“. */
const SEITENBILD = new WeakMap(); // Eintrag im Stapel → Abbild der Seite, von der man kam (nicht in sessionStorage)
const zurueckBewegt = () => document.documentElement.classList.contains("bewegt") && !breit();
function seitenBildMerken(eintrag) {
  const m = zurueckBewegt() && $app.querySelector("main.seite"); if (!m) return;
  const el = m.cloneNode(true); el.classList.remove("rein", "r-vor", "r-zurueck", "r-reiter", "r-wisch", "wischend"); el.style.transform = el.style.transition = "";
  const felder = el.querySelectorAll("input, textarea, select"); // getippte Werte stehen nicht im Markup, sonst wären die Felder im Abbild leer
  m.querySelectorAll("input, textarea, select").forEach((f, i) => { if (f.type === "file") return; felder[i].value = f.value; felder[i].checked = f.checked; });
  SEITENBILD.set(eintrag, { el, quer: [...m.querySelectorAll(".quer")].map((q) => q.scrollLeft) });
}
function zurueckWischen() {
  if (S.dialog) { S.dialog = null; render(); return; }
  const b = $app.querySelector("[data-k=zurueck]") || $app.querySelector("main.im-training [data-k=tr-klein]"); /* ab 3.272: im Training verkleinern, nie beenden */ if (b) b.click();
}
(() => {
  if (typeof document === "undefined") return;
  const app = (window.navigator && navigator.standalone) || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  let g = null, blatt = null, echt = false; // g: Finger am Rand, blatt: laufender Übergang, echt: unser eigener Tipp auf „Zurück“
  const knopfDa = () => $app.querySelector("main.seite [data-k=zurueck]");
  // Baut die vorige Seite unter die jetzige und bewegt beide
  function uebergang() {
    const eintrag = S.stapel[S.stapel.length - 1], bild = eintrag && SEITENBILD.get(eintrag), W = window.innerWidth, wo = posKey();
    const unter = h("div", { class: "wisch-unter", "aria-hidden": "true" }), seite = h("div", { class: "wisch-bild" }), dunkel = h("div", { class: "wisch-dunkel" });
    unter.inert = true; if (bild) seite.append(bild.el); unter.append(seite, dunkel); document.body.append(unter);
    if (bild) { seite.scrollTop = eintrag.y || 0; seite.querySelectorAll(".quer").forEach((q, i) => { q.scrollLeft = bild.quer[i] || 0; }); }
    const oben = () => $app.querySelector("main.seite");
    const setzen = (dx, ms) => {
      const m = oben(), t = ms ? "transform " + ms + "ms cubic-bezier(.32, .72, 0, 1)" : "none"; // Kurve wie bei iOS
      seite.style.transition = t; dunkel.style.transition = ms ? "opacity " + ms + "ms linear" : "none";
      seite.style.transform = "translateX(" + (dx / W - 1) * 30 + "%)"; dunkel.style.opacity = String((1 - dx / W) * 0.14);
      if (m) { m.classList.add("wischend"); m.style.transition = t; m.style.transform = "translateX(" + dx + "px)"; }
    };
    const weg = () => { const m = oben(); if (m) { m.classList.remove("wischend"); m.style.transition = m.style.transform = ""; } unter.remove(); };
    setzen(0);
    return { setzen, ende(fertig, ms) {
      void unter.offsetWidth; setzen(fertig ? W : 0, ms);
      setTimeout(() => {
        blatt = null;
        if (!fertig || posKey() !== wo || !knopfDa()) return weg(); // inzwischen woanders: nicht noch einen Schritt zurück
        unter.classList.add("vorn"); // bleibt kurz oben, bis die echte Seite gemalt ist (Bilder)
        echt = true; S.ohneAuftritt = true; try { knopfDa().click(); } finally { echt = false; S.ohneAuftritt = false; }
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => unter.remove(), 60)));
      }, ms + 20);
    } };
  }
  const los = (fertig, rest, v) => { const t = g.t; g = null; S.randWisch = false; blatt = t; t.ende(fertig, Math.round(Math.max(150, Math.min(340, rest / Math.max(Math.abs(v), window.innerWidth / 380))))); };
  document.addEventListener("touchstart", (e) => {
    if (g && g.t) los(false, g.dx, 0); // zweiter Finger: abbrechen
    g = null; S.randWisch = false; const t = e.touches[0];
    if (!app || blatt || e.touches.length !== 1 || t.clientX >= 28 || document.querySelector(".sortier, #intro:not(.aus)")) return;
    g = { x: t.clientX, y: t.clientY, zeit: Date.now(), an: false, t: null, dx: 0, spur: [] };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!g) return; const p = e.touches[0], dx = p.clientX - g.x, dy = Math.abs(p.clientY - g.y);
    if (!g.an) {
      if ((dy > 10 && dy > dx) || document.querySelector(".sortier")) { g = null; return; } // senkrecht: normal scrollen
      if (dx > 0 && dx >= dy && e.cancelable) e.preventDefault(); // sonst fängt iOS schon an zu scrollen
      if (dx < 8 || dx < dy) return;
      g.an = true; S.randWisch = true;
      if (zurueckBewegt() && !S.dialog && knopfDa()) g.t = uebergang();
    }
    if (e.cancelable) e.preventDefault();
    g.dx = Math.max(0, dx); g.spur.push([Date.now(), p.clientX]); if (g.spur.length > 8) g.spur.shift();
    if (g.t) g.t.setzen(g.dx);
  }, { passive: false });
  document.addEventListener("touchend", (e) => {
    if (!g) return; const p = e.changedTouches[0], dx = p.clientX - g.x, dy = Math.abs(p.clientY - g.y), jetzt_ = Date.now(); S.randWisch = false;
    if (!g.t) { const schnell = jetzt_ - g.zeit < 900; g = null; if (dx > 70 && dy < dx * 0.6 && schnell) zurueckWischen(); return; }
    const alt = g.spur.find((s) => jetzt_ - s[0] < 100), v = alt ? (p.clientX - alt[1]) / Math.max(16, jetzt_ - alt[0]) : 0; // Tempo der letzten 100 ms
    const fertig = (v > 0.3 && dx > 20) || (v > -0.15 && dx > window.innerWidth * 0.45);
    g.dx = Math.max(0, dx); los(fertig, fertig ? window.innerWidth - g.dx : g.dx, v);
  }, { passive: true });
  document.addEventListener("touchcancel", () => { S.randWisch = false; if (g && g.t) los(false, g.dx, 0); g = null; }, { passive: true });
  // „Zurück“ antippen: derselbe Übergang
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-k=zurueck]");
    if (!b || echt || !b.closest("#app main.seite") || S.dialog || !zurueckBewegt()) return;
    e.preventDefault(); e.stopPropagation(); if (blatt) return;
    blatt = uebergang(); blatt.ende(true, 340);
  }, true);
})();
