/* ---------- Ansichten ---------- */
const $app = document.getElementById("app");
// ab 3.177: lange Namen brechen um, statt am schmalen Handy abgeschnitten zu sein. Die Höhe folgt dem Text (field-sizing kennt iOS erst ab 26).
function titelFeld(k, label, wert, fn) {
  const hoch = (t) => { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; };
  const t = h("textarea", { class: "titel-eingabe", rows: "1", "data-k": k, "aria-label": label, value: wert, onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } }, oninput: (e) => { hoch(e.target); fn(e.target.value.replace(/\s*\n\s*/g, " ")); } });
  requestAnimationFrame(() => hoch(t)); return t;
}
const knopf = (text, onclick, k, cls) => h("button", { type: "button", class: "knopf " + (cls || ""), "data-k": k, onclick }, text);
const leer = (text) => h("p", { class: "leer" }, text);
// ab 3.142 (Nachtschicht): Löschen erst beim zweiten Tippen, wie bei Mahlzeiten und Fotos. id sagt, was gefragt wird.
const sicherKnopf = (text, tun, k, cls, id, frage) => (S.wegFrage === id ? knopf(frage || "Wirklich löschen?", () => { S.wegFrage = null; tun(); }, k, cls) : knopf(text, () => { S.wegFrage = id; render(); }, k, cls));
const GRUPPE_KLASSE = { Brust: "g-rot", "Rücken": "g-blau", Beine: "g-gelb", Schultern: "g-gruen", Arme: "g-lila", Bauch: "g-grau" };
const chip = (gruppe) => h("span", { class: "muskel-chip haupt" }, gruppe || "Eigene"); // ab 3.103 im selben Akzentton wie die Muskel-Chips weiter unten (vorher Rot für Brust, Blau unten)
// Nach dem Neuladen auf derselben Seite bleiben (ab 2.2, Fabian): Ansicht in der Adresse (#…), Angaben dazu in sessionStorage
const ANSICHTEN = ["vorlagen", "training", "fortschritt", "verlauf", "tr", "uebungen", "uebung", "vorlage", "mehr", "studien", "plan", "feed", "essen", "profil", "freund", "meinplan", "recht"];
function merkeAnsicht() { try { sessionStorage.setItem("kb-ansicht", JSON.stringify({ a: S.ansicht, p: S.para || {} })); history.replaceState(null, "", "#" + S.ansicht); } catch (e) {} }
function ansichtWiederherstellen() {
  try {
    const a = location.hash.slice(1), m = JSON.parse(sessionStorage.getItem("kb-ansicht") || "null"), p = m && m.a === a && m.p && typeof m.p === "object" ? m.p : {};
    if (ANSICHTEN.includes(a) && (!["tr", "uebung", "vorlage", "freund"].includes(a) || Object.keys(p).length)) { S.ansicht = a; S.para = p; }
    const st = JSON.parse(sessionStorage.getItem("kb-stapel") || "null"); if (Array.isArray(st) && DETAIL.has(S.ansicht)) S.stapel = st; // Zurück klappt auch nach dem Neuladen
    const z = S.tabPos[posKey()]; if (z) { S.mehrMindest = z.n || 0; S.startY = z.y || 0; }
  } catch (e) {}
}
// Scrollstelle je Bildschirm (ab 3.26, Fabian: „wenn man zurückkommt, soll man dort sein, wo man war, bei allem“). Jeder Reiter und jede Ansicht
// (mit Teil und Kennung) merkt sich Scrollstelle und Länge der Liste, auch über das Neuladen hinweg (sessionStorage kb-pos).
S.tabPos = (() => { try { return JSON.parse(sessionStorage.getItem("kb-pos") || "{}") || {}; } catch (e) { return {}; } })();
function posKey(a, p) { a = a || S.ansicht; p = a === S.ansicht && !arguments.length ? S.para || {} : p || {}; return a + (a === "training" && S.aktiv && !S.trKlein ? ":aktiv" : "") + (p.teil ? ":" + p.teil : "") + (p.id ? ":" + p.id : ""); }
function seitenY() { return S.sperrY != null ? S.sperrY : seitenRoll(); }
function listenZahl() { return $app.querySelectorAll("[data-k=ue-liste] > .zeile").length; }
function posMerken() {
  S.tabPos[S.posKeyAktuell || posKey()] = { y: Math.round(seitenY()), n: listenZahl() }; // Schlüssel des gerade gezeichneten Bildschirms
  try { sessionStorage.setItem("kb-pos", JSON.stringify(S.tabPos)); sessionStorage.setItem("kb-stapel", JSON.stringify(S.stapel || [])); } catch (e) {}
}
// Inhalte kommen manchmal erst einen Moment später (Liste, Feed aus dem Speicher): so lange nachscrollen, bis die Stelle erreichbar ist (höchstens 1,5 s)
function scrollZu(y) {
  S.scrollZiel = y; window.scrollTo(0, y); if (!y) return;
  const bis = Date.now() + 1500, nach = () => { // nur solange die Seite noch zu kurz ist; danach (oder wenn jemand anders scrollt) aufhören
    if (S.scrollZiel !== y || Date.now() > bis || S.sperrY != null) return;
    const max = document.documentElement.scrollHeight - window.innerHeight; if (max >= y - 2) { if (Math.abs(window.scrollY - y) > 2 && window.scrollY >= max - 2) window.scrollTo(0, y); S.scrollZiel = null; return; }
    window.scrollTo(0, y); requestAnimationFrame(nach); };
  requestAnimationFrame(nach);
}
if (typeof window !== "undefined") {
  let uhrPos = 0;
  for (const art of ["scroll", "rahmenscroll"]) window.addEventListener(art, () => { clearTimeout(uhrPos); uhrPos = setTimeout(posMerken, 250); }, { passive: true });
  for (const t of ["touchstart", "wheel"]) window.addEventListener(t, () => { S.scrollZiel = null; }, { passive: true }); // eigenes Scrollen beendet das Nachscrollen
  window.addEventListener("pagehide", posMerken);
}
// Zurück wie in einer App (ab 3.17, Fabian: „Nach rechts wischen geht zurück“ und „bei den Übungen kommt man wieder ganz nach oben“): Detailseiten merken,
// woher man kam (Ansicht, Suche, Scrollstelle, wie viele Listeneinträge geladen waren). Zurück (Knopf, Wischen vom linken Rand, Zurück im Browser) stellt das wieder her.
// Im Browser bekommt jede Detailseite einen Eintrag im Verlauf, damit das Wischen von Safari dasselbe tut.
// ab 3.172 (Fabian: aus einem Bereich der Einstellungen landete er beim Zurück auf dem Profil): In der App vom iPhone-Home-Bildschirm wischt nur noch
// die App selbst, ohne Einträge im Verlauf. Vorher gingen bei einem Wisch iOS und die App je einen Schritt zurück, also zwei Seiten.
const HOME_APP_IOS = typeof navigator !== "undefined" && navigator.standalone === true;
const DETAIL = new Set(["vorlagen", "rueckblick", "uebung", "tr", "vorlage", "meinplan", "plan", "essen", "mehr", "studien", "freund", "recht"]);
S.stapel = [];
// ab 3.146 (Fabian: „soll sich wie eine App anfühlen“): Die Scrollstelle setzt nur die App. Vorher hat Safari beim Zurückwischen zusätzlich selbst gescrollt, die Seite zuckte.
try { history.scrollRestoration = "manual"; } catch (e) {}
function zeige(ansicht, para, o) {
  o = o || {};
  if (breit()) [ansicht, para, o] = breitZiel(ansicht, para || {}, o); // ab 3.206: Liste neben Einzelheiten
  S.wegFrage = null; S.essenLoeschFrage = null; if (ansicht !== "mehr") S.sicherung = null; // ab 3.219: „Wirklich löschen?“ bei Mahlzeiten blieb sonst scharf, ein späterer Tipp löschte sofort
  if (ansicht === "plan" && !o.zurueck) { S.planAnpassen = S.planMehr = false; delete S.planSanft; } // ab 3.152: Plan erstellen beginnt ruhig
  if (S.trEdit && (ansicht !== "tr" || (para && para.id !== S.trEdit))) S.trEdit = null; // ab 3.115: Bearbeiten endet beim Verlassen
  posMerken();
  const unterseite = ansicht === "mehr" && !!(para && para.teil) && !(S.para && S.para.teil); // ab 3.148: Bereich der Einstellungen, Zurück führt zur Übersicht
  const vor = !o.zurueck && DETAIL.has(ansicht) && (ansicht !== S.ansicht || unterseite); // gleiche Ansicht mit anderem Inhalt (z. B. Variante) ersetzt nur
  if (vor) {
    S.stapel = S.stapel.slice(-19); S.stapel.push({ a: S.ansicht, p: S.para, y: seitenY(), n: listenZahl() });
    seitenBildMerken(S.stapel[S.stapel.length - 1]); // ab 3.243: liegt beim Zurückwischen darunter
    if (!HOME_APP_IOS) try { history.pushState({ kb: S.stapel.length }, "", "#" + ansicht); } catch (e) {}
  } else if (!o.zurueck && !DETAIL.has(ansicht) && S.stapel.length) { verlaufLeeren(); }
  // Ziel-Scrollstelle: zurück = wie vorher, neuer Reiter = wo man dort zuletzt war, neue Detailseite = oben
  let y = o.y; if (y == null && !vor && !o.oben) { const z = S.tabPos[posKey(ansicht, para)]; if (z) { y = z.y; S.mehrMindest = Math.max(S.mehrMindest || 0, z.n || 0); } }
  S.richtung = S.ohneAuftritt ? "wisch" : o.zurueck ? "zurueck" : vor ? "vor" : "reiter";
  S.ansicht = ansicht; S.para = para || {}; S.dialog = null; S.neuAnsicht = !o.still; S.zielBearbeiten = false; merkeAnsicht(); render(); scrollZu(y || 0); posMerken();
}
// ab 3.263 (Fabian: „ein bisschen animierter“): Ein geschlossenes Fenster gleitet weg statt zu verschwinden. Die alte Fassung bleibt kurz als Abbild
// liegen, ohne data-k und Rollen, damit nichts sie anfasst oder vorliest.
function fensterWeg(el) {
  if (!document.documentElement.classList.contains("bewegt") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const x of [el, ...el.querySelectorAll("*")]) for (const a of ["data-k", "role", "id", "aria-modal", "aria-label"]) x.removeAttribute(a);
  el.classList.remove("neu", "nach"); el.classList.add("dialog-geist"); el.inert = true; document.body.appendChild(el);
  setTimeout(() => el.remove(), 230);
}
// Reiter antippen wie in nativen Apps: in einer Unterseite zurück zur Wurzel des Reiters, auf der Wurzel nach oben scrollen
function reiterTippen(id, aktivTab) {
  if (aktivTab !== id) return zeige(id);
  if (S.ansicht !== id || (S.para && S.para.teil && id !== "fortschritt")) return zeige(id, {}, { y: S.ansicht === id ? 0 : undefined });
  S.scrollZiel = null; window.scrollTo({ top: 0, behavior: document.documentElement.classList.contains("bewegt") ? "smooth" : "auto" });
}
function verlaufLeeren() { const n = S.stapel.length; S.stapel = []; if (n && !HOME_APP_IOS) { S.popIgnorieren = (S.popIgnorieren || 0) + 1; try { history.go(-n); } catch (e) { S.popIgnorieren--; } } }
function zurueck(standard, para) {
  const z = S.stapel.pop();
  if (!z) return zeige(standard, para, { zurueck: true });
  if (!HOME_APP_IOS) { S.popIgnorieren = (S.popIgnorieren || 0) + 1; try { history.back(); } catch (e) { S.popIgnorieren--; } }
  S.mehrMindest = z.n; zeige(z.a, z.p, { zurueck: true, y: z.y });
}
window.addEventListener("popstate", () => { // Zurück im Browser oder Wischen in Safari
  if (/^#(freund-|teilen=|health=)/.test(location.hash)) return; // Einladungs- und andere Links, kein Zurück
  if (S.popIgnorieren) { S.popIgnorieren--; merkeAnsicht(); return; } // eigener Schritt im Verlauf: nur die Adresse wieder auf die aktuelle Ansicht setzen
  if (S.dialog) { S.dialog = null; render(); }
  const z = S.stapel.pop(); if (z) { S.mehrMindest = z.n; zeige(z.a, z.p, { zurueck: true, y: z.y, still: true }); } // ab 3.146: Safari hat die Seite schon hereingewischt, nicht noch einmal einblenden
});
// Das Wischen selbst samt Übergang steht in 34-gesten.js.

// Englische Oberfläche (ab 3.4, Fabian: „vollständige deutsche und englische Oberfläche mit Sprachwahl“). Die App ist auf Deutsch geschrieben. Bei „English“
// übersetzt das Wörterbuch I18N_EN nach jedem Zeichnen Texte, Platzhalter und Beschriftungen: ganze Texte direkt, sonst Bausteine (die längsten zuerst).
// Übungsnamen und Anleitungen kommen auf Englisch von RepDB. Bereiche mit translate="no" bleiben unverändert.
// Ab 3.19 (Fabian: „auf Englisch sollen Planks Planks sein“): Teile ersetzen nur ganze Wörter („Plan“ machte aus „Plank“ „Workoutk“),
// und englische Übungsnamen bleiben, wie sie sind (aus „Band Pull Apart“ wurde sonst „Resistance Band Pull Apart“).
let I18N_TEILE = null, EN_NAMEN = null, EN_NAMEN_ZAHL = -1;
const BUCHSTABE = /[A-Za-zÄÖÜäöüß]/;
function ganzeWoerter(r, k, ersatz) {
  const a = BUCHSTABE.test(k[0]), z = BUCHSTABE.test(k[k.length - 1]); let o = "", i = 0, j;
  while ((j = r.indexOf(k, i)) >= 0) { const frei = !(a && j > 0 && BUCHSTABE.test(r[j - 1])) && !(z && BUCHSTABE.test(r[j + k.length] || "")); o += r.slice(i, j) + (frei ? ersatz : k); i = j + k.length; }
  return o + r.slice(i);
}
let EN_NAMEN_FRISCH = false; // ab 3.226: je Durchlauf nur einmal nachsehen, vorher für jedes Textstück alle 1500 Übungen
function englischeNamen() {
  if (EN_NAMEN && EN_NAMEN_FRISCH) return EN_NAMEN;
  EN_NAMEN_FRISCH = true; queueMicrotask(() => { EN_NAMEN_FRISCH = false; });
  const alle = [...Object.values(UEBUNGEN), ...Object.values(KATALOG), ...Object.values((S.db && S.db.uebungen) || {})];
  if (EN_NAMEN && alle.length === EN_NAMEN_ZAHL) return EN_NAMEN;
  const m = new Set(); for (const e of alle) for (const n of [e && e.name_en, e && e.vne]) if (n && n.length > 2) m.add(n);
  EN_NAMEN_ZAHL = alle.length; return (EN_NAMEN = [...m].sort((a, b) => b.length - a.length));
}
// ab 3.223: Was jemand selbst eingegeben hat, bleibt stehen, auch mitten in zusammengesetzten Zeilen („Testzug am Turm“ wurde „Testzug on Turm“).
// Gesammelt wird aus den Daten, nicht je Ansicht. Was die App selbst so nennt (Wörterbuch, eingebaute Übungen, Plantage), wird weiter übersetzt.
// Die Menge wächst nur, damit „… gelöscht“ den Namen auch danach noch kennt. Neue Freitext-Felder hier eintragen.
const EIGENE = new Set(); let EIGENE_LISTE = [], EIGENE_FRISCH = false, APP_NAMEN = null;
const appName = (t) => { eigeneTexte(); return APP_NAMEN.has(t); }; // ab 3.227: Name einer mitgelieferten Übung
function eigeneTexte() {
  if (EIGENE_FRISCH) return EIGENE_LISTE;
  if (!APP_NAMEN) APP_NAMEN = new Set([...Object.values(UEBUNGEN), ...Object.values(KATALOG)].map((e) => e.name));
  const vorher = EIGENE.size;
  const dazu = (t) => { if (typeof t !== "string") return; for (let z of t.split("\n")) { z = z.trim().replace(/( \(Kopie\))+$/, ""); if (z.length > 2 && BUCHSTABE.test(z) && I18N_EN[z] == null && !APP_NAMEN.has(z)) EIGENE.add(z); } };
  const alle = (o) => Object.values(o || {}), mit = (x) => (x.mit || []).forEach((m) => dazu(m && (m.n || (typeof m === "string" ? m : ""))));
  const db = S.db, A = S.aktiv;
  for (const e of alle(db.uebungen)) dazu(e.name);
  for (const v of alle(db.vorlagen)) { if (!(v.basis && v.basis.name === v.name)) dazu(v.name); dazu(v.ordner); dazu(v.notiz); }
  for (const x of alle(db.trainings)) { dazu(x.name); dazu(x.notiz); mit(x); }
  for (const x of alle(db.essen)) { dazu(x.notiz); mit(x); }
  for (const x of alle(db.koerper)) dazu(x.notiz);
  for (const x of alle(db.notizen)) dazu(x.text);
  if (A) { dazu(A.name); dazu(A.notiz); }
  dazu(db.einst.profilName);
  for (const f of (S.freunde || {}).liste || []) dazu(f.name);
  for (const p of (S.feed || {}).posts || []) { dazu(p.name); dazu(p.text); mit(p); if (!/^(essen|lauf)-/.test(p.tr || "")) dazu(p.titel); for (const u of p.uebungen || []) dazu(u && u.name); }
  for (const K of alle(S.komm)) for (const c of K.liste || []) { dazu(c.name); dazu(c.text); }
  if (EIGENE.size !== vorher) EIGENE_LISTE = [...EIGENE].sort((a, b) => b.length - a.length);
  EIGENE_FRISCH = true; return EIGENE_LISTE;
}
// ab 3.169: enText übersetzt auch, was nicht in der Seite steht (Rückfragen, Teilen, Bilder). Ein Beobachter übersetzt, was ohne
// render() neu in die Seite kommt (Suchlisten, Dialoge), dort standen deutsche Reste. EN_FERTIG: schon Übersetztes nicht noch einmal.
const EN_KURZ = /^(Wdh|Uhr| von)$/, EN_FERTIG = new WeakMap();
let EN_BEOBACHTER = null;
// ab 3.226: Schon Übersetztes merken (jedes Neuzeichnen bringt dieselben Texte), bis neue Übungsnamen oder eigene Texte dazukommen
const EN_MERK = new Map(); let EN_MERK_NAMEN = null, EN_MERK_ZAHL = -1;
function enText(t) {
  if (!t || !S.db || S.db.einst.sprache !== "en" || !BUCHSTABE.test(t)) return t;
  if (!I18N_TEILE) I18N_TEILE = Object.keys(I18N_EN).filter((k) => k.trim().length > 3 || /^\s\S+\s$/.test(k) || EN_KURZ.test(k)).sort((a, b) => b.length - a.length);
  const s = t.trim(); if (I18N_EN[s] != null) return t.replace(s, I18N_EN[s]);
  const namen = englischeNamen(), eigene = eigeneTexte(), geschuetzt = []; let r = t;
  if (namen !== EN_MERK_NAMEN || EIGENE.size !== EN_MERK_ZAHL || EN_MERK.size > 5000) { EN_MERK.clear(); EN_MERK_NAMEN = namen; EN_MERK_ZAHL = EIGENE.size; }
  const schon = EN_MERK.get(t); if (schon !== undefined) return schon;
  const schuetzen = (n) => { if (r.indexOf(n) >= 0) r = ganzeWoerter(r, n, "\u0001" + (geschuetzt.push(n) - 1) + "\u0002"); };
  for (const n of eigene) if (r.indexOf(n) >= 0 && namen.some((x) => n.indexOf(x) >= 0)) schuetzen(n); // eigener Name, in dem ein englischer steckt
  namen.forEach(schuetzen);
  let i = 0; // Bausteine und eigene Texte zusammen, die längsten zuerst: ein langer Satz der App geht vor einem kurzen eigenen Wort darin
  for (const k of I18N_TEILE) { while (i < eigene.length && eigene[i].length >= k.length) schuetzen(eigene[i++]); if (r.indexOf(k) >= 0) r = ganzeWoerter(r, k, I18N_EN[k]); }
  while (i < eigene.length) schuetzen(eigene[i++]);
  r = r.replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2"); // Dezimalkomma, nicht das Tausenderzeichen
  r = r.replace(/\u0001(\d+)\u0002/g, (_, i) => geschuetzt[+i]); EN_MERK.set(t, r);
  return r;
}
function textUebersetzen(n) {
  if ((n.parentElement && n.parentElement.closest("[translate=no]")) || EN_FERTIG.get(n) === n.nodeValue) return;
  const v = enText(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; EN_FERTIG.set(n, v);
}
const EN_ATTRIBUTE = ["placeholder", "aria-label", "title", "alt"];
function attributeUebersetzen(el) {
  if (!el.getAttribute || el.closest("[translate=no]")) return;
  for (const a of EN_ATTRIBUTE) { const v = el.getAttribute(a); if (v) { const w = enText(v); if (w !== v) el.setAttribute(a, w); } }
}
function teilUebersetzen(wurzel) {
  if (wurzel.nodeType === 3) return textUebersetzen(wurzel);
  if (wurzel.nodeType !== 1) return;
  const gang = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
  for (let n = gang.nextNode(); n; n = gang.nextNode()) textUebersetzen(n);
  for (const el of [wurzel, ...wurzel.querySelectorAll("[placeholder],[aria-label],[title],[alt]")]) attributeUebersetzen(el);
}
function uebersetzen(wurzel) {
  if (!wurzel || !S.db || S.db.einst.sprache !== "en") return;
  if (!EN_BEOBACHTER) {
    EN_BEOBACHTER = new MutationObserver((liste) => {
      if (S.db.einst.sprache !== "en") return;
      EIGENE_FRISCH = false;
      for (const m of liste) if (m.type === "childList") m.addedNodes.forEach(teilUebersetzen); else textUebersetzen(m.target);
    });
    EN_BEOBACHTER.observe(wurzel, { childList: true, characterData: true, subtree: true });
  }
  EIGENE_FRISCH = false; teilUebersetzen(wurzel);
  EN_BEOBACHTER.takeRecords(); // gerade ganz übersetzt, nicht gleich noch einmal
}
function aussehenSetzen() { // ab 3.20: Akzentfarbe und Erscheinungsbild
  const E = (S.db && S.db.einst) || {}, r = document.documentElement;
  r.lang = E.sprache || "de";
  const D = designJetzt(), F = E[farbSchluessel()], dunkel = istDunkel(); // ab 3.261 Design (51-designs.js)
  if (D === "klassisch") delete r.dataset.design; else r.dataset.design = D;
  if (dunkel) r.dataset.dunkel = ""; else delete r.dataset.dunkel;
  if (F && F !== (D === "klassisch" ? "blau" : "original")) r.dataset.farbe = F; else delete r.dataset.farbe;
  if (E.modus === "hell" || E.modus === "dunkel") r.dataset.modus = E.modus; else delete r.dataset.modus;
  if (E.notizStil === "zettel") r.dataset.notiz = "zettel"; else delete r.dataset.notiz; // ab 3.249
  const metas = document.querySelectorAll('meta[name="theme-color"]'); // Statusleiste passend zum festen Erscheinungsbild
  if (metas.length === 2) { const [hell, nacht] = DESIGN_GRUND[D]; metas[0].content = E.modus === "dunkel" ? nacht : hell; metas[1].content = E.modus === "hell" ? hell : nacht; }
}
const FARBEN = [["blau", "Blau", "#2F6BEA"], ["violett", "Violett", "#5856D6"], ["pink", "Pink", "#D11A5B"], ["orange", "Orange", "#C25400"], ["gruen", "Grün", "#1D7A3A"], ["tuerkis", "Türkis", "#00798A"], ["grafit", "Grafit", "#3A3A44"]];
// ab 3.208: Ein Programmfehler kostet höchstens die eine Ansicht. Geht gar nichts mehr, kommt die Notfall-Seite (02-fehler.js) statt Weiß.
function render() { try { trFest = false; trainingsNeu(); trFest = true; zeichnen(); } catch (e) { fehlerMerken(e); notfallZeigen(); } finally { trFest = false; } }
function sicher(was, sonst) { try { return was(); } catch (e) { fehlerMerken(e); return sonst && sonst(); } }
function fehlerKarte() {
  return [h("section", { class: "karte stapel", "data-k": "fehler-karte", role: "alert" }, h("h2", null, zwei("Diese Ansicht geht gerade nicht", "This screen is not working right now")),
    h("p", null, zwei("Deine Daten sind gespeichert und wurden nicht verändert.", "Your data is saved and was not changed.")),
    S.ansicht === "training" ? knopf(zwei("Neu laden", "Reload"), () => location.reload(), "fehler-neu", "haupt breit") : knopf(zwei("Zum Start", "Go to start"), () => { S.dialog = null; zeige("training"); }, "fehler-start", "haupt breit"),
    knopf(zwei("Sicherung speichern", "Save backup"), () => sicherungSpeichern().catch((e) => { fehlerMerken(e); notfallDatei(); }), "fehler-sicherung", "zweit breit"),
    KONTAKT ? knopf(zwei("Problem melden", "Report a problem"), problemMelden, "fehler-melden", "zweit breit") : null)];
}
function problemMelden() { S.dialog = { art: "problem" }; render(); }
function problemTeil(zu) {
  const text = meldungText();
  return [h("h2", null, zwei("Problem melden", "Report a problem")),
    h("p", { class: "klein" }, zwei("Das steht in der E-Mail. Sie geht erst ab, wenn du sie selbst abschickst.", "This goes into the email. Nothing is sent until you send it yourself.")),
    h("pre", { class: "meldung-text", "data-k": "problem-text", tabindex: "0", translate: "no" }, text),
    h("p", { class: "klein leise" }, zwei("An: ", "To: ") + KONTAKT),
    h("a", { class: "knopf haupt breit", "data-k": "problem-mail", href: meldungAdresse(KONTAKT, text) }, zwei("E-Mail öffnen", "Open email")),
    navigator.clipboard ? knopf(zwei("Text kopieren", "Copy text"), () => navigator.clipboard.writeText(text).then(() => { S.dialog = null; S.hinweis = zwei("Kopiert.", "Copied."); render(); }).catch(() => {}), "problem-kopieren", "zweit breit") : null,
    knopf(zwei("Schließen", "Close"), zu, "problem-zu", "zweit breit")];
}
// ab 3.208: einmal sagen, wenn beim Öffnen etwas beschädigt war
function defektKarte() {
  if (!ls.get("kb-defekt-neu", false)) return null;
  return h("section", { class: "karte stapel", "data-k": "defekt-karte", role: "alert" }, h("h2", null, zwei("Ein Teil deiner Daten war beschädigt", "Some of your data was damaged")),
    h("p", { class: "klein" }, S.dbUnlesbar ? zwei("Der gespeicherte Stand ließ sich nicht lesen. Speichere ihn als Datei. Hast du eine ältere Sicherung, lade sie in den Einstellungen.", "The saved data could not be read. Save it as a file. If you have an older backup, load it in Settings.")
      : zwei("Die betroffenen Einträge werden nicht angezeigt. Sie sind aufgehoben und stehen mit in der Sicherungsdatei.", "The affected entries are hidden. They are kept and included in the backup file.")),
    h("div", { class: "zeile umbruch" }, knopf(zwei("Sicherung speichern", "Save backup"), () => sicherungSpeichern().catch(() => notfallDatei()), "defekt-sicherung", "klein haupt"),
      KONTAKT ? knopf(zwei("Problem melden", "Report a problem"), problemMelden, "defekt-melden", "klein zweit") : null,
      knopf(zwei("Verstanden", "Got it"), () => { ls.del("kb-defekt-neu"); render(); }, "defekt-ok", "klein zweit")));
}
function zeichnen() {
  rekFrisch = false; // ab 3.196: Rekorde neu prüfen
  aussehenSetzen(); S.aktualisieren = null; // Ziehen zum Aktualisieren setzt die Ansicht selbst (Feed, Profil)
  S.frischJetzt = S.frisch; S.frisch = null; // gerade abgehakter Satz leuchtet nur in diesem Durchgang auf (ab 3.6)
  S.blinkJetzt = S.blink; S.blink = null; // ab 3.274: durch die Reserve geänderte Felder blinken einmal
  if (S.ansicht === "fortschritt" && S.para.teil === "freunde") { S.ansicht = "feed"; } // ab 3.19 gehören Freunde zum Feed
  if (S.ansicht === "feed" && S.para.teil === "freunde") { S.ansicht = "profil"; S.para = {}; } // ab 3.26: statt „Aktivität“ das Profil
  const a = S.ansicht, inhalt = sicher(() => a === "verlauf" || a === "fortschritt" ? viewFortschritt() : a === "tr" ? viewTraining() : a === "uebungen" ? uebungenBreit() : a === "uebung" ? viewUebung()
    : a === "vorlage" ? viewVorlage() : a === "mehr" ? viewMehr() : a === "studien" ? viewStudien() : a === "plan" ? viewPlan() : a === "meinplan" ? viewMeinPlan() : a === "feed" ? viewFeed() : a === "essen" ? viewEssen() : a === "profil" ? viewProfil() : a === "vorlagen" ? viewVorlagen() : a === "freund" ? viewFreundProfil() : a === "rueckblick" ? viewRueckblick() : a === "laufen" ? viewLaufen() : a === "recht" ? viewRecht() : trainingOffen() ? viewAktiv() : viewStart(), fehlerKarte);
  // Ab 3.26 fünf Reiter wie in den großen Apps (Instagram, Strava, Hevy): Studien und Einstellungen stehen im Profil
  const tabs = [["training", "Training", "hantel"], ["fortschritt", "Fortschritt", "kurve"], ["feed", "Freunde", "leute"], ["uebungen", "Übungen", "liste"], ["profil", "Profil", "person"]];
  if (laufenAn() || a === "laufen") tabs.splice(2, 0, ["laufen", "Laufen", "laufen"]); // ab 3.125: Zusatz „Laufen“ als eigener Bereich im Menü
  const aktivTab = { rueckblick: "fortschritt", tr: "fortschritt", verlauf: "fortschritt", uebung: "uebungen", vorlage: "training", vorlagen: "training", plan: "training", meinplan: "training", essen: "training", mehr: "profil", recht: "profil", studien: "profil", freund: "feed" }[a] || a;
  // Bewegung (ab 3.6): Auftritte nur beim Wechsel, nicht bei jedem Neuzeichnen (render baut alles neu)
  const rein = S.neuAnsicht, rueckNeu = !!S.rueck && S.rueck !== S.rueckVorher, dialogNeu = !!S.dialog && S.dialog !== S.dialogVorher, timerNeu = !!S.timer && S.timer !== S.timerVorher, hinweisNeu = !!S.hinweis && S.hinweis !== S.hinweisVorher;
  S.neuAnsicht = false; S.dialogVorher = S.dialog; S.timerVorher = S.timer; S.hinweisVorher = S.hinweis; S.rueckVorher = S.rueck;
  const mitRueck = !!S.rueck && Array.isArray(S.hinweis); // nur unter der eigenen Meldung, nicht unter einer späteren
  const dialogWar = !!$app.querySelector("[role=dialog]"), fokusWar = fokusMerken(); S.dialogZu = null;
  const imTraining = trainingOffen(), altMain = $app.querySelector("main.seite"), blattAuf = imTraining && rein && !!altMain && !altMain.classList.contains("im-training") && blattBewegt(); // ab 3.272
  if (blattAuf) blattAbbild(altMain, $app.querySelector(".unten"), "blatt-geist unter");
  const dlg = S.dialog ? sicher(dialog, () => { S.dialog = null; return null; }) : null, tl = S.timer || (S.aktiv && (S.rirFrage || S.rirFolge)) ? sicher(timerLeiste) : null;
  if (dlg && dialogNeu) dlg.classList.add("neu"); if (tl && timerNeu) tl.classList.add("neu");
  // ab 3.260: große Uhr über allem; die Meldung steht dann in ihr
  const meldung = S.hinweis ? h("div", { class: "hinweis" + (mitRueck ? " mit-rueck" : "") + (hinweisNeu ? " neu" : ""), "data-k": "hinweis" }, S.hinweis, mitRueck ? h("button", { type: "button", class: "rueck-knopf", "data-k": "rueckgaengig", onclick: rueckgaengig }, "Rückgängig") : null) : null;
  const voll = vollDa() ? sicher(() => vollUhr(meldung), () => null) : null, vollWar = !!$app.querySelector("[data-k=voll]");
  if (voll && !vollWar) voll.classList.add("neu"); S.voll = !!voll;
  // Ab 3.26: Scrollstellen in Dialogen und Listen und schon geladene Bilder bleiben beim Neuzeichnen erhalten (kein Springen, kein Flackern)
  const altScroll = new Map(); for (const el of $app.querySelectorAll(".dialog, .dialog [data-k], [data-k].quer, .md-liste, .sam-liste")) if (el.scrollTop > 0 || el.scrollLeft > 0) altScroll.set(el.getAttribute("data-k") || el.className, [el.scrollTop, el.scrollLeft]);
  const altBilder = new Map(); for (const el of $app.querySelectorAll("img[src]")) if (el.complete && el.naturalWidth) altBilder.set(el.getAttribute("src"), el);
  const neu = [
    h("main", { class: "seite" + (imTraining ? " im-training" : "") + (breit() ? " s-" + a + (["fortschritt", "verlauf", "uebungen", "uebung", "tr", "vorlage", "meinplan", "plan", "essen", "studien"].includes(a) || (a === "training" && !imTraining && !ganzNeu()) ? " weit" : "") : "") + (blattAuf ? " blatt-auf" : rein ? " rein r-" + (S.richtung || "reiter") : "") }, a === "training" && !S.aktiv ? defektKarte() : null, inhalt),
    !voll && !mitRueck ? meldung : null,
    h("div", { class: "unten" + (imTraining ? " training" : "") + (blattAuf ? " blatt-auf" : rein ? " rein" : "") },
      !voll && mitRueck ? meldung : null, /* ab 3.88; ab 3.220 unten über den Leisten, oben lag er auf „Beenden“ */
      S.aktiv && !imTraining ? miniLeiste() : null,
      imTraining ? tl : null, // ab 3.272: die Pause steht nur im Training, sonst zeigt sie die Mini-Leiste
      imTraining ? null : h("nav", { class: "tabs", "aria-label": "Bereiche" }, tabs.map(([id, name, icon]) => h("button", { type: "button", "data-k": "tab-" + id, "aria-current": aktivTab === id ? "page" : null, onclick: () => reiterTippen(id, aktivTab), ...haltenReiter(id) },
        id === "profil" ? profilBildKlein() : ic(icon), h("span", null, name)))),
      imTraining ? tastLeiste() : null),
    voll, dlg].filter(Boolean);
  requestAnimationFrame(() => { const u = $app.querySelector(".unten"); if (u) { document.documentElement.style.setProperty("--unten-h", u.offsetHeight + "px"); if (window.ResizeObserver && !window.__kbUntenRO) { window.__kbUntenRO = new ResizeObserver(() => { const x = document.querySelector(".unten"); if (x) document.documentElement.style.setProperty("--unten-h", x.offsetHeight + "px"); }); } if (window.__kbUntenRO) { window.__kbUntenRO.disconnect(); window.__kbUntenRO.observe(u); } } }); // ab 3.110.1: Platz unter dem Inhalt = Höhe der schwebenden Leisten
  for (const t of neu) for (const img of t.querySelectorAll ? t.querySelectorAll("img[src]") : []) { const alt = altBilder.get(img.getAttribute("src"));
    if (alt && alt !== img && !img.isConnected) { alt.className = img.className; alt.alt = img.alt; img.replaceWith(alt); altBilder.delete(img.getAttribute("src")); } }
  if (dlg) for (const t of neu) if (t !== dlg && t.tagName !== undefined && !t.classList.contains("hinweis")) t.inert = true; // ab 3.193: hinter dem Fenster nichts anwählbar
  if (voll) for (const t of neu) if (t !== voll) t.inert = true;
  const altDlg = $app.querySelector(".dialog-hg"), geist = document.querySelector(".dialog-geist");
  if (dlg && dialogNeu && (altDlg || geist)) dlg.classList.add("nach"); // ab 3.263: Fenster folgt auf Fenster, der Hintergrund blendet nicht neu ein
  if (dlg && geist) geist.remove();
  $app.replaceChildren(...neu);
  if (!dlg && altDlg) fensterWeg(altDlg);
  for (const el of $app.querySelectorAll(".dialog, .dialog [data-k], [data-k].quer, .md-liste, .sam-liste")) { const w = altScroll.get(el.getAttribute("data-k") || el.className); if (w) { el.scrollTop = w[0]; el.scrollLeft = w[1]; } }
  sperreSetzen(!!S.dialog || !!voll);
  if (S.hinweis && (hinweisNeu || rueckNeu)) { clearTimeout(S.hinweisUhr); /* ab 3.159: nur ein neuer Hinweis startet die Uhr, sonst blieb er beim Weitertippen stehen */ S.hinweisUhr = setTimeout(hinweisWeg, Array.isArray(S.hinweis) || String(S.hinweis).length > 70 ? 6000 : 3500) /* ab 3.227 lange Sätze länger */; } /* ab 3.88: mit Rückgängig länger */
  zeichneUhren(); wachHalten(); uebersetzen($app); if (designJetzt() === "kraft") requestAnimationFrame(kraftRunter);
  fokusSetzen($app, fokusWar, !!rein, dialogWar);
  rahmenPruefen(); // ab 3.271
  if (hinweisNeu) { const el = $app.querySelector("[data-k=hinweis]"); if (el) { const t = [...el.childNodes].filter((n) => !(n.classList && n.classList.contains("rueck-knopf"))).map((n) => n.textContent).join(" "); ansage(mitRueck ? enText(t) + " " + enText("Rückgängig ist möglich.") : t); } }
  if (S.startY != null) { const y = S.startY; S.startY = null; scrollZu(y); } // nach dem Neuladen an dieselbe Stelle
  S.posKeyAktuell = posKey();
}
// ab 3.220: Solange „Rückgängig“ den Fokus hat (Tastatur, Vorlesen), bleibt die Meldung stehen. Danach darf ein zurückgehaltenes Foto online gelöscht werden.
function hinweisWeg() {
  const a = document.activeElement; if (a && a.getAttribute && a.getAttribute("data-k") === "rueckgaengig" && a.matches(":focus-visible")) { S.hinweisUhr = setTimeout(hinweisWeg, 3000); return; }
  S.hinweis = null; S.rueck = null; const el = document.querySelector("[data-k=hinweis]"); if (el) el.remove();
  if (S.fotoHalt) { S.fotoHalt = null; if (S.nutzer && S.offen.size) hochladen(); }
}
// Ab 3.26 (Fabian: „wenn man auf die KI drückt und scrollt, sieht man, wie sich der Hintergrund bewegt“): Solange ein Blatt offen ist, steht die Seite dahinter fest.
// Auf dem iPhone reicht overflow: hidden nicht, deshalb wird der Körper fixiert und die Scrollstelle danach wiederhergestellt.
// ab 3.28 (Fabian: „wenn man auf die KI drückt, gibt es auf einmal unten einen zusätzlichen Streifen“): Der fixierte Körper verschob auf dem iPhone
// die Reiterleiste. Jetzt bleibt die Seite, wo sie ist; overflow: hidden und ein Wächter für Wischbewegungen außerhalb scrollbarer Bereiche halten sie fest.
function sperreSetzen(an) { document.documentElement.classList.toggle("gesperrt", !!an); }
if (typeof document !== "undefined") document.addEventListener("touchmove", (e) => {
  if (!S.dialog || e.defaultPrevented || e.touches.length !== 1) return;
  for (let el = e.target; el && el.nodeType === 1; el = el.parentElement) {
    if (el.classList.contains("dialog-hg") || el === document.body) break;
    const st = getComputedStyle(el);
    if ((/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 1) || (/(auto|scroll)/.test(st.overflowX) && el.scrollWidth > el.clientWidth + 1)) return;
    if (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && el.type === "range")) return;
  }
  e.preventDefault();
}, { passive: false });
function timerLeiste() {
  const reserve = reserveZeile(); // ab 3.274
  if (!S.timer) return reserve ? h("div", { class: "timer nur-reserve", "data-k": "reserve-leiste" }, reserve) : null;
  return h("div", { class: "timer" + (S.timer.fertig ? " fertig" : "") + (reserve ? " mit-reserve" : ""), "data-k": "timer", role: "timer" },
    h("div", { class: "timer-balken" }, h("i")),
    h("button", { type: "button", class: "rund", "data-k": "timer-minus", onclick: () => timerPlus(-15), "aria-label": "15 Sekunden weniger" }, "−15"),
    h("div", { class: "dehn mitte" }, h("span", { class: "klein leise" }, "Pause"), h("strong", { class: "zahl gross", "data-k": "timer-zeit" }, "")),
    h("button", { type: "button", class: "rund", "data-k": "timer-plus", onclick: () => timerPlus(15), "aria-label": "15 Sekunden mehr" }, "+15"),
    h("button", { type: "button", class: "rund text", "data-k": "timer-weg", onclick: () => { stoppeTimer(); render(); } }, "Weiter"),
    reserve,
    (() => { const n = naechsterSatz(), le = S.aktiv && S.aktiv.letzter; return n && (!le || n.xi !== le[0]) /* ab 3.272: nur, wenn es zu einer anderen Übung geht */ ? h("span", { class: "timer-naechst", "data-k": "timer-naechst" }, h("span", { class: "tn-name" }, "Als Nächstes: ", h("b", null, n.name)), n.wert ? h("b", { class: "tn-wert" }, " · " + n.wert) : null) : null; })()); // ab 3.43; ab 3.159 wird nur der Name gekürzt, nie Gewicht und Wiederholungen
}

/* Start: Vorlagen und leeres Training */
// ab 3.276 (Umbau Schritt 5, Fable): eine Aufgabe pro Bildschirm. Oben Woche und nächstes Training, darunter zwei ruhige Knöpfe und die Liste „Mehr“.
// Was früher als Karte unter dem Startknopf stand, ist jetzt eine Zeile, die die Karte als Blatt öffnet.
// ab 3.278 (Umbau Schritt 7): „Frag die Studien“ hat einen festen Platz statt des schwebenden Punkts: oben rechts auf den vier Hauptseiten und in den „…“-Menüs
function kiOeffnen() {
  S.dialog = { art: "ki" }; render();
  setTimeout(() => { const f = document.querySelector("[data-k=studien-frage]"); if (f && matchMedia("(pointer: fine)").matches) f.focus(); });
}
function fragenKnopf() { return h("button", { type: "button", class: "symbol-knopf fragen", "data-k": "fragen", "aria-label": "Frag die Studien (KI)", title: "Fragen", onclick: kiOeffnen }, ic("funken")); }
function mitFragen(kopf) { kopf.classList.add("mit-fragen"); kopf.appendChild(fragenKnopf()); return kopf; }
function viewStart() {
  const vorlagen = lebend(S.db.vorlagen).sort((a, b) => (a.plan ? 0 : 1) - (b.plan ? 0 : 1) || a.name.localeCompare(b.name, "de"));
  const P = aktiverPlan(), naechste = P ? planNaechster(P) : null;
  const mitPlan = !!(naechste && !naechste.weg);
  const D = ganzNeu() ? null : designStart(P, mitPlan ? naechste : null); // ab 3.261: Kopf und Plan-Karte je Design
  const kopf = D ? D.kopf : h("header", { class: "kopf" }, h("p", { class: "klein fett leise" }, datumText(jetzt(), true)), h("h1", null, "Training"));
  if (ganzNeu()) return [kopf, fremdKarte(), speicherKarte(), einstiegKarte()]; // ab 3.277: Vorlagen, Essen, Mobility und Hinweise erst nach dem ersten Training
  mitFragen(kopf); // beim ersten Öffnen (oben) bleibt die Seite ohne: ein Satz und die Knöpfe
  const leeres = (klasse) => knopf([ic("plus"), "Leeres Training"], () => starteTraining(null), "start-leer", klasse);
  const planKarte = !mitPlan ? null : D && D.plan !== undefined ? D.plan : naechsteGruppe(P, naechste);
  const oben = mitPlan
    ? [wochenKarte(), planKarte, h("div", { class: "zwei-knoepfe" }, andersKnopf(naechste), S.aktiv ? null : leeres("zweit"))]
    : [wochenKarte(), S.aktiv ? null : leeres("haupt breit"), andersKnopf(null),
      h("article", { class: "kachel held farbe-2", "data-k": "plan-cta" }, h("h2", { class: "gross-titel" }, "Dein Trainingsplan"),
        h("p", { class: "leise" }, "Zwei kurze Fragen, dann stellt das Kraftbuch dir Trainingstage mit Übungen, Sätzen und Wiederholungsbereichen zusammen."),
        h("div", null, knopf("Plan erstellen", () => zeige("plan"), "plan-erstellen", "weiss")))];
  const unten = [mehrListe(mitPlan), ...(mitPlan ? [] : vorlagenTeil(vorlagen, false, false))];
  return [
    kopf,
    S.aktiv && !mitPlan ? knopf("Weiter trainieren", trainingOeffnen, "weiter-training", "haupt breit") : null, // ab 3.272
    fremdKarte(),
    speicherKarte(), // voller Speicher ist eine Warnung, sie bleibt offen sichtbar
    leichtKarte(true), // ab 3.54: laufende leichte Woche oben
    ...[zweiSpalten(oben, unten)].flat(Infinity),
  ];
}
const planDauer = (v) => { const s = dauerSchnitt(v); return s ? "etwa " + Math.round(s.ms / 60000) + " Min" : dauerGrob(v).replace("Minuten", "Min"); };
const planHeute = () => (heuteTrainiert() ? h("p", { class: "klein leise" }, "Nächstes Mal, heute schon trainiert") : null);
const planWo = (P, n) => tagWort(planTage(P).indexOf(n)) + zwei(" von ", " of ") + planTage(P).length + " · " + enText(planDauer(sanftVorlage(n))) + (sanftFuer(n) ? zwei(" · sanfter Anfang", " · easy start") : "");
// Name des nächsten Trainings: Antippen zeigt den ganzen Plan
const planTitel = (n, tag, klasse) => h("button", { type: "button", class: "naechstes-titel " + (klasse || ""), "data-k": "plan-ansehen", "aria-label": "Ganzer Plan: " + n.name, onclick: () => zeige("meinplan") }, h(tag || "h2", { class: "gross-titel", translate: "no" }, enText(n.name)), ic("rechts"));
// ab 3.272 steht hier „Weiter trainieren“, wenn ein Training läuft
const startOderWeiter = (n, inhalt, klasse) => (S.aktiv ? knopf("Weiter trainieren", trainingOeffnen, "weiter-training", "haupt breit " + (klasse || "")) : planStart(n, inhalt, klasse || ""));
// Übungsnamen in einer Zeile: so viele ganze Namen, wie passen, dann „+4“ (namenPassen läuft nach dem Zeichnen)
function namenZeile(namen) {
  const el = h("p", { class: "namen-zeile leise", "data-k": "naechstes-uebungen", translate: "no" }, namen.join(" · "));
  requestAnimationFrame(() => namenPassen(el, namen));
  return el;
}
function namenPassen(el, namen) {
  if (!el.isConnected) return;
  for (let n = namen.length; n > 0; n--) {
    el.textContent = namen.slice(0, n).join(" · ") + (n < namen.length ? " +" + (namen.length - n) : "");
    if (el.scrollWidth <= el.clientWidth) return;
  }
}
function naechsteGruppe(P, n) {
  const v = sanftVorlage(n);
  return h("section", { class: "gruppe naechstes-gruppe", "data-k": "naechstes", ...haltenVorlage(n) },
    planHeute(), planTitel(n), h("p", { class: "leise", "data-k": "naechstes-wann" }, planWo(P, n)), pausenZeile(n),
    namenZeile(v.uebungen.map((x) => uebung(x.u).name)), startOderWeiter(n, "Starten", ""));
}
const andersKnopf = (n) => (S.aktiv ? null : knopf("Heute anders", () => { S.dialog = { art: "anders" }; render(); }, "heute-anders", "zweit" + (n ? "" : " breit")));
// Blatt „Heute anders“: kürzer, Vorschlag für heute, anderer Plantag
function andersTeil(zu) {
  const P = aktiverPlan(), n = P ? planNaechster(P) : null, v = n && !n.weg ? sanftVorlage(n) : null;
  const andere = P ? planTage(P).filter((t) => !n || t.id !== n.id) : [];
  const offenWar = S.kurzFuer; S.kurzFuer = v ? v.id : null;
  const kurz = v && !v.mobility && kurzSek(v.uebungen) > 35 * 60 ? kurzWahl(v) : null;
  S.kurzFuer = offenWar;
  return [h("h2", null, "Heute anders"), kurz, karteAus("heute") ? null : heuteKarte(),
    andere.length ? h("p", { class: "klein leise" }, "Anderer Plantag") : null,
    andere.length ? h("div", { class: "gruppe" }, andere.map((t) => h("button", { type: "button", class: "gr-zeile", "data-k": "vorlage-start-" + t.id, onclick: () => { S.dialog = null; starteTraining(t); } },
      h("span", { class: "dehn", translate: "no" }, t.name), h("span", { class: "gr-wert" }, planDauer(t)), ic("rechts")))) : null,
    knopf("Schließen", zu, "anders-zu", "zweit breit")];
}
// Liste „Mehr“: alles Weitere als Zeile
function mehrListe(mitPlan) {
  const zeile = (k, text, wert, tun) => h("button", { type: "button", class: "gr-zeile", "data-k": k, onclick: tun }, h("span", { class: "dehn" }, text), wert ? h("span", { class: "gr-wert" + (/^\d/.test(wert) ? " zahl" : "") }, wert) : null, ic("rechts"));
  const karte = (was) => () => { S.dialog = { art: "karte", was }; render(); };
  const heute = new Date(jetzt()); heute.setHours(0, 0, 0, 0);
  const essen = mahlzeiten().filter((e) => e.zeit >= heute.getTime()), eiweiss = eiweissHeute(essen);
  const rest = erholung(), namen = rest.map((e) => zwei(MUSKEL_NAME[e.k], enText(MUSKEL_NAME[e.k]))), zahlN = namen.slice(0, 2).join(", ").length > 18 ? 1 : 2; // nie abgeschnitten, dann „+3“
  const erholt = karteAus("erholung") || !rest.length ? null : namen.slice(0, zahlN).join(", ") + (namen.length > zahlN ? " +" + (namen.length - zahlN) : "");
  const hinweis = einHinweis(handyKarte(), leichtKarte(false), monatKarte(), sicherungKarte(), kalenderKarte()), titel = (el) => { const t = el.querySelector("h2, h3, strong"); return t ? t.textContent.split(". ")[0].replace(/[.?:]$/, "") : "Hinweis"; };
  const neu = neuKarte();
  return h("section", { class: "mehr-liste" }, h("h2", { class: "gruppe-titel" }, "Mehr"), h("div", { class: "gruppe" },
    hinweis ? h("button", { type: "button", class: "gr-zeile hinweis-zeile", "data-k": "hinweis-zeile", onclick: karte("hinweis") }, h("span", { class: "neu-punkt", "aria-hidden": "true" }), h("span", { class: "dehn", translate: "no" }, titel(hinweis)), ic("rechts")) : null,
    neu ? h("button", { type: "button", class: "gr-zeile hinweis-zeile", "data-k": "neu-zeile", onclick: karte("neu") }, h("span", { class: "neu-punkt", "aria-hidden": "true" }), h("span", { class: "dehn" }, "Neu im Kraftbuch"), ic("rechts")) : null,
    mitPlan ? zeile("vorlagen-auf", "Vorlagen", null, () => zeige("vorlagen")) : null,
    h("div", { "data-k": "essen-heute" }, zeile("essen-tagebuch", "Essen", eiweiss ? eiweiss + " / " + eiweissZiel().g + " g" : essen.length ? essen.length + (essen.length === 1 ? " Mahlzeit" : " Mahlzeiten") : "Noch nichts", () => zeige("essen"))),
    erholt ? zeile("erholung-auf", "Erholung", erholt, karte("erholung")) : null,
    laufenAn() ? zeile("start-lauf", "Lauf eintragen", null, () => { S.laufForm = laufLeer(); S.laufAuf = true; zeige("laufen"); }) : null,
    zeile("mobility-auf", "Mobility", null, karte("mobility"))));
}
// Blatt mit einer Karte, die früher auf der Startseite lag. Ist sie erledigt (etwa „Verstanden“), schließt sich das Blatt.
function karteTeil(D, zu) {
  const el = D.was === "erholung" ? erholungKarte() : D.was === "neu" ? neuKarte() : D.was === "mobility" ? mobilityTeil(true) : D.was === "handy" ? handyKarte() : einHinweis(handyKarte(), leichtKarte(false), monatKarte(), sicherungKarte(), kalenderKarte());
  return el ? [el, knopf("Schließen", zu, "karte-zu", "zweit breit")] : null;
}
// ab 3.276: Vorlagen haben ihre eigene Seite, sobald ein Plan da ist
function viewVorlagen() {
  const vorlagen = lebend(S.db.vorlagen).sort((a, b) => (a.plan ? 0 : 1) - (b.plan ? 0 : 1) || a.name.localeCompare(b.name, "de"));
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("training") }, ic("links"), "Training"), h("h1", null, "Vorlagen")),
    ...vorlagenTeil(vorlagen, false, false, true)];
}
function laufStartKnopf() { return laufenAn() ? knopf([ic("laufen"), "Lauf eintragen"], () => { S.laufForm = laufLeer(); S.laufAuf = true; zeige("laufen"); }, "start-lauf", "zweit breit") : null; }
// ab 3.153 (Fabian: „was zu viel ist, was verwirrend ist“): Mit Plan steht der nächste Tag schon oben, die Vorlagen (dieselben Plan-Tage noch einmal) sind
// deshalb eine Zeile zum Aufklappen. Ob offen oder zu, merkt sich das Gerät (kb-vorlagen-auf). Ohne Plan wie bisher.
// ab 3.200: ebenso beim allerersten Öffnen, solange es nur die drei mitgelieferten gibt (sie standen neben „Womit willst du anfangen?“ als weitere Wahl).
function vorlagenTeil(vorlagen, mitPlan, neu, seite) {
  const auf = seite || !(mitPlan || neu) || ls.get("kb-vorlagen-auf", false), um = () => { ls.set("kb-vorlagen-auf", !auf); if (auf) S.bibAuf = false; render(); };
  if (!auf) return [h("div", { class: "neben" }, h("section", { class: "neben-zeile" }, h("button", { type: "button", class: "neben-haupt", "data-k": "vorlagen-auf", "aria-expanded": "false", onclick: um },
    h("span", { class: "stapel eng dehn" }, h("span", { class: "fett" }, "Vorlagen"), h("span", { class: "klein leise" }, neu ? "Eigene anlegen oder fertige nehmen" : "Deine Trainingstage, eigene und fertige Vorlagen")), ic("rechts"))))];
  return [h("div", { class: "zeile abstand umbruch" }, /* ab 3.233: auf 320 px lag „Finished“ über „Templates“ */
    seite ? h("span", { class: "dehn" }) : mitPlan || neu ? h("h2", { class: "dehn" }, h("button", { type: "button", class: "titel-klapp", "data-k": "vorlagen-auf", "aria-expanded": "true", onclick: um }, h("span", null, "Vorlagen"), ic("hoch"))) : h("h2", { class: "dehn" }, "Vorlagen"),
    h("button", { type: "button", class: "text-knopf", "data-k": "vorlagen-bib", onclick: () => { S.bibAuf = !S.bibAuf; render(); } }, "Fertige"), h("button", { type: "button", class: "text-knopf", "data-k": "vorlage-neu", onclick: () => neueVorlage() }, "Neue Vorlage")),
    bibliothekTeil(), // ab 3.75
    vorlagen.length ? vorlagenGruppiert(vorlagen) : leer("Noch keine Vorlagen. Erstell einen Plan, leg eine Vorlage an oder speichere ein Training als Vorlage.")];
}
// Mobility (ab 3.3, Fabian: eingeschränkte Schultermobilität, verkürzte Oberschenkelrückseiten). Optional und getrennt vom Krafttraining: Diese Trainings
// zählen nicht zu den Sätzen pro Muskel. Regelmäßiges Dehnen kann die Beweglichkeit verbessern (Thomas et al. 2018), Krafttraining über den vollen
// Bewegungsweg ähnlich gut (Afonso et al. 2021). Bewusst vorsichtig formuliert, ohne Heilversprechen.
const MOBILITY = [
  { id: "mob-schulter", name: "Mobility Schulter", farbe: 5, text: "Für mehr Bewegungsfreiheit über Kopf und in der Brustwirbelsäule.",
    uebungen: [["doorway-chest-stretch", 2, 30, 45], ["bench-lat-stretch", 2, 30, 45], ["thread-the-needle", 2, 30, 45], ["cross-body-shoulder-stretch", 2, 30, 45], ["puppy-pose", 2, 30, 45], ["band-shoulder-external-rotation", 2, 12, 15]] },
  { id: "mob-ham", name: "Mobility Oberschenkelrückseite", farbe: 3, text: "Für die Oberschenkelrückseite und das Beugen aus der Hüfte.",
    uebungen: [["banded-hamstring-stretch", 3, 30, 60], ["wall-hamstring-stretch", 2, 30, 60], ["worlds-greatest-stretch", 2, 30, 45], ["bodyweight-good-morning", 2, 10, 12], ["standing-forward-fold", 2, 30, 45]] },
];
function mobilityTeil(offen) {
  const kopf = h("button", { type: "button", class: "neben-haupt", "data-k": "mobility-auf", "aria-expanded": S.mobAuf ? "true" : "false", onclick: () => { S.mobAuf = !S.mobAuf; render(); } },
    h("span", { class: "stapel eng dehn" }, h("span", { class: "fett" }, "Mobility"), h("span", { class: "klein leise" }, "Optional, für Schulter und Oberschenkelrückseite")), ic("rechts"));
  if (!S.mobAuf && !offen) return h("section", { class: "neben-zeile", "data-k": "mobility" }, kopf);
  return h("section", { class: "stapel", "data-k": "mobility" }, offen ? h("h2", null, "Mobility") : h("div", { class: "neben-zeile" }, kopf),
    h("p", { class: "klein leise" }, "Ruhig und nur im schmerzfreien Bereich bewegen, ohne Wippen. Bei Schmerzen, Kribbeln oder Taubheit abbrechen. Das ersetzt keine ärztliche oder physiotherapeutische Abklärung."),
    h("div", { class: "raster" }, MOBILITY.map((m) => h("article", { class: "kachel vorlage farbe-" + m.farbe, "data-k": m.id }, h("h3", null, m.name), h("p", { class: "klein leise" }, m.text),
      h("p", { class: "klein leise" }, m.uebungen.map(([u]) => uebung(u).name).join(" · ")),
      h("div", { class: "zeile" }, h("span", { class: "klein leise dehn" }, "etwa " + Math.round(m.uebungen.reduce((a, [, n, , bis]) => a + n * (bis + 20), 0) / 60) + " Minuten"),
        knopf("Starten", () => { S.dialog = null; starteTraining({ id: m.id, name: m.name, mobility: true, uebungen: m.uebungen.map(([u, saetze, ziel, bis]) => ({ u, saetze, ziel, bis, pause: 20 })) }); }, m.id + "-start", "weiss"))))));
}
function vorlageKachel(v) {
  const tr = trainingsNeu().find((x) => x.vorlage === v.id), namen = v.uebungen.map((x) => uebung(x.u).name);
  return h("article", { class: "kachel vorlage farbe-" + farbeVon(v), "data-k": "vorlage-" + v.id, ...haltenVorlage(v) },
    h("div", { class: "zeile" }, h("h3", { class: "dehn" }, v.name), h("button", { type: "button", class: "text-knopf hell", "data-k": "vorlage-bearbeiten-" + v.id, onclick: () => zeige("vorlage", { id: v.id }) }, "Bearbeiten")),
    h("p", { class: "klein leise" }, namen.slice(0, 4).join(" · ") + (namen.length > 4 ? " und " + (namen.length - 4) + " mehr" : "")),
    h("div", { class: "zeile" }, h("span", { class: "klein leise dehn" }, (tr ? "zuletzt " + datumText(tr.start) + " · " : "") + dauerSchaetzung(v)), kurzKnopf(v), knopf("Starten", () => starteTraining(v), "vorlage-start-" + v.id, "klein weiss")), kurzWahl(v)); /* ab 3.71 wenig Zeit */
}
const farbeVon = (v) => vorlagenFarben()[v.id] || v.farbe || (Array.from(String(v.id)).reduce((a, c) => a + c.charCodeAt(0), 0) % 6) + 1; // ab 3.98 eindeutig (vorlagenFarben in 43-extras.js)
// Dauer grob: je Satz etwa 45 Sekunden Arbeit plus die Pause
// Ab 3.17 (Fabian: „durchschnittliche Zeit anzeigen, wie lange man für ein bestimmtes Workout braucht“): Durchschnitt der letzten 10 Trainings mit dieser Vorlage,
// ohne Ausreißer (unter 5 Minuten oder über 4 Stunden, etwa vergessen zu beenden). Ohne frühere Trainings die Schätzung.
function dauerSchnitt(v) {
  const d = trainingsNeu().filter((tr) => tr.vorlage === v.id && tr.ende > tr.start).map((tr) => tr.ende - tr.start).filter((ms) => ms >= 5 * 60000 && ms <= 4 * 3600000).slice(0, 10);
  return d.length ? { ms: d.reduce((a, b) => a + b, 0) / d.length, n: d.length } : null;
}
const dauerSchaetzung = (v) => { const s = dauerSchnitt(v); if (s) return "im Schnitt " + dauerText(s.ms); return dauerGrob(v); };
const dauerGrob = (v) => { const sek = v.uebungen.reduce((a, x) => a + (x.saetze || 3) * (45 + pauseVon(x)), 0); return "etwa " + Math.max(10, Math.round(sek / 300) * 5) + " Minuten"; };
const aktiverPlan = () => (S.db.plan && !S.db.plan.weg && S.db.plan.tage && S.db.plan.tage.length ? S.db.plan : null);
// ab 3.197 (beim Durchspielen gefunden): Ein gelöschter Plantag zählt nicht mehr mit. Vorher verschwand dann die ganze Karte „Als Nächstes“.
const planTage = (P) => P.tage.map((id) => S.db.vorlagen[id]).filter((v) => v && !v.weg);
function planNaechster(P) {
  for (let i = 0; i < P.tage.length; i++) { const v = S.db.vorlagen[P.tage[((P.naechster || 0) + i) % P.tage.length]]; if (v && !v.weg) return v; }
  return null;
}
// Nach einem Plantag ist der dran, der am längsten her ist (noch nie gemachte zuerst, der Reihe nach). Bei normaler Reihenfolge ist das der nächste;
// wer Tage tauscht, bekommt den ausgelassenen nachgeholt. Vorher ging es stur beim Tag danach weiter und der ausgelassene fiel weg.
function planWeiter(P, fertig) {
  const n = P.tage.length, k = P.tage.indexOf(fertig), trs = trainingsNeu(), zuletzt = (id) => { const t = trs.find((x) => x.vorlage === id); return t ? t.start : 0; };
  let beste = null;
  for (let i = 1; i < n; i++) { const j = (k + i) % n, v = S.db.vorlagen[P.tage[j]]; if (!v || v.weg) continue; const t = zuletzt(v.id); if (!beste || t < beste.t) beste = { j, t }; }
  P.naechster = beste ? beste.j : k; P.t = jetzt();
}
// Ein gelöschtes Training war der letzte Plantag (zum Beispiel aus Versehen gestartet): dieser Tag ist wieder dran
function planZurueck(tr) {
  const P = aktiverPlan(); if (!P || !tr || !P.tage.includes(tr.vorlage)) return;
  if (!trainingsNeu().some((x) => x.id !== tr.id && P.tage.includes(x.vorlage) && x.start > tr.start)) { P.naechster = P.tage.indexOf(tr.vorlage); P.t = jetzt(); }
}
const heuteTrainiert = () => trainingsNeu().some((tr) => !tr.mobility && new Date(tr.start).toDateString() === new Date(jetzt()).toDateString());
function planStelle(P, v) {
  const tage = planTage(P), tr = trainingsNeu().find((x) => x.vorlage === v.id);
  return tagWort(tage.indexOf(v)) + " von " + tage.length + (tr ? " · zuletzt " + datumText(tr.start) : ""); // ab 3.218 ohne „noch nicht gemacht“
}
function pausenZeile(v) { // ab 3.197: nach 4 Wochen ohne Training gleich sagen, warum die Vorschläge leichter sind (Rechnung in empfehlung, ab 3.195); ab 3.258 mit Begrüßung
  const l = trainingsNeu().find((tr) => !tr.mobility), tage = l ? (jetzt() - l.start) / TAG : 0;
  if (tage < PAUSE_TAGE) return null;
  const n = Math.floor(tage / 7), kurz = nachPause(v);
  return h("p", { class: "klein", "data-k": "pause-hinweis" }, zwei("Schön, dass du wieder da bist. Pause seit " + n + " Wochen, darum beim ersten Mal etwas leichter" + (kurz ? " und nur 2 Sätze je Übung." : "."),
    "Good to have you back. " + n + " weeks off, so the first time is a bit lighter" + (kurz ? " with only 2 sets per exercise." : ".")));
}
const daumen = (uid) => { const b = bildVon(uid); return b ? h("img", { class: "daumen", src: b[2], alt: "", loading: "lazy" }) : h("span", { class: "daumen ohne", "aria-hidden": "true" }, ic("hantel")); };
const zielText = (x) => [x.ziel ? (x.bis > x.ziel ? x.ziel + " bis " + x.bis : x.ziel) + " " + EINHEIT_NAME[standardBereich(x.u).einheit] : null, "Pause\u00a0" + uhr(pauseVon(x))].filter(Boolean).join(" · "); // ab 3.92: „Pause 2:30“ bricht nicht mehr auseinander
function wochenText() {
  const ab = jetzt() - ((new Date().getDay() + 6) % 7) * 86400000 - (jetzt() % 86400000), n = trainingsNeu().filter((x) => x.start >= ab).length;
  return n ? "Diese Woche " + n + (n === 1 ? " Training" : " Trainings") + ". Weiter so." : "Diese Woche noch kein Training.";
}

/* Laufendes Training */
function viewAktiv() {
  const A = S.aktiv, dran = naechsterSatz(); // ab 3.273 in allen Designs: der Satz, der dran ist, hebt sich ab
  return [
    trainingKopf(A), // ab 3.272
    h("div", { class: "stapel eng training-info" },
      h("p", { class: "leise klein zahl" }, liveSumme(A).replace(/^ · /, "")),
      kopfKnoepfe(A), leichtHinweis(A), A.sanft ? sanftBand("sanft-band") : null, designSchritte(A)), /* ab 3.68: Mit wem, Notiz und Sprache als eine Reihe */ /* ab 3.58 Notiz und Spracheingabe in einer Zeile */ // ab 3.44 Notiz zum Training, ab 3.54 leichte Woche
    A.uebungen.length ? A.uebungen.map((x, xi) => istOffen(x, xi, dran) ? uebungKarte(x, xi, dran) : zuZeile(x, xi)) : leer("Füge deine erste Übung hinzu."),
    knopf([ic("plus"), "Übung hinzufügen"], () => { S.dialog = { art: "wahl", fuer: "training", gew: [] }; render(); }, "uebung-dazu", "zweit breit"),
    knopf("Training verwerfen", () => { S.dialog = { art: "verwerfen" }; render(); }, "verwerfen", "text-knopf rot breit"),
  ];
}
// Ziehen zum Sortieren (ab 2.6, Fabian: „mehr verschieben statt eintippen“): Griff festhalten und ziehen, beim Loslassen landet die Karte an der neuen Stelle.
// Mit der Tastatur verschieben Pfeil hoch und runter um eine Stelle.
function griff(liste, i, verschieben, name) {
  return h("button", { type: "button", class: "griff", "data-k": "griff-" + liste + "-" + i, "aria-label": name + " verschieben", title: "Ziehen zum Verschieben",
    onpointerdown: (e) => ziehenStart(e, liste, i, verschieben), onkeydown: (e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); verschieben(i, i + (e.key === "ArrowUp" ? -1 : 1)); } } }, ic("griff"));
}
function ziehenStart(e, liste, von, verschieben) {
  const knopfEl = e.currentTarget, karte = knopfEl.closest("[data-sort]"), alle = [...document.querySelectorAll('[data-sort="' + liste + '"]')];
  if (!karte || alle.length < 2) return;
  e.preventDefault(); try { knopfEl.setPointerCapture(e.pointerId); } catch (f) {}
  const y0 = e.clientY, mitten = alle.map((k) => { const r = k.getBoundingClientRect(); return r.top + r.height / 2; });
  let ziel = von; karte.classList.add("zieht");
  const bewegen = (ev) => { const dy = ev.clientY - y0; karte.style.transform = "translateY(" + dy + "px)"; ziel = mitten.filter((m, j) => j !== von && m < mitten[von] + dy).length; };
  const ende = () => { knopfEl.removeEventListener("pointermove", bewegen); knopfEl.removeEventListener("pointerup", ende); knopfEl.removeEventListener("pointercancel", ende);
    karte.classList.remove("zieht"); karte.style.transform = ""; if (ziel !== von) verschieben(von, ziel); };
  knopfEl.addEventListener("pointermove", bewegen); knopfEl.addEventListener("pointerup", ende); knopfEl.addEventListener("pointercancel", ende);
}
const umstellen = (a, von, zu) => { if (zu < 0 || zu >= a.length || zu === von) return false; a.splice(zu, 0, a.splice(von, 1)[0]); return true; };
// ab 3.194: Verschieben ohne Langdruck (Tastatur, Vorlesefunktion). d = -1 hoch, 1 runter. Ein Supersatz bleibt zusammen:
// innerhalb tauschen die beiden den Platz, über den Rand hinaus wandert der ganze Block. Gibt die neue Stelle zurück oder null.
function uebungSchieben(a, i, d) {
  const x = a[i], gleich = (p, q) => p && q && p.ss && p.ss === q.ss; if (!x) return null;
  if (gleich(x, a[i + d])) { umstellen(a, i, i + d); return i + d; }
  let von = i, bis = i; while (gleich(a[von - 1], x)) von--; while (gleich(a[bis + 1], x)) bis++;
  let j = d < 0 ? von - 1 : bis + 1; if (!a[j]) return null;
  while (gleich(a[j + d], a[j])) j += d;
  const block = a.splice(von, bis - von + 1); a.splice(d < 0 ? j : j - block.length + 1, 0, ...block); return a.indexOf(x);
}
function schiebeKnopf(xi, d) {
  const a = S.aktiv.uebungen, geht = uebungSchieben([...a], xi, d) != null;
  return h("button", { type: "button", class: "knopf zweit breit", "data-k": d < 0 ? "ue-hoch" : "ue-runter", "aria-disabled": geht ? "false" : "true", onclick: () => {
    const x = a[xi], neu = mitZeigern(() => uebungSchieben(a, xi, d)); if (neu == null) return;
    S.dialog.xi = neu; S.rirFrage = null; sichern(); render(); ansage(uebung(x.u).name + " ist jetzt Nummer " + (neu + 1) + " von " + a.length); } }, d < 0 ? "Nach oben" : "Nach unten");
}
// ab 3.31 (Fabian: „Notizen je Übung, z. B. Sitzposition, die bei jedem Workout mitkommen, freiwillig“): eine dauerhafte Notiz je Übung (S.db.notizen[uebungsId]),
// gehört zur Übung und nicht zum Training, erscheint in jedem Training und in der Übungsansicht, leer lassen ist erlaubt
// ab 3.32 (Fabian: „ein Icon drücken, dann taucht es als Sticky Note auf“): im Training ein Notiz-Symbol neben dem Menü, das eine gelbe Haftnotiz auf- und zuklappt.
// Hat die Übung schon eine Notiz, ist der Zettel von selbst offen (sie soll ja in jedem Training mitkommen) und das Symbol gelb. Kein Beispiel mehr im Platzhalter.
const notizVon = (uid) => notizTexte(uid); // ab 3.186 mit den Notizen zusammengelegter Übungen
// ab 3.161 (kompakte Übungskarte): im Training steht eine vorhandene Notiz als schmaler gelber Streifen da (1 bis 2 Zeilen, fällt weiter auf),
// antippen öffnet den Zettel zum Ändern. S.notizAuf[uid] = Zettel ist offen.
const notizOffen = (uid) => !!(S.notizAuf || {})[uid];
function notizUm(uid, k) {
  const offen = !notizOffen(uid); S.notizAuf = { ...(S.notizAuf || {}), [uid]: offen }; render();
  if (offen) setTimeout(() => { const f = document.querySelector('[data-k="' + k.replace("-knopf", "") + '"]'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } });
}
function notizFeld(uid, k, immer) {
  const feld = h("textarea", { class: "notiz-feld", rows: "3", maxlength: "300", "data-k": k, "aria-label": "Notiz zur Übung", placeholder: "Notiz zur Übung …", value: notizVon(uid),
    oninput: (e) => notizSetzen(uid, e.target.value) });
  return h("div", { class: "notiz-zettel", "data-k": k + "-zettel" },
    immer ? null : h("button", { type: "button", class: "notiz-zu", "data-k": k + "-zu", "aria-label": "Notiz schließen", onclick: () => { S.notizAuf = { ...(S.notizAuf || {}), [uid]: false }; render(); } }, ic("haken")),
    feld);
}
function notizKnopf(uid, k) {
  return h("button", { type: "button", class: "text-knopf klein notiz-knopf", "data-k": k, "aria-label": "Notiz öffnen", onclick: () => notizUm(uid, k) }, ic("notiz"), h("span", null, "Notiz"));
}
function notizStreifen(uid, k) {
  return h("button", { type: "button", class: "notiz-streifen notiz-knopf hat", "data-k": k, "aria-label": "Notiz öffnen: " + notizVon(uid).trim(), onclick: () => notizUm(uid, k) },
    ic("notiz"), h("span", { translate: "no" }, notizVon(uid).trim()));
}
// ab 3.132 (Nachtschicht; Wunsch bei Hevy: Übungen einklappen), seit 3.275 (Umbau Schritt 4, Fable): Offen ist nur die Übung, die dran ist
// (bei Supersätzen mit Partnern). Alle anderen sind eine Zeile. ab 3.284 (Fabian: „wenn man einmal eine Übung ausgeklappt hat, bleibt die ausgeklappt“):
// eine von Hand geöffnete Übung (x.offen) löst die andere ab, es ist nie mehr als eine (ein Supersatz) auf. Eingetragene Werte stehen in S.aktiv und bleiben.
function istOffen(x, xi, dran) {
  const a = S.aktiv.uebungen, dabei = (y) => y === x || (!!x.ss && !!y && y.ss === x.ss), hand = a.find((y) => y.offen === true);
  if (hand) return dabei(hand);
  if (dran) return dabei(a[dran.xi]) || !x.saetze.length;
  if (x.offen === false) return false;
  return !x.saetze.length || (!!S.aktiv.letzter && S.aktiv.letzter[0] === xi); // alles abgehakt: die letzte bleibt offen
}
// Beim Wechsel klappen auch Tipp und Notizfeld wieder zu; die angetippte Zeile bleibt an ihrer Stelle, auch wenn darüber etwas zuklappt.
function uebungOeffnen(x, auf) {
  const xi = S.aktiv.uebungen.indexOf(x), oben = () => { const el = document.querySelector('[data-k="ue-' + xi + '"]'); return el ? el.getBoundingClientRect().top : null; }, vor = oben();
  for (const y of S.aktiv.uebungen) delete y.offen;
  x.offen = auf; S.empAuf = {}; S.notizAuf = {}; ls.set("kb-aktiv", S.aktiv); render();
  const nach = oben(); if (vor != null && nach != null && Math.abs(nach - vor) > 1) window.scrollBy(0, nach - vor);
}
// fertige Übung in der Zeile: letztes Mal → heute, je nachdem, was sich geändert hat
function fertigVergleich(x) {
  const heute = besterSatz(x); if (!heute) return "";
  const vor = letzteMit(x.u, S.aktiv.id, ortAktuell(x.u), x), alt = vor && bereichPasst(vor.x, x) ? besterSatz(vor.x) : null;
  if (!alt) return satzKurz(x.u, heute);
  const e = standardBereich(x.u).einheit, zahlText = (kg) => kgText(gewZahl(x.u, kg));
  if (e !== "min" && (alt.kg || 0) !== (heute.kg || 0)) return (istHilfe(x.u) ? "Hilfe " : uebung(x.u).geraet === "kg" ? "+" : "") + zahlText(alt.kg || 0) + " → " + zahlText(heute.kg || 0) + " " + gewEinheit(x.u);
  return alt.wdh === heute.wdh ? satzKurz(x.u, heute) : alt.wdh + " → " + heute.wdh + " " + { wdh: "Wdh", s: "s", min: "min" }[e];
}
function zuZeile(x, xi) {
  const u = uebung(x.u), arbeit = x.saetze.filter((s) => s.art !== "w"), ok = arbeit.filter((s) => s.ok).length, fertig = x.saetze.length > 0 && x.saetze.every((s) => s.ok);
  const std = standardBereich(x.u), ziel = x.ziel || std.ziel, bis = x.bis || (x.ziel ? 0 : std.bis);
  const plan = !arbeit.length ? "" : ok ? zwei(ok + " von " + arbeit.length, ok + " of " + arbeit.length)
    : arbeit.length + " × " + (ziel ? ziel + (bis > ziel ? "–" + bis : "") : "") + (std.einheit === "wdh" ? "" : std.einheit === "s" ? " s" : " min");
  const d = naechsterSatz(), istDran = !!d && (d.xi === xi || (!!x.ss && S.aktiv.uebungen[d.xi].ss === x.ss)); // ab 3.284: zugeklappt trotzdem erkennbar, wo es weitergeht
  return h("article", { class: "karte uebung zu-zeile" + (fertig ? " fertig-zeile" : "") + (istDran ? " ist-dran" : "") + (x.ss ? " im-supersatz" : ""), "data-k": "ue-" + xi, "data-sort": "training" },
    h("button", { type: "button", class: "zeile fertig-auf", "data-k": "auf-" + xi, "aria-expanded": "false", onpointerdown: (e) => sortierWarten(e, xi), onclick: () => uebungOeffnen(x, true) },
      daumen(x.u), h("span", { class: "dehn zu-name fett" }, u.name), h("span", { class: "zu-wert klein leise zahl" }, fertig ? fertigVergleich(x) : plan),
      fertig ? h("span", { class: "fertig-haken", role: "img", "aria-label": "Fertig" }, ic("haken")) : null));
}
// ab 3.155: an der Übung sichtbar, was eingetragen wird (Regel und Rechnung: 10-kern.js)
const zaehlHinweis = (uid, k) => { const r = zaehlRegel(uid); return r.length ? h("p", { class: "klein zaehl-regel", "data-k": k }, r.map((t, i) => [i ? " · " : null, h("span", null, t)])) : null; };
function uebungKarte(x, xi, dran) {
  const u = uebung(x.u), pk = planKg(x, S.aktiv.id), emp0 = empfehlung(x, S.aktiv.id), emp = emp0 && S.aktiv.leicht ? { text: "Leichte Woche: etwas weniger Gewicht und mit viel Luft aufhören. Danach geht es normal weiter." } : emp0; /* ab 3.195: Tipp und Feld nannten verschiedene Gewichte */ /* ab 3.128 (Fabian: „Was meinst du mit laut Plan. Mach das weg“): kein Hinweis „Laut Plan heute …“ mehr */
  const tipp = !!(emp && S.empAuf && S.empAuf[x.u]), tippUm = (auf) => { S.empAuf = { ...(S.empAuf || {}), [x.u]: auf }; render(); };
  const istDran = !!dran && (dran.xi === xi || (!!x.ss && S.aktiv.uebungen[dran.xi].ss === x.ss)); // die Übung, die dran ist, bleibt offen
  return h("article", { class: "karte uebung offen" + (x.ss ? " im-supersatz" : "") + (dran && dran.xi === xi ? " dran" : ""), "data-k": "ue-" + xi, "data-sort": "training" },
    x.ss ? h("button", { type: "button", class: "mini ss-marke", "data-k": "ss-" + xi, title: "Zur anderen Übung springen", onclick: () => { // ab 3.6: antippen springt zum Partner
      const a = S.aktiv.uebungen, j = a.findIndex((y, k) => k > xi && y.ss === x.ss), p = j >= 0 ? j : a.findIndex((y, k) => k !== xi && y.ss === x.ss), el = document.querySelector('[data-k="ue-' + p + '"]');
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.remove("zeigen"); void el.offsetWidth; el.classList.add("zeigen"); } } },
      ic("rechts"), "Supersatz mit " + S.aktiv.uebungen.filter((y) => y !== x && y.ss === x.ss).map((y) => uebung(y.u).name).join(", ")) : null,
    h("div", { class: "zeile ue-kopf" + (istDran ? "" : " schliessbar"), onpointerdown: (e) => sortierWarten(e, xi), onclick: istDran ? null : (e) => { if (!e.target.closest("button, select, input, a")) uebungOeffnen(x, false); } }, soGehtsBild(x.u, xi), /* ab 3.111: Langdruck statt Griff */ h("div", { class: "dehn stapel eng" }, h("h3", null, h("button", { type: "button", class: "link", onclick: () => zeige("uebung", { id: x.u }) }, u.name)), h("span", { class: "klein ziel-text", "data-k": "ziel-" + xi }, zielText(x).replace("Wiederholungen", "Wdh").replace(" bis ", "–"))),
      h("button", { type: "button", class: "text-knopf klein", "data-k": "ue-menue-" + xi, "aria-label": "Mehr zu " + u.name, onclick: () => { S.dialog = { art: "uemenue", xi }; render(); } }, ic("punkte"))),
    // ab 3.161 (Fabians Dauerauftrag: weniger Scrollen): Variante, Tipp und Notiz in einer Zeile statt untereinander.
    // ab 3.284 (Fabian: „dass man den irgendwie auch durch das Menü andrückt“, „die Notiz bleibt irgendwie da“): der Tipp hat hier seinen Knopf,
    // die Notiz genau eine Stelle: ohne Notiz ein Knopf, mit Notiz der Streifen, beim Schreiben nur das Feld.
    h("div", { class: "ue-werkzeug", "data-k": "werkzeug-" + xi },
      variantenAuswahl(u, (id) => { tauschWahl(xi, id); render(); }, "varianten-" + xi) /* ab 3.232: wie der Tausch, fertige Sätze nicht still umbenennen */,
      emp ? h("button", { type: "button", class: "text-knopf klein emp-zu", "data-k": "empfehlung-auf-" + xi, "aria-expanded": tipp ? "true" : "false", onclick: () => tippUm(!tipp) }, ic("pfeil"), h("span", null, "Tipp")) : null,
      notizOffen(x.u) || notizVon(x.u).trim() ? null : notizKnopf(x.u, "notiz-" + xi + "-knopf")),
    tipp ? h("p", { class: "empfehlung klein", "data-k": "empfehlung-" + xi }, emp.text, emp.quelle ? h("span", { class: "emp-quelle" }, " Studienlage: " + emp.quelle + (emp.quelle2 ? ", " + emp.quelle2 : "") + ".") : null) : null,
    notizOffen(x.u) ? notizFeld(x.u, "notiz-" + xi) : notizVon(x.u).trim() ? notizStreifen(x.u, "notiz-" + xi + "-streifen") : null,
    zaehlHinweis(x.u, "zaehl-" + xi), // ab 3.275 an jeder offenen Übung, es ist ja nur eine (vorher nur an der ersten mit dieser Regel)
    erstesMalZeile(x, xi), // ab 3.150
    aufwaermZeile(x, xi), // ab 3.165
    h("div", { class: "saetze", role: "group", "aria-label": "Sätze " + u.name },
      h("div", { class: "satz kopfzeile" }, ["Satz", "Zuletzt", standardBereich(x.u).einheit === "min" ? "" : lbKnopf(x.u, u.geraet === "kg" ? "+" : istHilfe(x.u) ? "Hilfe " : ""), { wdh: "Wdh", s: "Sek", min: "Min" }[standardBereich(x.u).einheit], ""].map((t) => h("span", null, t))),
      x.saetze.map((s, si) => { const z = satzZeile(x, xi, s, si); if (dran && dran.xi === xi && dran.si === si) z.classList.add("dran"); return z; })),
    h("div", { class: "zeile" }, knopf([ic("plus"), "Satz"], () => satzDazu(xi), "satz-dazu-" + xi, "satz-dazu")));
}
// ab 3.257: Bild und Anleitung als Fenster, ohne das Training zu verlassen. Seit 3.265 nur über das Bild (Fabian: ein Knopf „So geht's“ daneben war doppelt);
// ohne Bild steht dort die Hantel und öffnet die Anleitung.
function soGehtsBild(uid, xi) {
  if (!(KATALOG[uid] || UEBUNGEN[uid] || bildVon(uid))) return daumen(uid);
  return h("button", { type: "button", class: "daumen-knopf", "data-k": "so-gehts-" + xi, "aria-label": "So geht's: " + uebung(uid).name, onclick: () => { S.dialog = { art: "sogehts", uid }; render(); } }, daumen(uid));
}
// ab 3.111: Spaltenkopf „kg“ ist zugleich der Umschalter kg/lb dieser Übung (dezent, nur wer es braucht tippt darauf)
function lbKnopf(u, plus) {
  return h("button", { type: "button", class: "einheit-wahl", "data-k": "lb-" + u, title: "Einheit dieser Übung: tippen für " + (istLb(u) ? "kg" : "Pfund (lb)"), onclick: () => { const l = { ...(S.db.einst.lb || {}) }; if (l[u]) delete l[u]; else l[u] = true; S.db.einst.lb = l; S.db.einst.t = jetzt(); sichern(); render(); } }, plus + (istLb(u) ? "lb" : "kg"));
}
function satzZeile(x, xi, s, si) {
  const lb = istLb(x.u), kgAnz = (k) => lb ? kgText(kgZuLb(k)) : kgText(k);
  const v = vorschlag(x, si), ohneKg = standardBereich(x.u).einheit === "min"; // Ausdauer: kein kg-Feld (ab 3.19)
  // ab 3.20: Vorschlag gegenüber dem letzten Mal farbig (grün = mehr, orange = weniger Gewicht), damit man ihn auf einen Blick sieht
  const richtung = (art) => { if (!v.alt || s.ok) return ""; const a = zahl(v.alt[art]), n = zahl(v[art]); if (!(a >= 0) || !(n >= 0) || a === n) return ""; return art === "wdh" && zahl(v.kg) !== zahl(v.alt.kg) ? "" : (n > a) !== (art === "kg" && istHilfe(x.u)) ? " steigt" : " sinkt"; };
  const pfeil = (art, el) => (richtung(art) === " steigt" ? h("span", { class: "mit-pfeil" }, el, h("i", { class: "hoch-pfeil", "aria-hidden": "true" }, "↑")) : el); // ab 3.273: ↑ statt grüner Zahl
  const feld = (art, wert, platz, label) => pfeil(art, h("input", { class: "zahl-eingabe" + richtung(art) + (S.blinkJetzt && S.blinkJetzt.includes(art + "-" + xi + "-" + si) ? " blink" : ""), inputmode: art === "kg" ? "decimal" : "numeric", "data-k": art + "-" + xi + "-" + si, "aria-label": label + (art === "kg" && lb ? " in Pfund" : ""),
    value: wert == null ? "" : art === "kg" && lb && zahl(wert) >= 0 ? kgEingabe(kgZuLb(zahl(wert))) : String(wert).replace(".", englisch() ? "." : ","), placeholder: platz == null ? "" : art === "kg" ? kgAnz(platz) : kgText(platz), disabled: s.ok,
    oninput: (e) => { const w = e.target.value; s[art] = art === "kg" && lb && zahl(w) >= 0 ? String(lbZuKg(zahl(w))) : w; ls.set("kb-aktiv", S.aktiv); }, onfocus: (e) => { const el = e.target; setTimeout(() => { try { el.setSelectionRange(0, el.value.length); } catch (x) { /* ältere Browser */ } }, 0); } }));
  const pause = s.pause && !s.ok && s.pause !== pauseVon(x); // ab 3.158: nur, wenn sie von der Übung abweicht
  const frisch = s.ok && S.frischJetzt === xi + "-" + si; // gerade abgehakt: einmal kurz aufleuchten (ab 3.6)
  // ab 3.26 (Fabian: „beliebigen Satz durch Wischen löschen, auch einen in der Mitte“)
  return h("div", { class: "satz" + (s.ok ? " ok" : "") + (istRekord(x.u, s) ? " rekord" : "") + (frisch ? " frisch" : "") + (v.runter && !s.ok ? " runter" : "") + (v.hoch && !s.ok ? " hoch" : ""), "data-k": "satz-" + xi + "-" + si, "data-wisch": "", onwisch: () => satzWeg(xi, si), ...haltenSatz(x, xi, s, si) },
    h("button", { type: "button", class: "satz-nr art-" + (s.art || "n") + (ART_KURZ[s.art] ? " wort" : ""), "data-k": "art-" + xi + "-" + si, title: ART_NAME[s.art || "n"] + " (tippen zum Ändern)", "aria-label": "Satz " + (si + 1) + ", " + ART_NAME[s.art || "n"] + ", Art und Pause ändern", onclick: () => { S.dialog = { art: "satzart", xi, si }; render(); } }, satzZeichen(x, si), s.ok && s.rir != null ? h("small", { class: "satz-rir", "data-k": "rir-marke-" + xi + "-" + si }, "R" + (s.rir >= 4 ? "4+" : s.rir)) : null, pause ? h("span", { class: "pause-zeichen", "data-k": "pausemarke-" + xi + "-" + si, role: "img", "aria-label": "Pause " + uhr(s.pause) }, ic("uhr")) : null),
    h("button", { type: "button", class: "vorher", "data-k": "vorher-" + xi + "-" + si, disabled: !v.alt || s.ok, onclick: () => { s.kg = v.alt.kg; s.wdh = v.alt.wdh; aktivSichern(); render(); } }, v.alt ? (ohneKg ? kgText(v.alt.wdh) + " min" : kgAnz(v.alt.kg) + " × " + v.alt.wdh) : "–"),
    ohneKg ? h("span", { class: "kein-kg", "aria-hidden": "true" }) : feld("kg", s.kg, v.kg != null ? v.kg : uebung(x.u).geraet === "kg" ? 0 : null, (uebung(x.u).geraet === "kg" ? "Zusatzgewicht Satz " : istHilfe(x.u) ? "Hilfe in kg Satz " : "Gewicht Satz ") + (si + 1)), feld("wdh", s.wdh, v.wdh, (ohneKg ? "Minuten Satz " : "Wiederholungen Satz ") + (si + 1)),
    h("button", { type: "button", class: "haken", "data-k": "ok-" + xi + "-" + si, "aria-pressed": s.ok ? "true" : "false", "aria-label": "Satz " + (si + 1) + (s.ok ? " wieder öffnen" : " abhaken"), onclick: () => satzAbhaken(xi, si) }, ic("haken")),
    istRekord(x.u, s) ? h("span", { class: "rekord-marke", "data-k": "rekord-" + xi + "-" + si }, ic("pokal"), " Rekord: " + s.rekord.join(", ")) : null,
    v.runter && !s.ok ? h("span", { class: "runter-marke", "data-k": "runter-" + xi + "-" + si }, "Satz davor am Limit: heute etwas leichter") : null,
    v.hoch && !s.ok ? h("span", { class: "hoch-marke", "data-k": "hoch-" + xi + "-" + si }, "Satz davor mit viel Luft: jetzt etwas schwerer") : null, /* ab 3.91 */
    !s.ok && standardBereich(x.u).einheit !== "wdh" ? stoppuhrKnopf(xi, si) : null,
    S.db.einst.plusMinus && !s.ok && !ohneKg && standardBereich(x.u).einheit === "wdh" ? gewichtSchritte(x, xi, s, si, v) : null, /* ab 3.119 */
    null);
}

/* ab 3.91; ab 3.274 zweite Zeile der Pausenleiste: fünf Tasten, danach steht dort, was sich ändert */
function reserveFrage(xi, si) {
  return h("div", { class: "reserve", "data-k": "reserve-" + xi + "-" + si }, h("span", { class: "reserve-frage" }, "Wie viele Wiederholungen gingen noch?", trainingsNeu().length < 3 ? h("span", { class: "mini leise" }, "Steuert das Gewicht für den nächsten Satz und das nächste Training.") : null),
    h("div", { class: "reserve-knoepfe" }, [0, 1, 2, 3, 4].map((r) => h("button", { type: "button", "data-k": "rir-" + xi + "-" + si + "-" + r, "aria-label": r === 0 ? "0, Versagen" : r === 4 ? "4 oder mehr" : r === 1 ? "1 Wiederholung übrig" : r + " Wiederholungen übrig", onclick: () => reserveSetzen(xi, si, r) }, r === 4 ? "4+" : String(r)))));
}
// Zeile in der Pausenleiste: offene Frage, sonst die Folge der Antwort
function reserveZeile() {
  const f = S.rirFrage, x = f && S.aktiv && S.aktiv.uebungen[f.xi], s = x && x.saetze[f.si];
  if (s && s.ok) return reserveFrage(f.xi, f.si);
  return S.rirFolge && S.aktiv ? h("p", { class: "reserve-folge", "data-k": "reserve-folge", role: "status" }, S.rirFolge) : null;
}
function stoppuhrKnopf(xi, si) {
  const l = S.aktiv.stoppuhr, laeuft = l && l.xi === xi && l.si === si, andere = l && !laeuft;
  if (andere) return null;
  const b = h("button", { type: "button", class: "stoppuhr" + (laeuft ? " laeuft" : ""), "data-k": "stoppuhr-" + xi + "-" + si, onclick: () => stoppuhr(xi, si) },
    laeuft ? [h("span", { class: "stopp-punkt", "aria-hidden": "true" }), h("strong", { class: "zahl", "data-k": "stoppuhr-zeit" }, uhr((jetzt() - l.start) / 1000)), h("span", null, "Stopp, Satz fertig")]
      : [ic("uhr"), h("span", null, "Stoppuhr starten")]);
  return laeuft && l.klein ? [b, h("button", { type: "button", class: "text-knopf stopp-gross", "data-k": "stopp-gross", onclick: () => vollKlein(false) }, "Uhr groß zeigen")] : b;
}
/* Mit wem trainiert (ab 3.11, Fabians Wunsch „eintragen, dass man mit einem Kollegen trainiert hat“, 3.11.1: vor allem Freunde aus der App auswählen).
   tr.mit = Liste von { n: Name, uid: Kennung des Freundes (fehlt bei Personen ohne Kraftbuch) }, ältere Einträge waren nur Namen. */
const mitListe = (tr) => (tr.mit || []).map((m) => (typeof m === "string" ? { n: m } : m));
const vorname = (n) => String(n || "").trim().split(/\s+/)[0].slice(0, 30);
const mitText = (mit) => { const n = mit.map((m) => m.n); return n.length > 2 ? n.slice(0, -1).join(", ") + " und " + n[n.length - 1] : n.join(" und "); };
function mitOeffnen(id) { S.dialog = { art: "mit", id, zurueck: S.dialog || undefined }; if (S.nutzer && (!S.freunde || jetzt() - S.freunde.t > 60000)) freundeLaden().then(() => { if (S.dialog && S.dialog.art === "mit") render(); }); render(); }
function mitKnopf(tr, id) {
  const mit = mitListe(tr);
  return h("button", { type: "button", class: "text-knopf mit-knopf", "data-k": "mit", onclick: () => mitOeffnen(id) },
    ic("leute"), " ", mit.length ? ["Mit ", mitText(mit)] : "Mit wem trainiert");
}
// Frühere Partner ohne Kraftbuch-Konto als Vorschlag (häufigste zuerst)
function mitVorschlaege() {
  const zahlen = {};
  for (const tr of trainingsNeu()) for (const m of mitListe(tr)) if (!m.uid) zahlen[m.n] = (zahlen[m.n] || 0) + 1;
  return Object.keys(zahlen).sort((a, b) => zahlen[b] - zahlen[a]);
}
// Wie oft und wann zuletzt mit diesem Freund trainiert (für die Freunde-Karte)
function zusammenMit(uid) { const t = trainingsNeu().filter((tr) => mitListe(tr).some((m) => m.uid === uid)); return t.length ? { zahl: t.length, zuletzt: t[0].start } : null; }
function mitSpeichern(tr, liste) {
  if (liste.length) tr.mit = liste; else delete tr.mit;
  if (tr === S.aktiv) sichern(); else { tr.t = jetzt(); sichern("t-" + monatVon(tr.start)); }
  render();
}
function mitFreund(tr, f) { const l = mitListe(tr); mitSpeichern(tr, l.some((m) => m.uid === f.uid) ? l.filter((m) => m.uid !== f.uid) : [...l, { n: vorname(f.name) || "Freund", uid: f.uid }]); }
function mitDazu(tr, name) {
  name = String(name || "").trim().replace(/\s+/g, " ").slice(0, 30); if (!name) return;
  const l = mitListe(tr); if (!l.some((m) => m.n.toLowerCase() === name.toLowerCase())) l.push({ n: name }); mitSpeichern(tr, l);
}
function mitWeg(tr, m) { mitSpeichern(tr, mitListe(tr).filter((x) => x !== m && !(x.n === m.n && x.uid === m.uid))); }

/* Verlauf */
function viewVerlauf() {
  // ab 3.106 lädt die Liste beim Scrollen nach (mitMehr); die Suche ist seit 3.138 wieder weg (Fabian)
  const alle = trainingsNeu(), liste = h("div", { class: "stapel verlauf-liste", "data-k": "verlauf-liste" });
  const karte = (tr) => { const rek = tr.uebungen.reduce((a, x) => a + x.saetze.filter((s) => istRekord(x.u, s)).length, 0);
    return h("button", { type: "button", class: "karte verlauf-karte", "data-k": "tr-" + tr.id, onclick: () => zeige("tr", { id: tr.id }), ...haltenTraining(tr) },
        h("div", { class: "zeile verlauf-kopf" }, h("h3", { class: "dehn" }, tr.name), h("span", { class: "verlauf-meta" }, h("span", { class: "klein leise" }, datumText(tr.start, true)), sterneText(tr))), /* ab 3.138 (Fabian: „gerade Zeile oder untereinander“): Name oben, darunter links Datum und Sterne */ /* ab 3.122 (Fabian: Name „Ganzkörper B“ überlappte die Sterne): Sterne und Datum als eine Gruppe, die bei Platzmangel unter den Namen rutscht */
        h("div", { class: "werte klein leise" }, h("span", null, ic("uhr"), " ", dauerText(tr.ende - tr.start)), volumen(tr) ? h("span", null, ic("hantel"), " ", kgText(volumen(tr)) + " kg") : null, /* ab 3.196: nicht „0 kg“ */ mitListe(tr).length ? h("span", { "data-k": "mit-" + tr.id }, ic("leute"), " mit " + mitText(mitListe(tr))) : null, rek ? h("span", { class: "gold" }, ic("pokal"), " " + rek) : null),
        h("ul", { class: "uebungsliste" }, tr.uebungen.map((x) => { const b = besterSatz(x); return h("li", null, h("span", { class: "zahl leise" }, (x.saetze.filter(zaehlt).length || x.saetze.length) + " ×"), " ", /* ab 3.196: Arbeitssätze, ohne Aufwärmen */ h("span", null, uebung(x.u).name, b ? h("span", { class: "leise nowrap" }, " · " + satzKurz(x.u, b)) /* ab 3.84 */ : null)); }))); };
  const mitKopf = []; let monat = "";
  for (const tr of alle) { const m = new Date(tr.start).toLocaleDateString(gebiet(), { month: "long", year: "numeric" }); mitKopf.push(m !== monat ? { m, tr } : { tr }); monat = m; }
  liste.replaceChildren(h("p", { class: "leise", "data-k": "verlauf-zahl" }, alle.length + (alle.length === 1 ? " Training" : " Trainings") + " insgesamt"),
    ...(alle.length ? mitMehr(mitKopf, (x) => x.m ? h("div", { class: "stapel" }, h("h2", { class: "monat" }, x.m), karte(x.tr)) : karte(x.tr), 30) : [leer("Hier stehen deine Trainings, sobald du eins beendet hast.")]));
  return [kalender(), liste, knopf([ic("plus"), "Training nachtragen"], () => { S.dialog = { art: "wahl", fuer: "tr-neu", gew: [] }; render(); }, "tr-nachtragen", "zweit breit")];
}
// Eigenes Training bewerten (ab 3.21, Fabian: „Training bewerten können mit Sternen, also sein eigenes, nachdem man fertig ist“): 1 bis 5 Sterne in tr.sterne.
// Nochmal auf denselben Stern tippen nimmt die Bewertung zurück.
function sterneWahl(tr) {
  const n = tr.sterne || 0, setzen = (k) => { tr.sterne = n === k ? 0 : k; if (!tr.sterne) delete tr.sterne; tr.t = jetzt(); sichern("t-" + monatVon(tr.start)); render(); };
  return h("div", { class: "sterne", role: "group", "aria-label": "Training bewerten", "data-k": "sterne-" + tr.id }, [1, 2, 3, 4, 5].map((k) =>
    h("button", { type: "button", class: "stern" + (k <= n ? " an" : ""), "data-k": "stern-" + k, "aria-label": k + (k === 1 ? " Stern" : " Sterne"), "aria-pressed": k <= n ? "true" : "false", onclick: () => setzen(k) }, ic("stern"))));
}
const sterneText = (tr) => (tr.sterne ? h("span", { class: "sterne-klein", "aria-label": tr.sterne + " von 5 Sternen", "data-k": "sterne-text-" + tr.id }, "★".repeat(tr.sterne) + "☆".repeat(5 - tr.sterne)) : null);
// ab 3.232: im Verlauf steht leise dabei, was zusammen als Supersatz lief
function ssZeile(tr, x) {
  const mit = x.ss ? tr.uebungen.filter((y) => y !== x && y.ss === x.ss).map((y) => uebung(y.u).name) : [];
  return mit.length ? h("p", { class: "klein leise", "data-k": "tr-ss" }, "Supersatz mit " + mit.join(", ")) : null;
}
const besterSatz = (x) => x.saetze.filter(zaehlt).sort((a, b) => leistung(x.u, b.kg, b.wdh) - leistung(x.u, a.kg, a.wdh) || b.wdh - a.wdh)[0] || null;
function viewTraining() {
  const tr = S.db.trainings[S.para.id]; if (!tr || tr.weg) return viewVerlauf();
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("verlauf") }, ic("links"), "Verlauf"),
      h("h1", null, tr.name), h("p", { class: "leise" }, datumText(tr.start, true) + " · " + dauerText(tr.ende - tr.start) + (volumen(tr) ? " · " + kgText(volumen(tr)) + " kg bewegt" : "")), sterneWahl(tr)),
    h("div", { class: "stapel eng tr-zusatz" }, mitKnopf(tr, tr.id), trainingsNotizFertig(tr)), // ab 3.44
    S.trEdit === tr.id ? trainingBearbeiten(tr) : tr.uebungen.map((x) => h("article", { class: "karte" }, h("h3", null, uebung(x.u).name), ssZeile(tr, x), // ab 3.232
      h("ol", { class: "satzliste" }, x.saetze.map((s) => h("li", { class: s.art === "w" ? "leise" : "" }, h("span", { class: "zahl" }, satzKurz(x.u, s).replace(/^([+]?[\d,]+) × /, "$1 kg × ")) /* ab 3.85 */, s.art !== "n" ? " · " + ART_NAME[s.art] : null, istRekord(x.u, s) ? h("span", { class: "gold" }, " · Rekord") : null))))),
    h("div", { class: "stapel" }, knopf("Nochmal so trainieren", () => starteTraining({ id: null, name: tr.name, uebungen: uebungenAus(tr) }), "nochmal", "haupt breit"),
      h("div", { class: "knopf-reihe", "data-k": "tr-weiter" }, // ab 3.187: Teilen nebeneinander statt drei breiter Knöpfe
        knopf([ic("leute"), "Posten"], () => { S.dialog = { art: "posten", id: tr.id }; render(); }, "tr-posten", "zweit"),
        knopf([ic("teilen"), "Als Bild"], () => trainingTeilen(tr), "tr-teilen", "zweit"), // ab 3.36
        knopf([ic("notiz"), "Als Text"], () => textKopieren(trainingText([tr]), "Training als Text kopiert."), "tr-text", "zweit")), // ab 3.73
      h("div", { class: "knopf-reihe" },
        S.trEdit === tr.id ? knopf("Bearbeiten beenden", () => { S.trEdit = null; render(); }, "edit-fertig", "haupt") : knopf("Bearbeiten", () => { S.trEdit = tr.id; render(); const e = document.querySelector('[data-k="edit-kopf"]'); if (e) e.scrollIntoView({ block: "start" }); }, "tr-edit", "zweit"), // ab 3.115; ab 3.281.1 an den Anfang (man landete mitten in der Liste)
        knopf("Als Vorlage", () => alsVorlage(tr), "als-vorlage", "zweit")),
      knopf("Training löschen", () => { S.dialog = { art: "loeschen", id: tr.id }; render(); }, "tr-loeschen", "text-knopf rot breit"))];
}

/* Übungen: Liste, Suche, eigene Übungen */
// Lange Listen (über 700 Übungen, ab 3.6 alle, Fabians Wunsch): erst 80, beim Scrollen kommen je 80 dazu, bis alle da sind
// ab 3.226: eigene Texte je Liste nur einmal einsammeln, vorher je Zeile aus dem ganzen Verlauf
const uebersetzt = (liste) => { if (S.db && S.db.einst.sprache === "en") { EIGENE_FRISCH = false; for (const el of liste) if (el) teilUebersetzen(el); } return liste; };
function mitMehr(t, fn, stueck = 80) {
  const anfang = Math.max(stueck, S.mehrMindest || 0); S.mehrMindest = 0; // nach dem Zurück so viele wie vorher, damit die Scrollstelle passt
  const erste = uebersetzt(t.slice(0, anfang).map(fn));
  if (t.length <= anfang) return erste;
  let n = anfang;
  const marke = h("div", { class: "ue-mehr", "data-k": "ue-mehr", "aria-hidden": "true" });
  const weiter = () => { if (!marke.isConnected) return beob && beob.disconnect(); marke.before(...uebersetzt(t.slice(n, n + stueck).map(fn))); n += stueck;
    if (n >= t.length) { if (beob) beob.disconnect(); marke.remove(); } else if (beob) { beob.unobserve(marke); beob.observe(marke); } };
  const beob = window.IntersectionObserver ? new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) weiter(); }, { rootMargin: "800px 0px" }) : null;
  if (!beob) { while (n < t.length) { erste.push(...uebersetzt(t.slice(n, n + stueck).map(fn))); n += stueck; } return erste; }
  beob.observe(marke);
  return [...erste, marke];
}
// Anleitung und Tipps von RepDB (ab 3.0), je Übung eine kleine Datei
function anleitungTeil(id) {
  S.anleitung = S.anleitung || {};
  if (!(id in S.anleitung) && (KATALOG[id] || UEBUNGEN[id])) { S.anleitung[id] = null; fetch("anleitung/" + encodeURIComponent(id) + ".json").then((r) => (r.ok ? r.json() : [[], []])).then((a) => { S.anleitung[id] = a; if (((S.ansicht === "uebung" || S.ansicht === "uebungen") && S.para.id === id) || (S.dialog && S.dialog.art === "sogehts" && S.dialog.uid === id)) render(); }).catch(() => { delete S.anleitung[id]; /* ab 3.228: ohne Netz später noch einmal versuchen */ }); }
  const roh = S.anleitung[id], a = roh && S.db.einst.sprache === "en" && roh[2] && roh[2].length ? [roh[2], roh[3] || []] : roh;
  return a && (a[0].length || a[1].length) ? h("section", { class: "karte stapel", "data-k": "anleitung" }, h("h2", null, "So geht's"), a[0].length ? h("ol", { class: "anleitung" }, a[0].map((t) => h("li", null, t))) : null,
    a[1].length ? h("p", { class: "fett klein" }, "Tipps") : null, a[1].length ? h("ul", { class: "anleitung klein" }, a[1].map((t) => h("li", null, t))) : null) : null;
}
// ab 3.168 (Fabians Dauerauftrag, „Übungsseite ruhiger“): Seltenes ist eine Zeile und klappt mit einem Tipp auf. Der Auf-Zustand steht in S.para,
// gilt also nur, solange die Seite offen ist.
function klappTeil(key, titel, unter, inhalt, klasse, bild) {
  const auf = !!(S.para.auf && S.para.auf[key]);
  return [h("button", { type: "button", class: "karte zeile klapp" + (klasse ? " " + klasse : ""), "data-k": key + "-auf", "aria-expanded": auf ? "true" : "false",
    onclick: () => { S.para.auf = { ...(S.para.auf || {}), [key]: !auf }; render(); } }, bild || null,
    h("span", { class: "stapel eng dehn" }, h("span", { class: "fett" }, titel), unter ? h("span", { class: "klein leise" }, unter) : null), ic("rechts")),
    auf ? inhalt() : null];
}
// Variante wählen (ab 3.8), als Auswahl (ab 3.17 im Training, ab 3.185 auch auf der Übungsseite; Fabian)
// eine Auswahl statt vieler Knöpfe (Fabian: „keine lange Liste während dem Workout, welche Variante man macht“)
// ab 3.283 (Fabian: „Man wird ein wenig überrannt“): bei vielen Varianten stehen in der Auswahl nur die selbst benutzten und die
// gängigsten. Alle anderen liegen im Blatt „Alle Varianten“, nach Gerät geordnet, mit Suche.
const VARIANTEN_KURZ_AB = 8; // bis 7 Varianten passt alles in die Auswahl
const GAENGIG = { "bench-press": ["Kurzhantel", "Multipresse"], "shoulder-press": ["Kurzhantel", "Maschine", "Multipresse"], "pull-up": ["Untergriff", "Neutralgriff", "Maschine (unterstützt)"],
  "push-up": ["Auf den Knien", "Eng", "Füße erhöht"], "hip-thrust": ["Kurzhantel", "Maschine", "Glute Bridge"], "romanian-deadlift": ["Kurzhantel", "Multipresse", "Good Morning"],
  squat: ["Körpergewicht", "Multipresse", "Goblet"], "calf-raise": ["Sitzend", "Körpergewicht", "Kurzhantel"], curl: ["Kurzhantel", "Kabel", "SZ-Stange", "Maschine"],
  lunge: ["Körpergewicht", "Gehend", "Rückwärts", "Langhantel"], "overhead-tricep-extension": ["Kabel", "SZ-Stange"], "bent-over-row": ["Kurzhantel", "Kabel", "SZ-Stange"],
  shrug: ["Kurzhantel", "Multipresse", "Maschine"], crunches: ["Sit-Ups", "Reverse Crunches"], deadlift: ["Sumo", "Trap-Bar"] };
const varianteRoh = (id) => UEBUNGEN[id] || S.db.uebungen[id] || KATALOG[id] || {};
function variantenKurz(u, vs) { // selbst benutzt (neueste zuerst) und gängig, je als Liste
  const ids = new Set(vs.map((v) => v.id)), benutzt = new Set();
  for (const tr of [S.aktiv, ...trainingsNeu()]) if (tr) for (const x of tr.uebungen) if (ids.has(x.u) && x.saetze.some((s) => s.ok)) benutzt.add(x.u);
  benutzt.add(u.id);
  const namen = GAENGIG[varianteRoh(vs[0].id).v] || [], gaengig = [vs[0], ...namen.map((n) => vs.find((v) => varianteRoh(v.id).vt === n)),
    ...(namen.length ? [] : vs.filter((v) => varianteRoh(v.id).vt === GERAETE[v.geraet]))].filter((v, i, l) => v && l.indexOf(v) === i).slice(0, 5);
  return [[...benutzt].map((id) => vs.find((v) => v.id === id)).filter(Boolean), gaengig.filter((v) => !benutzt.has(v.id))];
}
function variantenAuswahl(u, wahl, k) {
  const vs = variantenVon(u); if (!vs.length) return null;
  const opt = (v) => { const o = h("option", { value: v.id }, v.vt || v.name); if (v.id === u.id) o.selected = true; return o; };
  let inhalt = vs.map(opt);
  if (vs.length >= VARIANTEN_KURZ_AB) {
    const [benutzt, gaengig] = variantenKurz(u, vs), gruppe = (label, l) => (l.length ? h("optgroup", { label }, l.map(opt)) : null);
    inhalt = [gruppe(zwei("Von dir benutzt", "Used by you"), benutzt), gruppe(zwei("Gängig", "Common"), gaengig), h("option", { value: "alle" }, zwei("Alle " + vs.length + " Varianten …", "All " + vs.length + " variants …"))];
  }
  return h("label", { class: "varianten-auswahl", "data-k": k + "-feld" }, h("span", { class: "klein leise" }, "Variante"),
    h("select", { "data-k": k, "aria-label": "Variante von " + (u.vn || u.name), onchange: (e) => { const w = e.target.value; if (w === u.id) return;
      if (w === "alle") { e.target.value = u.id; S.dialog = { art: "varianten", uid: u.id, wahl, zurueck: S.dialog || undefined }; return render(); } wahl(w); } }, inhalt));
}
function variantenTeil(D, zu) {
  const u = uebung(D.uid), vs = variantenVon(u), liste = h("div", { class: "stapel", "data-k": "varianten-liste" });
  const waehlen = (id) => { S.dialog = D.zurueck || null; if (id !== D.uid) D.wahl(id); render(); };
  const zeile = (v) => h("button", { type: "button", class: "gr-zeile", "data-k": "variante-" + v.id, "aria-pressed": v.id === D.uid ? "true" : "false", onclick: () => waehlen(v.id) },
    h("span", { class: "dehn" }, v.vt || v.name), v.id === D.uid ? ic("haken") : null);
  const fuellen = () => {
    const q = (D.suche || "").trim().toLowerCase(), da = vs.filter((v) => !q || ((v.vt || "") + " " + v.name + " " + (GERAETE[v.geraet] || "")).toLowerCase().includes(q));
    const geraete = ["lh", "sz", "kh", "kb", "ka", "ma", "sm", "band", "kg"], rang = (g) => (geraete.includes(g) ? geraete.indexOf(g) : geraete.length);
    const teile = [...new Set(da.map((v) => v.geraet))].sort((a, b) => rang(a) - rang(b)).map((g) => h("section", { class: "stapel eng" }, h("h3", { class: "gruppe-titel" }, GERAETE[g] || "Sonstiges"),
      h("div", { class: "gruppe" }, da.filter((v) => v.geraet === g).map(zeile))));
    liste.replaceChildren(...(teile.length ? teile : [leer("Keine Variante gefunden.")]));
  };
  fuellen();
  return [h("h2", null, zwei("Varianten: ", "Variants: ") + (u.vn || u.name)),
    vs.length > 10 ? h("input", { class: "suche", type: "search", "data-k": "varianten-suche", placeholder: "Variante suchen", "aria-label": "Variante suchen", value: D.suche || "", oninput: (e) => { D.suche = e.target.value; fuellen(); } }) : null,
    liste, knopf("Schließen", zu, "varianten-zu", "zweit breit")];
}
const listenUnter = (u) => u.gruppe + " · " + (variantenVon(u).length ? variantenVon(u).length + " Varianten" : u.geraet === "kg" ? "Körpergewicht, Zusatzgewicht möglich" : GERAETE[u.geraet] || ""); // ab 3.10.2: Zusatzgewicht in der Spalte „+kg“ (0 = ohne)
function viewUebungen() {
  const liste = h("div", { class: "uebungen-liste", "data-k": "ue-liste" });
  const gemacht = S.para.gruppe === "Gemacht" ? gemachtZahlen() : S.para.gruppe === "Favoriten" ? favoritenZahlen() : null; /* ab 3.83: Filter „Gemacht“ */
  const fuellen = () => liste.replaceChildren(...mitMehr(gemacht ? gemachtTreffer(S.para.suche || "", gemacht) : uebungenTreffer(S.para.suche || "", S.para.gruppe), (u) => { const r = rekorde(bevorzugteVariante(u.id));
    return h("button", { type: "button", class: "zeile ue-zeile", "data-k": "uebung-" + u.id, onclick: () => zeige("uebung", { id: gemacht ? bevorzugteVariante(u.id) : u.id }), ...haltenUebung(u) }, daumen(u.id),
      h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, listenName(u)), h("span", { class: "klein leise" }, gemacht ? gemachtUnter(gemacht[u.id]) : listenUnter(u))),
      r.kg ? h("span", { class: "klein zahl" }, kgText(r.kg) + (istHilfe(u.id) ? " kg Hilfe" : " kg")) : null, ic("rechts")); }), ...(gemacht ? (Object.keys(gemacht).length ? [] : [leer("Noch keine Übung trainiert.")]) : uebersetzt([nichtsGefunden(S.para.suche || "", S.para.gruppe, () => { S.para.gruppe = null; render(); }), seltenKnopf(S.para.suche || "", S.para.gruppe, () => fuellen())].filter(Boolean))));
  fuellen();
  return [mitFragen(h("header", { class: "kopf" }, h("h1", null, "Übungen"))),
    h("input", { class: "suche", type: "search", "data-k": "suche", placeholder: "Übung suchen", value: S.para.suche || "", oninput: (e) => { S.para.suche = e.target.value; fuellen(); } }),
    h("div", { class: "chips", role: "group", "aria-label": "Muskelgruppe" }, ["Alle", ...(trainingsNeu().length ? ["Gemacht"] : []), ...(favoritenListe().length ? ["Favoriten"] : []), ...sichtbareGruppen()].map((g) => h("button", { type: "button", "data-k": "gruppe-" + g, "aria-pressed": (S.para.gruppe || "Alle") === g ? "true" : "false", onclick: () => { S.para.gruppe = g === "Alle" ? null : g; render(); } }, g))),
    liste, knopf([ic("plus"), "Eigene Übung anlegen"], () => { const q = (S.para.suche || "").trim(); S.dialog = { art: "neu-uebung", gruppe: S.para.gruppe || "Brust", geraet: "lh", name: q && !uebungenTreffer(q, null).length ? q : undefined }; render(); }, "eigene-uebung", "zweit breit")];
}
// Suche (ab 3.17, Fabian: „Plank und Preacher Curls findet man nicht“, „einfacher Übungen finden, egal was oder wie man sucht“):
// Groß- und Kleinschreibung, Umlaute, Bindestriche und Leerzeichen egal, Mehrzahl egal (Curls = Curl), Wörter in beliebiger Reihenfolge, deutsche und
// englische Begriffe gleichwertig (Synonyme), ein Tippfehler pro Wort erlaubt. Treffer im Namen stehen vor Treffern in Varianten.
const suchForm = (t) => String(t).toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u")
  .replace(/[^a-z0-9]+/g, " ").trim();
const SYNONYME = [["plank", "unterarmstutz", "planke", "brett"], ["scott", "preacher"], ["sz", "ez"], ["kurzhantel", "dumbbell", "kh", "db"], ["langhantel", "barbell", "lh"],
  ["kabel", "cable", "seilzug", "kabelzug"], ["bizeps", "bicep", "biceps", "bizepscurl"], ["trizeps", "tricep", "triceps"], ["klimmzug", "pull up", "pullup", "chin up", "klimmzuge"],
  ["kniebeuge", "squat", "kniebeugen"], ["kreuzheben", "deadlift"], ["bankdrucken", "bench press", "bankdruck", "flachbank"], ["schulterdrucken", "shoulder press", "overhead press", "military press", "military", "ohp"],
  ["rudern", "row"], ["po", "gesass", "glutes"], ["ausfallschritt", "lunge", "ausfallschritte"], ["wadenheben", "calf raise", "waden", "calf"], ["beinpresse", "leg press"], ["seitheben", "lateral raise"],
  ["schulterheben", "shrug", "shrugs", "schulterzucken"], ["einarmig", "single arm", "one arm", "einhandig"], ["maschine", "machine", "gerat"], ["liegestutz", "push up", "pushup", "liegestutze"], ["crunch", "sit up", "situp"],
  ["butterfly", "pec deck", "pec fly", "fly", "flys", "flyes"], ["latziehen", "lat pulldown", "pulldown"], ["beinstrecker", "leg extension"], ["beinbeuger", "leg curl", "bein curl"], ["hip thrust", "huftstossen", "beckenheben"],
  ["stirndrucken", "skull crusher", "skullcrusher"], ["frontheben", "front raise"], ["dips", "dip"], ["hammer", "hammercurl"], ["schrag", "incline", "schragbank"], ["negativ", "decline"],
  ["rdl", "rumanisches kreuzheben", "romanian deadlift"], ["adduktoren", "adduktion", "innenschenkel"], ["abduktoren", "abduktion", "aussenschenkel"], ["barren", "dips"],
  ["scott curl", "scott curls", "larry scott", "preacher"], ["french press", "skull crusher", "stirndrucken"], ["seildrucken", "trizeps seil", "pushdown", "trizepsdrucken"], ["sixpack", "bauch"],
  ["stepper", "treppensteiger", "stair climber"], ["klimmzugmaschine", "assistenzmaschine"], ["flies", "fliegende", "fly"], ["eng", "enger", "enge", "enges"], ["breit", "breiter", "breite", "breites"], ["brust", "chest"], ["rucken", "back"], ["beine", "legs"], ["schulter", "shoulder"],
  ["laufband", "treadmill", "laufen", "joggen"], ["fahrrad", "bike", "cycling", "ergometer"], ["rudergerat", "rower", "rowing"], ["dehnen", "stretch"], ["bauch", "core"]];
const SYN_VON = {}; for (const g of SYNONYME) for (const w of g) SYN_VON[w.replace(/ /g, "")] = g.map((x) => x.replace(/ /g, ""));
// ab 3.198: Wendungen aus zwei Wörtern werden vor dem Zerlegen zu einem, sonst findet „french press“ jede Presse
const WENDUNGEN = ["french press", "larry scott", "scott curls", "scott curl", "trizeps seil", "bein curl", "pec fly"];
const suchWoerter = (suche) => { let t = suchForm(suche); for (const w of WENDUNGEN) t = t.replace(new RegExp("\\b" + w + "\\b"), w.replace(" ", "")); return t.split(" ").filter(Boolean); };
const stamm = (w) => (w.length > 4 ? w.replace(/(en|es|e|n|s)$/, "") : w);
function fastGleich(a, b) { // höchstens ein Tippfehler (Buchstabe falsch, zu viel oder fehlt), bei langen Wörtern zwei
  const grenze = a.length >= 8 ? 2 : 1; if (Math.abs(a.length - b.length) > grenze) return false;
  let vor = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const jetzt = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) { jetzt[j] = Math.min(vor[j] + 1, jetzt[j - 1] + 1, vor[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); min = Math.min(min, jetzt[j]); }
    if (min > grenze) return false; vor = jetzt; }
  return vor[b.length] <= grenze;
}
const SUCH_CACHE = new Map();
function suchDaten(u) { // je Übung einmal: Name (eigener Teil) und Varianten, als Text, ohne Leerzeichen und als Wörter
  const schluessel = u.id + "|" + u.name + "|" + (VARIANTEN[u.v] || []).length; let d = SUCH_CACHE.get(schluessel); if (d) return d;
  const name = suchForm([u.name, u.name_en, u.name_de, u.vn, u.vne, u.alt].filter(Boolean).join(" ")), rest = suchForm(variantenVon(u).map((x) => [x.name, x.name_en, x.name_de, x.vt, x.vte, x.alt].filter(Boolean).join(" ")).join(" ") + " " + (u.gruppe || ""));
  const alles = name + " " + rest + " " + suchForm(muskelnVon(u.id).haupt.map((k) => MUSKEL_NAME[k]).concat(weitereMuskeln(u.id)).join(" ")) /* ab 3.136: auch nach Muskel suchen, z. B. „hintere Schulter“ */; d = { name, kompakt: alles.replace(/ /g, ""), namekompakt: name.replace(/ /g, ""), woerter: [...new Set(alles.split(" ").filter((w) => w.length > 2))], namewoerter: name.split(" "), alleWoerter: alles.split(" ") };
  SUCH_CACHE.set(schluessel, d); return d;
}
function suchPunkte(u, woerter, unscharf) { // null = kein Treffer, sonst kleiner ist besser; unscharf: Tippfehler erlaubt
  const d = suchDaten(u); let punkte = 0;
  for (const w of woerter) {
    const s = stamm(w), ez = w.replace(/s$/, ""), syn = SYN_VON[w] || SYN_VON[s] || SYN_VON[ez], formen = [...new Set(syn ? [w, ...syn] : [w, s])]; // bei bekannten Wörtern kein Wortstamm: „lung“ steckt in „Stellung“
    // kurze Formen (sz, kh, db) nur als ganzes Wort; „Rücken“ steckt nicht in „Bankdrücken“
    const da = (f, kompakt, woerter) => (f.length <= 3 ? woerter.includes(f) : f.startsWith("ruck") ? new RegExp("(?<!d)" + f).test(kompakt) : kompakt.includes(f));
    if (formen.some((f) => da(f, d.namekompakt, d.namewoerter))) continue;
    if (formen.some((f) => da(f, d.kompakt, d.alleWoerter))) { punkte += 1; continue; }
    if (unscharf && s.length >= 4 && d.woerter.some((x) => fastGleich(s, x) || fastGleich(s, stamm(x)) || (x.length > s.length && fastGleich(s, x.slice(0, s.length))))) { punkte += 2; continue; }
    return null;
  }
  const ganz = woerter.map(stamm).join(" "), roh = woerter.join(" "), titel = suchForm(listenName(lokal(u))), tStamm = titel.split(" ").map(stamm).join(" ");
  // ab 3.29.2 (Fabian: „bei Kniebeuge soll zuerst die klassische Kniebeuge kommen“): genau der angezeigte Name vor allem anderen
  const lage = titel === roh || tStamm === ganz ? 0 : titel.startsWith(roh) || tStamm.startsWith(ganz) ? 1 : titel.includes(roh) ? 1.5 : d.name.startsWith(ganz) ? 2 : d.name.includes(ganz) ? 3 : 5;
  return punkte * 10 + lage + Math.min(titel.length, 60) / 100; // bei Gleichstand der kürzere Name
}
// Seltene Übungen (ab 3.13: Yoga, Halteübungen, Bänder, Dehnen …) stehen nur in der Suche oder nach „Seltene Übungen zeigen“ in der Liste
const uebungenTreffer = (suche, gruppe, mitSelten) => {
  const woerter = suchWoerter(suche), liste = alleUebungen().filter((u) => !gruppe || u.gruppe === gruppe);
  if (!woerter.length) return liste.filter((u) => mitSelten || S.seltenZeigen || !u.selten);
  // ab 3.198: Tippfehler erst, wenn es sonst nichts gibt („Barren“ fand sonst alles mit Langhantel). Bei gleichem Treffer stehen die eigenen
  // trainierten Übungen vorn, dann die gängigen Grundübungen.
  const suche1 = (unscharf) => liste.map((u, i) => [u, suchPunkte(u, woerter, unscharf), i]).filter((x) => x[1] != null);
  let treffer = suche1(false); if (!treffer.length) treffer = suche1(true);
  const gemacht = gemachtZahlen(), gaengig = (u) => (gemacht[u.id] ? 0 : UEBUNGEN[u.id] ? 1 : 2);
  const fremd = (u) => { const g = suchForm(u.gruppe || ""); return woerter.some((w) => w.length > 3 && g.startsWith(w)) ? 0 : 1; }; // „Rücken“: die Rückenübungen zuerst
  return treffer.sort((a, b) => (a[0].selten ? 1 : 0) - (b[0].selten ? 1 : 0) /* ab 3.29.2 bekannte Übungen immer vor seltenen */
    || fremd(a[0]) - fremd(b[0]) || Math.floor(a[1]) - Math.floor(b[1]) || gaengig(a[0]) - gaengig(b[0]) || a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
};
// ab 3.28: nur Gruppen mit Übungen in der kompakten Liste (Dehnen steht unter Mobility)
function sichtbareGruppen() { const da = new Set(alleUebungen().filter((u) => !u.selten || S.seltenZeigen).map((u) => u.gruppe)); return GRUPPEN.filter((g) => da.has(g)); }
// ab 3.198: Ohne Treffer sagt die Liste das und bietet den nächsten Schritt an (andere Gruppe oder selbst anlegen)
function nichtsGefunden(suche, gruppe, alleGruppen, anlegen) {
  if (!suchForm(suche) || uebungenTreffer(suche, gruppe).length) return null;
  const woanders = gruppe ? uebungenTreffer(suche, null).length : 0;
  return h("div", { class: "stapel eng nichts", "data-k": "nichts" }, h("p", { class: "leise" }, woanders ? "In dieser Muskelgruppe nichts gefunden." : "Keine Übung gefunden."),
    woanders ? h("button", { type: "button", class: "text-knopf breit", "data-k": "nichts-alle", onclick: alleGruppen }, "In allen Übungen suchen (" + woanders + ")")
      : anlegen ? h("button", { type: "button", class: "text-knopf breit", "data-k": "nichts-anlegen", onclick: anlegen }, "Als eigene Übung anlegen") : null); // in der Übungsliste steht der Knopf schon darunter
}
function seltenKnopf(suche, gruppe, neu) {
  if (suchForm(suche)) return null;
  const n = uebungenTreffer("", gruppe, true).filter((u) => u.selten).length; if (!n) return null;
  return h("button", { type: "button", class: "text-knopf breit", "data-k": "selten-zeigen", onclick: () => { S.seltenZeigen = !S.seltenZeigen; neu(); } }, S.seltenZeigen ? "Weitere Übungen ausblenden" : "Weitere Übungen zeigen (" + n + ")");
}
function viewUebung() {
  S.para.id = zielVon(S.para.id); // ab 3.186: zusammengelegt
  const u = uebung(S.para.id), ort = ortAktuell(u.id), r = rekorde(u.id, undefined, ort), v = verlaufUebung(u.id, ort), mass = istHilfe(u.id) ? "kg" : S.para.mass || "e1rm";
  const verlauf = trainingsNeu().filter((tr) => tr.uebungen.some((x) => x.u === u.id)).slice(0, 12), geuebt = verlauf.length > 0;
  const ohne = geuebt && nurWdh(u.id), zeit = standardBereich(u.id).einheit !== "wdh"; // ab 3.196: Wiederholungen bzw. Zeit statt „0 kg“
  const zaehl = () => (zaehlRegel(u.id).length ? h("div", { class: "stapel eng" }, zaehlHinweis(u.id, "zaehl-uebung"), h("p", { class: "klein leise" }, "Trag es so ein. Beim bewegten Gewicht zählt beides mit.")) : null);
  const muskeln = () => h("div", { class: "muskeln", "data-k": "muskeln" }, muskelnVon(u.id).haupt.map((k) => h("span", { class: "muskel-chip haupt" }, MUSKEL_NAME[k])), muskelnVon(u.id).hilf.map((k) => h("span", { class: "muskel-chip" }, MUSKEL_NAME[k] + " hilft mit")), weitereMuskeln(u.id).map((n) => h("span", { class: "muskel-chip haupt" }, n)));
  // ab 3.279 (Umbau Schritt 8): Bewegung 96 Punkt neben dem Namen, antippen macht sie groß. Wer die Übung noch nie gemacht hat, sieht sie gleich groß.
  const bildKlein = () => {
    if (!bildVon(u.id)) return null;
    const gross = S.para.gross != null ? S.para.gross : !geuebt;
    const box = h("div", { class: "ue-bild" + (gross ? " gross" : ""), "data-k": "ue-bild" }, clipTeil(u),
      h("button", { type: "button", class: "ue-bild-zu", "data-k": "ue-bild-zu", "aria-label": "Bild verkleinern", onclick: () => { S.para.gross = false; box.classList.remove("gross"); } }, ic("x")));
    box.addEventListener("click", (e) => { if (box.classList.contains("gross") || e.target.closest(".ue-bild-zu")) return; e.stopPropagation(); S.para.gross = true; box.classList.add("gross"); }, true);
    return box;
  };
  return [h("header", { class: "kopf ue-seite-kopf" },
      h("div", { class: "zeile" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("uebungen") }, ic("links"), "Übungen"), h("span", { class: "dehn" }), favKnopf(u.id),
        h("button", { type: "button", class: "symbol-knopf", "data-k": "ueb-menue", "aria-label": "Mehr zu " + u.name, onclick: () => { S.dialog = { art: "uebmenue", uid: u.id }; render(); } }, ic("punkte")))),
    h("div", { class: "ue-titel" }, bildKlein(), h("div", { class: "stapel eng dehn" }, h("h1", null, u.name), h("p", { class: "zeile umbruch" }, chip(u.gruppe), variantenVon(u).length ? null : h("span", { class: "leise klein" }, GERAETE[u.geraet] || "")))),
    variantenAuswahl(u, (id) => zeige("uebung", { id }), "variante-uebung"),
    // Vor dem ersten Training steht die Anleitung offen oben. Danach zählen Bestwerte und Kurve, der Rest ist eine Zeile zum Aufklappen.
    geuebt ? null : [zaehl(), anleitungTeil(u.id), muskeln()],
    !verlauf.length ? null : ohne ? wdhRekorde(u.id, v, r) : h("div", { class: "rekorde" }, (istHilfe(u.id) ?  /* ab 3.163: ohne einen einzigen Satz keine leeren Kästen */ [["Wenigste Hilfe", r.kg, "kg", "kg"], ["Meiste Wiederholungen", r.wdh, "", "wdh"], ["Bester Satz", r.satz, "", "satz"]] : [["Höchstgewicht", r.kg, "kg", "kg"], ["Geschätztes Maximum", r.e1rm, "kg", "e1rm"], ["Bester Satz", r.satz, "", "satz"]]).map(([t, w, e, k]) =>
      rekordKarte(k, r.wo[k], h("span", { class: "klein leise" }, t), h("strong", { class: "zahl gross" }, w == null || (!w && !(istHilfe(u.id) && r.satz)) ? "–" : typeof w === "object" ? satzKurz(u.id, w, true).replace("Hilfe ", "") : e ? kgText(Math.round(gewZahl(u.id, w) * 2) / 2) : kgText(w), w != null && (w || r.satz) && e ? h("small", null, " " + gewEinheit(u.id)) : null)))),
    !verlauf.length ? h("p", { class: "leise", "data-k": "noch-nie" }, "Noch keine Sätze mit dieser Übung. Nach dem ersten Training stehen hier Bestwerte und Kurve.") : h("section", { class: "stapel eng verlauf-flach" }, h("div", { class: "zeile umbruch" }, h("div", { class: "dehn verlauf-titel" }, h("h2", null, "Verlauf"),
      h("button", { type: "button", class: "symbol-knopf kurve-info", "data-k": "kurve-info", "aria-label": "Erklärung zur Kurve", "aria-expanded": S.para.info ? "true" : "false", onclick: () => { S.para.info = !S.para.info; render(); } }, ic("info"))),
      istHilfe(u.id) || ohne ? null : h("div", { class: "segment", role: "group", "aria-label": "Kurve" }, [["e1rm", "Maximum"], ["kg", "Gewicht"], ["vol", "Volumen"]].map(([k, t]) => h("button", { type: "button", "data-k": "mass-" + k, "aria-pressed": mass === k ? "true" : "false", onclick: () => { S.para.mass = k; render(); } }, t)))),
      v.length >= 2 ? (ohne ? kurve(v, "wdh", false, wdhEinheit(u.id)) : verlaufKurve(u.id, ort, v, mass)) : leer(v.length ? "Nach dem nächsten Training mit dieser Übung siehst du hier die Kurve." : "Noch keine Sätze mit dieser Übung."),
      !S.para.info && !istHilfe(u.id) ? null : h("p", { class: "klein leise", "data-k": "kurve-erklaerung" }, istHilfe(u.id) ? "Wenigste Hilfe je Training. Weniger ist besser: Die Kurve geht nach unten, wenn du stärker wirst."
        : ohne ? (zeit ? "Die längste Zeit in einem Satz, je Training." : "Die meisten Wiederholungen in einem Satz, je Training.") // ab 3.196: die Zeile erklärt die gewählte Kurve
        : mass === "kg" ? "Das schwerste Gewicht je Training." : mass === "vol" ? "Gewicht × Wiederholungen, alle Arbeitssätze je Training zusammen." + (zaehlRegel(u.id).length ? " So wie eingetragen, also ohne zu verdoppeln." : "")
        : "Maximum: geschätzt für 1 Wiederholung (Epley: Gewicht × (1 + Wiederholungen / 30)).")),
    stagnationTeil(u.id),
    geuebt ? letzteTeil(u.id, verlauf) : null,
    notizVon(u.id).trim() || (S.notizAuf || {})[u.id] ? h("section", { class: "stapel" }, h("h2", null, "Notiz"), notizFeld(u.id, "notiz-uebung"), h("p", { class: "klein leise" }, "Gilt für diese Übung in jedem Training.")) : null, /* ab 3.92: leer nur als Zeile (Fabians Haftnotiz-Wunsch) */
    // ab 3.283: alles Seltenere steht als ruhige Zeilen in einer Gruppe, ohne Untertitel
    h("div", { class: "ue-weiteres", "data-k": "ue-weiteres" },
      notizVon(u.id).trim() || (S.notizAuf || {})[u.id] ? null : h("button", { type: "button", class: "karte zeile klapp", "data-k": "notiz-uebung-knopf", onclick: () => { S.notizAuf = S.notizAuf || {}; S.notizAuf[u.id] = true; render(); setTimeout(() => { const f = document.querySelector('[data-k="notiz-uebung"]'); if (f) f.focus(); }); } }, h("span", { class: "fett dehn" }, "Notiz hinzufügen"), ic("plus")),
      geuebt || (S.db.einst.ziele || {})[u.id] ? zielTeil(u, r) : null, // ab 3.46
      jeWdhTeil(u.id, ort), // ab 3.135
      kraftRechner(u, r),
      geuebt ? klappTeil("anleitung", "So geht's", "", () => [anleitungTeil(u.id), muskeln(), zaehl()]) : null),
    zusammengelegtTeil(u.id), // ab 3.186
    S.db.uebungen[u.id] ? zusammenKnopf(u) : null,
    S.db.uebungen[u.id] ? sicherKnopf("Eigene Übung löschen", () => { wegMitRueck("uebungen", u.id, {}, "Übung gelöscht.", () => zeige("uebung", { id: u.id })); sichern(); zeige("uebungen"); }, "ue-loeschen", "text-knopf rot breit", "ue-" + u.id) : null];
}
// ab 3.244 (Fabian: „Das ist auf jeden Fall falsch“): jeder Bestwert nennt seinen Tag, antippen öffnet das Training zum Nachsehen und Ändern
function rekordKarte(k, tr, ...inhalt) {
  return tr ? h("button", { type: "button", class: "rekord-karte", "data-k": "rekord-" + k, onclick: () => zeige("tr", { id: tr.id }) }, inhalt, h("span", { class: "klein leise rekord-tag" }, datumText(tr.start)))
    : h("div", { class: "rekord-karte" }, inhalt);
}
function wdhRekorde(uid, v, r) {
  const e = " " + wdhEinheit(uid), zeit = standardBereich(uid).einheit !== "wdh", summe = Math.max(0, ...trainingsNeu().map((tr) => tr.uebungen.reduce((a, x) => a + (x.u === uid ? x.saetze.filter(zaehlt).reduce((b, s) => b + s.wdh, 0) : 0), 0)));
  return h("div", { class: "rekorde" }, [[zeit ? "Längste Zeit" : "Bester Satz", r.wdh ? kgText(r.wdh) + e : "–"], ["Bestes Training", summe ? kgText(summe) + e : "–"], r.kg ? ["Höchstgewicht", gewText(uid, r.kg)] : ["Trainings", String(v.length)]]
    .map(([t, w]) => h("div", { class: "rekord-karte" }, h("span", { class: "klein leise" }, t), h("strong", { class: "zahl gross" }, w))));
}
// Die letzten vier Trainings, die älteren (bis zwölf) auf Wunsch
function letzteTeil(uid, verlauf) {
  const alle = !!(S.para.auf && S.para.auf.letzte), mehr = verlauf.length - 3; // ab 3.283 drei statt vier
  return h("section", { class: "karte", "data-k": "letzte" }, h("h2", null, "Letzte Trainings"), h("ul", { class: "verlauf-liste" }, (alle ? verlauf : verlauf.slice(0, 3)).map((tr) => h("li", null, h("span", { class: "leise klein" }, datumText(tr.start)), " ",
    tr.uebungen.filter((x) => x.u === uid).flatMap((x) => x.saetze.filter((s) => s.art !== "w")).map((s) => satzKurz(uid, s, true)).join(", ")))),
    mehr > 0 ? h("button", { type: "button", class: "knopf zweit klein", "data-k": "letzte-auf", "aria-expanded": alle ? "true" : "false", onclick: () => { S.para.auf = { ...(S.para.auf || {}), letzte: !alle }; render(); } }, alle ? "Weniger zeigen" : [String(mehr), " ältere zeigen"]) : null);
}
// ab 3.167: Kurve in der Einheit der Übung; bei mehreren Wiederholungsbereichen eine Linie je Bereich mit Legende, ohne zusätzliche Knöpfe.
function verlaufKurve(uid, ort, v, mass) {
  const hilfe = istHilfe(uid), einheit = gewEinheit(uid), um = (l) => l.map((d) => ({ t: d.t, id: d.id, [mass]: gewZahl(uid, d[mass]) }));
  const g = bereiche(uid, ort); if (!g) return kurve(um(v), mass, hilfe, einheit);
  const reihen = g.map((z) => ({ name: z.name, daten: um(verlaufUebung(uid, ort, z.xs)) }));
  return h("div", { class: "stapel eng" }, kurve(um(v), mass, hilfe, einheit, reihen),
    h("ul", { class: "kurve-legende klein", "data-k": "kurve-legende" }, reihen.map((r, i) => h("li", null, h("i", { class: "strich-" + Math.min(i, 2), "aria-hidden": "true" }),
      h("span", null, r.name), h("span", { class: "leise zahl" }, "zuletzt " + kgText(Math.round(r.daten[r.daten.length - 1][mass] * 2) / 2) + " " + einheit)))));
}
// Kurve als SVG: Zeitachse waagerecht, Wert senkrecht, letzter Punkt beschriftet (bei mehreren Linien steht der Wert in der Legende)
function kurve(daten, mass, hilfe, einheit, reihen) {
  const B = breit() ? diagrammBreite() : 340, H = breit() ? Math.round(B * 0.45) : 160, l = 40, r = 14, o = 14, u = 26, werte = daten.map((d) => d[mass]);
  const alle = reihen ? reihen.flatMap((z) => z.daten.map((d) => d[mass])) : werte, min = Math.min(...alle), max = Math.max(...alle);
  const unten = Math.max(0, Math.floor((min - (max - min) * 0.15) / 5) * 5), oben = Math.ceil((max + (max - min) * 0.15 + 1) / 5) * 5, t0 = daten[0].t, t1 = daten[daten.length - 1].t;
  const x = (t) => l + (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * (B - l - r)), y = (w) => o + (1 - (w - unten) / (oben - unten || 1)) * (H - o - u);
  const letzt = daten[daten.length - 1], art = { e1rm: "geschätztes Maximum", kg: hilfe ? "Hilfe" : "Höchstgewicht", vol: "Volumen", wdh: "bester Satz" }[mass];
  const NS = "http://www.w3.org/2000/svg", el = (tag, a, txt) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (txt != null) e.textContent = txt; return e; };
  const svg = el("svg", { viewBox: "0 0 " + B + " " + H, class: "kurve", role: "img", "aria-label": "Verlauf " + art + (reihen ? ", getrennt nach " + reihen.map((z) => z.name).join(" und ") : " von " + kgText(werte[0]) + " auf " + kgText(letzt[mass]) + " " + einheit) });
  for (const w of [unten, (unten + oben) / 2, oben]) { svg.append(el("line", { x1: l, x2: B - r, y1: y(w), y2: y(w), class: "gitter" }), el("text", { x: l - 6, y: y(w) + 4, "text-anchor": "end", class: "achse" }, kgText(Math.round(w)))); }
  svg.append(el("text", { x: l, y: H - 6, class: "achse" }, datumText(t0)), el("text", { x: B - r, y: H - 6, "text-anchor": "end", class: "achse" }, datumText(t1)));
  const leicht = []; // ab 3.283: Ausreißer nach unten bleiben als graue Punkte, die Linie geht an ihnen vorbei
  (reihen ? reihen.map((z) => z.daten) : [daten]).forEach((d, i) => {
    const s = reihen ? " strich-" + Math.min(i, 2) : "", aus = !hilfe && (mass === "e1rm" || mass === "kg") ? leichteTage(d.map((p) => p[mass])) : new Set();
    svg.append(el("path", { d: d.filter((_, j) => !aus.has(j)).map((p, j) => (j ? "L" : "M") + x(p.t).toFixed(1) + " " + y(p[mass]).toFixed(1)).join(" "), class: "linie" + s }));
    d.forEach((p, j) => { if (aus.has(j)) leicht.push(p); else svg.append(el("circle", { cx: x(p.t).toFixed(1), cy: y(p[mass]).toFixed(1), r: 3.5, class: "punkt-k" + s })); });
  });
  for (const p of leicht) { const g = el("g", { class: "punkt-aus", "data-k": "kurve-leicht-punkt" }); g.append(el("circle", { cx: x(p.t).toFixed(1), cy: y(p[mass]).toFixed(1), r: 12, class: "griff" }), el("circle", { cx: x(p.t).toFixed(1), cy: y(p[mass]).toFixed(1), r: 3.5 }));
    if (p.id) g.addEventListener("click", () => zeige("tr", { id: p.id })); svg.append(g); }
  if (!reihen) svg.append(el("text", { x: Math.min(x(letzt.t), B - r), y: y(letzt[mass]) + (hilfe && y(letzt[mass]) < H - u - 20 ? 17 : -9), "text-anchor": "end", class: "wert" }, kgText(Math.round(letzt[mass] * 2) / 2) + " " + einheit + (hilfe ? " Hilfe" : "")));
  if (!leicht.length) return svg;
  svg.removeAttribute("role"); // die grauen Punkte sind antippbar
  return h("div", { class: "stapel eng" }, svg, h("p", { class: "klein leise", "data-k": "kurve-leicht" }, zwei("Graue Punkte: viel leichter als davor und danach. Antippen zeigt das Training.", "Grey dots: much lighter than before and after. Tap one to see the workout.")));
}

/* Vorlagen bearbeiten */
function vorlageDazu(v, ids) {
  for (const u of ids) v.uebungen.push({ u, saetze: 3, ziel: standardBereich(u).ziel, bis: standardBereich(u).bis, pause: null });
  v.t = jetzt(); sichern(); if (S.ansicht === "vorlage") { S.para.offen = ids.length === 1 ? v.uebungen.length - 1 : null; merkeAnsicht(); }
}
function neueVorlage() { const id = neueId(); S.db.vorlagen[id] = { id, name: "Neue Vorlage", t: jetzt(), uebungen: [] }; sichern(); zeige("vorlage", { id }); }
function viewVorlage() {
  const v = S.db.vorlagen[S.para.id]; if (!v || v.weg) return viewStart();
  const aend = () => { v.t = jetzt(); sichern(); };
  // Ab 3.19 (Fabian: „Variante kompakter“, „Gewicht in kg ist komisch, Wiederholungen ab bis auch“, „fürs Handy, nicht für den PC“):
  // eine Zeile mit Sätzen (− und +), Bereich „8–12“ und Pause als Auswahl; Variante als Auswahl; kein Gewichtsfeld (die App schlägt das Gewicht im Training vor).
  const zahlFeld = (x, feld, label, min, max) => h("input", { class: "zahl-eingabe klein-zahl", inputmode: "numeric", "data-k": "v-" + feld + "-" + v.uebungen.indexOf(x), "aria-label": label, value: x[feld] == null ? "" : x[feld], placeholder: feld === "bis" ? "bis" : "von",
    oninput: (e) => { const n = Math.round(zahl(e.target.value)); x[feld] = n >= min && n <= max ? n : null; aend(); } });
  const pauseWahl = (x, i) => { const jetztP = pauseVon(x), liste = PAUSEN.includes(jetztP) ? PAUSEN : [...PAUSEN, jetztP].sort((a, b) => a - b);
    return h("select", { class: "pause-wahl", "data-k": "v-pause-" + i, "aria-label": "Pause", onchange: (e) => { x.pause = +e.target.value; delete x.pausen; delete x.wpausen; aend(); render(); } },
      liste.map((sek) => { const o = h("option", { value: sek }, uhr(sek)); if (sek === jetztP) o.selected = true; return o; })); };
  const saetzeWahl = (x, i) => h("div", { class: "stepper" },
    h("button", { type: "button", "data-k": "v-saetze-minus-" + i, "aria-label": "Ein Satz weniger", disabled: (x.saetze || 3) <= 1, onclick: () => { x.saetze = Math.max(1, (x.saetze || 3) - 1); const d = dropVon(x); delete x.drop; if (d.length) x.drop = d; aend(); render(); } }, "−"),
    h("strong", { class: "zahl", "data-k": "v-saetze-" + i }, String(x.saetze || 3)),
    h("button", { type: "button", "data-k": "v-saetze-plus-" + i, "aria-label": "Ein Satz mehr", disabled: (x.saetze || 3) >= 12, onclick: () => { const n = x.saetze || 3, d = dropVon(x); let i = n - 1; x.saetze = Math.min(12, n + 1);
      while (d.includes(i)) i--; if (x.saetze > n && d.length) x.drop = d.map((k) => (k > i ? k + 1 : k)); aend(); render(); } }, "+"));
  const aufwaermWahl = (x, i) => h("select", { class: "pause-wahl", "data-k": "v-aw-" + i, "aria-label": "Aufwärmsätze", onchange: (e) => { const w = e.target.value; if (w === "") delete x.aw; else x.aw = +w; aend(); } },
    [["", "Automatisch"], ["0", "Keine"], ["1", "1 Satz"], ["2", "2 Sätze"], ["3", "3 Sätze"]].map(([w, t]) => { const o = h("option", { value: w }, t); if (w === (x.aw == null ? "" : String(x.aw))) o.selected = true; return o; }));
  const einheitKurz = (x) => ({ wdh: "Wiederholungen", s: "Sekunden", min: "Minuten" })[standardBereich(x.u).einheit];
  // ab 3.188 (7 Übungen waren vier Bildschirme): eingeklappt mit kurzer Zeile, nur die angetippte zeigt alles. S.para.offen = Nummer der offenen Übung.
  const offenBleibt = (tun) => { const o = v.uebungen[S.para.offen]; tun(); const j = v.uebungen.indexOf(o); S.para.offen = j < 0 ? null : j; merkeAnsicht(); aend(); render(); };
  const kurz = (x) => { const e = standardBereich(x.u).einheit, ber = [...new Set([x.ziel, x.bis].filter((n) => n != null))].join("–"), n = x.saetze || 3;
    return [ber ? n + " × " + ber + (e === "s" ? " s" : e === "min" ? " min" : "") : n + (n === 1 ? " Satz" : " Sätze"),
      e === "min" ? null : pausenText(x) ? "Pause je Satz" : "Pause " + uhr(pauseVon(x)),
      dropVon(x).length ? "mit Dropsatz" : null,
      x.aw == null ? null : x.aw ? "Aufwärmen " + x.aw : "ohne Aufwärmen"].filter(Boolean); };
  const klappen = (knopfEl, i) => {
    const vor = knopfEl.getBoundingClientRect().top;
    S.para.offen = S.para.offen === i ? null : i; merkeAnsicht(); render();
    const neu = document.querySelector('[data-k="v-auf-' + i + '"]'), karte = neu.closest(".vorlage-karte");
    window.scrollBy(0, neu.getBoundingClientRect().top - vor); // die angetippte Zeile bleibt, wo sie war, auch wenn darüber eine zuklappt
    if (S.para.offen === i) { const u = document.querySelector(".unten"), r = karte.getBoundingClientRect(), fehlt = r.bottom + 8 - (u ? u.getBoundingClientRect().top : innerHeight);
      if (fehlt > 0) window.scrollBy(0, Math.min(fehlt, r.top - 8)); } // unten verdeckt: so weit nachschieben, wie der Name sichtbar bleibt
    neu.focus({ preventScroll: true });
  };
  const editor = [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck(S.para.zurueck || "training") }, ic("links"), S.para.zurueck === "meinplan" ? "Mein Plan" : "Training"),
      titelFeld("vorlage-name", "Name der Vorlage", nameZeigen(v.name), (w) => { v.name = w || "Vorlage"; aend(); }),
      ordnerFeld(v, aend)), // ab 3.120
    vorlageNotizTeil(v, aend), // ab 3.182
    v.uebungen.length ? v.uebungen.map((x, i) => { const offen = S.para.offen === i, verbunden = i < v.uebungen.length - 1 && x.ss && v.uebungen[i + 1].ss === x.ss, name = uebung(x.u).name;
      return h("article", { class: "karte stapel eng vorlage-karte" + (offen ? " offen" : ""), "data-sort": "vorlage" },
      h("div", { class: "zeile" }, griff("vorlage", i, (von, zu) => offenBleibt(() => umstellen(v.uebungen, von, zu)), name),
        h("h3", { class: "dehn" }, h("button", { type: "button", class: "v-auf", "data-k": "v-auf-" + i, "aria-expanded": offen ? "true" : "false", onclick: (e) => klappen(e.currentTarget, i) },
          h("span", { class: "dehn stapel eng" }, h("span", { class: "v-name" }, name, ic("rechts")),
            offen ? null : h("span", { class: "klein leise v-kurz", "data-k": "v-kurz-" + i }, kurz(x).map((t, j) => [j ? " · " : "", h("span", null, t)])),
            !offen && verbunden ? h("span", { class: "klein v-ss" }, "Supersatz mit der nächsten Übung") : null))),
        h("button", { type: "button", class: "text-knopf klein", "data-k": "v-hoch-" + i, "aria-label": "Nach oben", disabled: i === 0, onclick: () => offenBleibt(() => { [v.uebungen[i - 1], v.uebungen[i]] = [v.uebungen[i], v.uebungen[i - 1]]; }) }, ic("hoch")),
        h("button", { type: "button", class: "text-knopf klein rot", "data-k": "v-weg-" + i, "aria-label": "Entfernen", onclick: () => { vorlageMerken(v, uebung(x.u).name + " entfernt."); offenBleibt(() => { v.uebungen.splice(i, 1); ssAufraeumen(v.uebungen); }); } }, ic("x"))),
      offen ? [variantenAuswahl(uebung(x.u), (id) => { x.u = id; aend(); render(); }, "v-varianten-" + i),
      h("div", { class: "vorlage-werte" },
        h("div", { class: "feld" }, h("span", { class: "klein leise" }, "Sätze"), saetzeWahl(x, i)),
        h("div", { class: "feld" }, h("span", { class: "klein leise" }, einheitKurz(x)), h("div", { class: "bereich" }, zahlFeld(x, "ziel", einheitKurz(x) + " von", 1, 300), h("span", { class: "leise" }, "–"), zahlFeld(x, "bis", "bis", 1, 300))),
        h("label", { class: "feld" }, h("span", { class: "klein leise" }, "Pause"), pauseWahl(x, i)),
        h("label", { class: "feld" }, h("span", { class: "klein leise" }, "Aufwärmen"), aufwaermWahl(x, i))), // ab 3.112
      pausenText(x) ? h("p", { class: "klein leise", "data-k": "v-satzpausen-" + i }, "Eigene Pause: " + pausenText(x)) : null, // ab 3.158
      dropVon(x).length ? h("p", { class: "klein leise", "data-k": "v-drop-" + i }, "Dropsatz: " + dropVon(x).map((k) => "Satz " + (k + 1)).join(", ")) : null, // ab 3.232
      i < v.uebungen.length - 1 ? h("button", { type: "button", class: "text-knopf klein ss-knopf", "data-k": "v-ss-" + i, "aria-pressed": verbunden ? "true" : "false",
        onclick: () => { supersatzUmschalten(v.uebungen, i); aend(); render(); } }, verbunden ? "Supersatz mit der nächsten Übung ✓" : "Supersatz mit der nächsten Übung") : null] : null); }) : leer("Noch keine Übungen in dieser Vorlage."),
    breit() ? null : knopf([ic("plus"), "Übung hinzufügen"], () => { S.dialog = { art: "wahl", fuer: v.id, gew: [] }; render(); }, "v-uebung-dazu", "zweit breit"), // am großen Bildschirm steht die Sammlung daneben
    knopf("Fertig", () => zeige("training"), "v-fertig", "haupt breit"),
    knopf("Vorlage duplizieren", () => vorlageDuplizieren(v), "v-duplizieren", "zweit breit"), // ab 3.117
    v.uebungen.length ? knopf([ic("teilen"), "Als Link teilen"], () => teilenOeffnen("v", v.name, [v]), "v-teilen", "zweit breit") : null, // ab 3.157
    sicherKnopf("Vorlage löschen", () => { wegMitRueck("vorlagen", v.id, {}, "Vorlage gelöscht.", () => zeige("vorlage", { id: v.id })); sichern(); zeige("training"); }, "v-loeschen", "text-knopf rot breit", "v-" + v.id)];
  return breit() ? vorlageBreit(v, editor) : editor;
}

/* Einstellungen. Ab 3.148 (Fabian: „zu voll, man findet nichts“): eine kurze Übersicht, jeder Bereich ist eine eigene Seite (S.para.teil). */
function einstBereiche() {
  const E = S.db.einst, plan = aktiverPlan();
  // ab 3.279 (Umbau Schritt 8): eine Zeile je Bereich, rechts nur ein kurzer Wert
  return [
    ["training", "Training", E.pauseAuto !== false ? "Pause automatisch" : "Pause " + uhr(E.pause)],
    ["gewichte", "Gewichte und Hanteln", kgText(E.stange ?? 20) + " kg"],
    ["aussehen", "Sprache und Aussehen", E.sprache === "en" ? "English" : "Deutsch"],
    ["plan", "Plan und Kalender", plan ? plan.name : "Kein Plan"],
    ["anzeige", "Karten und Zusatzfunktionen", ""],
    ["daten", "Daten", ""],
    karteAus("health") ? null : ["health", "Apple Health", ""],
    handyMoeglich() ? ["handy", zwei("Auf den Home-Bildschirm", "Add to Home Screen"), ""] : null,
    ["recht", "Datenschutz und Regeln", ""]].filter(Boolean);
}
function einstSeite(teil) {
  const E = S.db.einst;
  const setz = (k, w) => { E[k] = w; E.t = jetzt(); sichern(); render(); };
  const karte = (titel, ...inhalt) => h("section", { class: "karte stapel" }, titel ? h("h2", null, titel) : null, inhalt);
  const wahl = (titel, pre, werte, ist, klick, text) => [h("p", { class: "klein leise" }, titel),
    h("div", { class: "segment", role: "group", "aria-label": titel }, werte.map((w) => h("button", { type: "button", "data-k": pre + "-" + w, "aria-pressed": ist === w ? "true" : "false", onclick: () => klick(w) }, text(w))))];
  const schalter = (k, titel, hilfe, an, klick) => h("label", { class: "schalter" }, h("span", { class: "dehn stapel eng" }, h("span", null, titel), hilfe ? h("span", { class: "mini leise" }, hilfe) : null),
    h("input", { type: "checkbox", role: "switch", switch: "", "data-k": k, checked: an, onchange: (e) => klick(e.target.checked) }));
  if (teil === "training") return [
    karte("Pause", schalter("pause-auto", "Je Übung automatisch", "1:15 bis 2:30, je nach Übung", E.pauseAuto !== false, (x) => setz("pauseAuto", x)),
      wahl(E.pauseAuto !== false ? "Pause für eigene Übungen" : "Pause nach jedem Satz", "pause", [60, 90, 120, 180], E.pause, (w) => setz("pause", w), uhr),
      h("p", { class: "mini leise" }, "Hat eine Übung in deiner Vorlage oder deinem Plan eine eigene Pause, gilt diese."), // ab 3.199
      h("button", { type: "button", class: "knopf zweit breit", "data-k": "zu-pausen", onclick: () => zeige("studien", { thema: "pausen" }) }, ic("buch"), "Was Studien zu Satzpausen sagen")),
    karte("Beim Training",
      schalter("aufwaerm-auto", "Aufwärmsätze automatisch", "Vor großen Grundübungen wie Bankdrücken", E.aufwaermAuto !== false, (x) => setz("aufwaermAuto", x)),
      schalter("reserve-schalter", "Nach jedem Satz nach der Reserve fragen", "Wie viele Wiederholungen noch gegangen wären", E.reserve !== false, (x) => setz("reserve", x)),
      schalter("wach-schalter", "Bildschirm anlassen", "Sonst kommt der Pausenton am iPhone erst beim Entsperren", E.wach !== false, (x) => setz("wach", x)),
      schalter("plus-minus", "Plus- und Minus-Knöpfe", "Unter dem Gewicht, ein Gewichtssprung je Tippen", !!E.plusMinus, (x) => setz("plusMinus", x))),
    karte("Leichte Woche", // ab 3.241 jederzeit von Hand, der Vorschlag kommt nur noch bei Stillstand
      h("p", { class: "klein leise" }, "7 Tage halbe Sätze und etwa 10 Prozent weniger Gewicht. Das Kraftbuch schlägt sie vor, wenn mehrere Übungen stillstehen."),
      leichteWoche() ? knopf("Leichte Woche beenden", leichtBeenden, "einst-leicht-ende", "zweit") : knopf("Leichte Woche starten", leichtStarten, "einst-leicht", "zweit")),
    karte("Bewegtes Gewicht", // ab 3.171
      schalter("alt-je", "Ältere Trainings gleich zählen", "Beide Hanteln und Seiten. Ausschalten, wenn du früher die Summe eingetragen hast.", E.altJe !== false, (x) => setz("altJe", x)))];
  if (teil === "gewichte") return [
    karte("Stangen", // ab 3.165 frei eintragbar, Multipresse eigens
      stangenFeld("Langhantel", "stange", E.stange ?? 20, 20, "kg", (n) => (E.stange = n ?? 20)),
      stangenFeld("SZ-Stange", "sz-stange", E.szStange ?? 10, 10, "kg", (n) => (E.szStange = n ?? 10)),
      stangenFeld("Multipresse", "sm-stange", E.smStange, E.stange ?? 20, "kg", (n) => { if (n == null) delete E.smStange; else E.smStange = n; }),
      h("p", { class: "mini leise" }, "Ohne Angabe rechnet die Multipresse wie die Langhantel. Wiegt sie in einem Gym anders: im Training auf die drei Punkte der Übung tippen.")),
    karte("Dein Gym", h("p", { class: "klein leise" }, "Hantelscheiben"),
      h("div", { class: "chips umbruch", role: "group", "aria-label": "Hantelscheiben" }, [25, 20, 15, 10, 5, 2.5, 1.25].map((p) => { const an = (E.scheiben || []).includes(p);
        return h("button", { type: "button", "data-k": "scheibe-" + p, "aria-pressed": an ? "true" : "false", onclick: () => setz("scheiben", an ? E.scheiben.filter((y) => y !== p) : [...(E.scheiben || []), p].sort((a, b) => b - a)) }, kgText(p) + " kg"); })),
      wahl("Kurzhantel-Schritte", "khschritt", [1, 2, 2.5], E.khSchritt || 2.5, (w) => setz("khSchritt", w), (w) => kgText(w) + " kg"),
      wahl("Sprung bei Maschinen und Kabel", "schritt", [1.25, 2.5, 5], E.schritt, (w) => setz("schritt", w), (w) => kgText(w) + " kg"))];
  if (teil === "handy") return handySchritte();
  if (teil === "aussehen") return [karte(null,
    h("div", { class: "segment", role: "group", "aria-label": "Sprache", translate: "no" }, [["de", "Deutsch"], ["en", "English"]].map(([w, t]) => h("button", { type: "button", "data-k": "sprache-" + w, "aria-pressed": (E.sprache || "de") === w ? "true" : "false", onclick: () => { document.documentElement.lang = w; setz("sprache", w); } }, t))),
    h("p", { class: "klein leise" }, "Design"), designWahl(E, setz), // ab 3.261 (Fabian)
    h("p", { class: "klein leise" }, "Farbe"),
    h("div", { class: "farb-wahl", role: "group", "aria-label": "Farbe" }, farbListe().map(([w, t, f], i) => h("button", { type: "button", "data-k": "farbe-" + w, title: t, "aria-label": t, "aria-pressed": (E[farbSchluessel()] ? E[farbSchluessel()] === w : !i) ? "true" : "false", style: "--f:" + f, onclick: () => setz(farbSchluessel(), w) }))),
    wahl("Erscheinungsbild", "modus", ["auto", "hell", "dunkel"], E.modus || "auto", (w) => setz("modus", w), (w) => ({ auto: "Automatisch", hell: "Hell", dunkel: "Dunkel" })[w]),
    wahl("Notizen", "notizStil", ["klassisch", "zettel"], E.notizStil || "klassisch", (w) => setz("notizStil", w), (w) => ({ klassisch: "Schlicht", zettel: "Klebezettel" })[w]))]; // ab 3.249 (Fabian)
  if (teil === "plan") return [
    karte("Trainingsplan", aktiverPlan() ? [h("p", null, h("strong", null, aktiverPlan().name), h("span", { class: "leise" }, ", " + aktiverPlan().tage.length + " Trainingstage im Wechsel")),
      h("div", { class: "zeile umbruch" }, knopf("Neuen Plan erstellen", () => zeige("plan"), "plan-neu", "klein zweit"), sicherKnopf("Plan beenden", planBeenden, "plan-beenden", "klein zweit rot-text", "plan", "Wirklich beenden?"))]
      : [h("p", { class: "leise klein" }, "Noch kein Plan. Er richtet sich nach deinen Trainingstagen und deiner Zeit, auch nur mit Kurzhanteln."), h("div", null, knopf("Plan erstellen", () => zeige("plan"), "plan-mehr", "klein haupt"))]),
    kalenderTeil()]; // ab 3.55
  if (teil === "anzeige") return [laufenEinstellungTeil(), kartenWahlTeil()]; // ab 3.124, ab 3.67
  if (teil === "daten") return [
    karte("Sicherung als Datei", h("p", { class: "klein leise" }, "Alles in einer Datei. Laden fügt sie zu dem hinzu, was hier schon ist, und löscht nichts."),
      h("div", { class: "zeile" }, knopf("Sicherung speichern", sicherungSpeichern, "export", "klein zweit"),
        h("label", { class: "knopf klein zweit", "data-k": "import" }, "Sicherung laden", h("input", { type: "file", accept: "application/json,.json", hidden: true, onchange: (e) => sicherungLaden(e.target.files[0]) }))),
      sicherungErgebnis()),
    importTeil(), // ab 3.74
    karte("Als Tabelle exportieren", h("p", { class: "klein leise" }, "Alle Sätze als CSV für Excel, Numbers oder Google Tabellen."), // ab 3.40
      h("div", { class: "zeile" }, knopf("Tabelle speichern", tabelleSpeichern, "export-csv", "klein zweit"))),
    kiTextTeil()]; // ab 3.73
  if (teil === "health") return [healthMehrKarte()]; // ab 3.115
  if (teil === "recht") return [schutzTeil(), // ab 3.147
    karte("Freunde", schalter("freunde-schalter", "Freunde sehen meinen Wochenstand", "Trainings, Sätze, neue Rekorde", E.freundeSicht !== false, (x) => { setz("freundeSicht", x); gymVeroeffentlichen(); }))];
  return [];
}
function viewMehr() {
  const bereiche = einstBereiche(), offen = bereiche.find((b) => b[0] === S.para.teil);
  if (offen) return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("mehr", {}) }, ic("links"), "Einstellungen"), h("h1", null, offen[1])), einstSeite(offen[0])];
  const syncText = { aus: "", laeuft: "Gleicht ab …", ok: "Gesichert", fehler: "Abgleich gerade nicht möglich, alles bleibt auf diesem Gerät." }[S.sync] || "";
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("profil") }, ic("links"), "Profil"), h("h1", null, "Einstellungen")),
    h("div", { class: "stapel eng" }, h("section", { class: "gruppe" }, h("div", { class: "gr-zeile konto-zeile" },
        h("span", { class: "dehn", translate: S.nutzer ? "no" : null }, S.nutzer ? S.nutzer.displayName || S.nutzer.email || "Angemeldet" : "Sichern mit Google"),
        S.nutzer ? knopf("Abmelden", abmelden, "abmelden", "klein zweit") : knopf("Anmelden", anmelden, "anmelden", "klein haupt"))),
      S.nutzer ? h("p", { class: "klein leise gruppe-fuss", "data-k": "sync" }, syncText) : h("p", { class: "klein leise gruppe-fuss" }, "Deine Trainings sind nur auf diesem Gerät."),
      S.nutzer ? null : h("div", { class: "gruppe-fuss" }, anmeldeHinweis(), S.fehler ? h("p", { class: "fehler klein" }, S.fehler) : null)),
    uebernahmeKarte(),
    h("nav", { class: "gruppe einst-liste", "aria-label": "Bereiche der Einstellungen" }, bereiche.map(([k, t, stand]) => h("button", { type: "button", class: "gr-zeile einst-zeile", "data-k": "einst-" + k, onclick: () => zeige("mehr", { teil: k }) },
      h("span", { class: "dehn" }, t), stand ? h("span", { class: "gr-wert" }, stand) : null, ic("rechts")))),
    knopf(S.neueVersion ? "Version " + S.neueVersion + " laden" : "Nach Update suchen", () => (S.neueVersion ? updateLaden() : updatePruefen("knopf")), "update-knopf", (S.neueVersion ? "haupt" : "zweit") + " breit"),
    h("p", { class: "klein leise mitte" }, "Kraftbuch · Version " + VERSION + " · Exercise data by ", h("a", { href: "https://repdb.co", target: "_blank", rel: "noopener", "data-k": "repdb" }, "RepDB (repdb.co)"))];
}
/* Studien: Metaanalysen zu Kraft und Muskelaufbau (studien/studien.json, wöchentlich ergänzt) */
function studienLaden() {
  if (S.studien) return;
  S.studien = "laedt";
  fetch("studien.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { S.studien = d && Array.isArray(d.eintraege) ? d : "fehler"; }, () => { S.studien = "fehler"; })
    .then(() => { if (S.ansicht === "studien") render(); });
}
/* ab 3.210 (Fabians Dauerauftrag): je Thema ein Satz, was man tun soll. Von Hand geschrieben und so vorsichtig, dass er auch mit neu
   dazukommenden Studien stimmt; passt zu den Vorschlägen der App (Pausen, Reserve, Sätze). Beim Ändern der Themenlage hier mitziehen. */
const STUDIEN_TIPPS = {
  volumen: "Mach je Übung mehrere Sätze. Mehr Sätze pro Woche bringen mehr, jeder weitere aber etwas weniger.",
  frequenz: "Trainiere so oft, wie es in deinen Alltag passt. Wichtiger ist, wie viele Sätze in der Woche zusammenkommen.",
  last: "Für Muskeln gehen leichte und schwere Gewichte, wenn du nah ans Limit gehst. Für Maximalkraft nimm schwere.",
  versagen: "Geh nah ans Limit. Bis gar keine Wiederholung mehr geht, musst du aber nicht.",
  pausen: "Mach zwischen den Sätzen mindestens eine Minute Pause. Länger ist in Ordnung, bringt für die Muskeln aber kaum mehr.",
  bewegung: "Nutze den ganzen Bewegungsweg, vor allem bei Beinübungen.",
  tempo: "Ein bestimmtes Tempo brauchst du nicht. Absichtlich sehr langsam zu heben, lohnt sich nicht.",
  uebungen: "Nimm, was dir liegt: Freie Gewichte und Maschinen bringen ähnlich viel Kraft und Muskeln.",
  programm: "Mach die Übung zuerst, bei der du am meisten stärker werden willst.",
  protein: "Iss über den Tag genug Eiweiß, etwa 1,6 g je Kilogramm Körpergewicht. Die Uhrzeit ist weniger wichtig.",
  supplemente: "Nötig ist nichts. Wenn du etwas nehmen willst: Kreatin ist am besten belegt und hilft ein wenig.",
  ernaehrung: "Iss so, wie es zu deinem Alltag passt, auch Intervallfasten geht. Vor langen Einheiten helfen Kohlenhydrate.",
  ausdauer: "Ausdauer und Kraft vertragen sich. Mach das Krafttraining zuerst und leg harte Läufe nicht direkt danach.",
  erholung: "Schlaf genug, sonst bist du schwächer. Eisbäder direkt nach dem Training besser nicht regelmäßig.",
  personen: "Krafttraining lohnt sich in jedem Alter, für Frauen und für Männer.",
  sonstiges: "Randthemen zum Nachlesen. An deinem Training musst du hier nichts ändern.",
};
const studienTipp = (id) => STUDIEN_TIPPS[id] ? h("p", { class: "studien-tipp", "data-k": "tipp-" + id }, h("strong", null, "Was du tun sollst: "), h("span", null, STUDIEN_TIPPS[id])) : null;
const istNeu = (e) => !e.kern && e.aufgenommen && jetzt() - Date.parse(e.aufgenommen) < 45 * 86400000;
function viewStudien() {
  studienLaden();
  const D = S.studien, P = S.para;
  const kopf = h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("profil") }, ic("links"), "Profil"), h("h1", null, "Studien"), h("p", { class: "leise" }, "Metaanalysen zu Kraft und Muskelaufbau, kurz erklärt."));
  if (D === "laedt") return [kopf, leer("Studien werden geladen …")];
  if (D === "fehler") return [kopf, leer("Die Studien lassen sich gerade nicht laden. Ohne Internet gibt es sie erst, nachdem du sie einmal online geöffnet hast."), knopf("Nochmal versuchen", () => { S.studien = null; render(); }, "studien-nochmal", "zweit breit")];
  const namen = Object.fromEntries(D.themen || []), alle = D.eintraege;
  if (!alle.length) return [kopf, leer("Die Zusammenfassungen entstehen gerade. Schau später wieder vorbei.")];
  const liste = h("div", { class: "stapel", "data-k": "studien-liste" });
  const fuellen = () => {
    const s = (P.suche || "").trim().toLowerCase(), t = P.thema || null;
    const treffer = alle.filter((e) => (!t || e.thema === t) && (!s || [e.kurz, e.ergebnis, e.praxis, e.titel, e.autoren, namen[e.thema]].join(" ").toLowerCase().includes(s)));
    if (!treffer.length) return liste.replaceChildren(leer("Keine Studie passt zu deiner Suche."));
    // ab 3.210: Themen in fester Reihenfolge, je Thema erst die wichtigen Arbeiten, dann die neuesten (kein eigener Block „Neu“ mehr ganz oben)
    const wichtig = (l) => [...l].sort((a, b) => !!b.kern - !!a.kern || b.jahr - a.jahr);
    const gruppen = s ? [[null, treffer]] : (D.themen || []).map(([id]) => [id, wichtig(treffer.filter((e) => e.thema === id))]).filter(([, l]) => l.length);
    // ab 3.218: unter „Alle“ je Thema nur die zwei wichtigsten, der Rest hinter einem Knopf (Suche und Thema zeigen alles)
    const kurz = (id, l) => !t && id && l.length > 3 && !(P.auf || []).includes(id) && !l.slice(2).some((e) => e.pmid === P.zeig);
    liste.replaceChildren(...gruppen.map(([id, l]) => [id && !t ? h("h2", { class: "monat" }, namen[id] || id) : null, id ? studienTipp(id) : null, (kurz(id, l) ? l.slice(0, 2) : l).map((e) => studieKarte(e, namen)),
      kurz(id, l) ? h("button", { type: "button", class: "knopf zweit breit", "data-k": "studien-alle-" + id, onclick: () => { P.auf = [...(P.auf || []), id]; merkeAnsicht(); fuellen(); } }, "Alle " + l.length + " zeigen") : null]).flat(Infinity).filter(Boolean));
  };
  fuellen();
  const themen = (D.themen || []).filter(([id]) => alle.some((e) => e.thema === id));
  return [kopf,
    h("input", { class: "suche", type: "search", "data-k": "studien-suche", "aria-label": "Studien durchsuchen", placeholder: "Suchen, z. B. Kreatin", value: P.suche || "", oninput: (e) => { P.suche = e.target.value; fuellen(); } }),
    h("div", { class: "chips", role: "group", "aria-label": "Thema" }, [["", "Alle"], ...themen].map(([id, name]) => h("button", { type: "button", "data-k": "thema-" + (id || "alle"), "aria-pressed": (P.thema || "") === id ? "true" : "false",
      onclick: (e) => { P.thema = id || null; for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false"); fuellen(); } }, name))),
    liste,
    h("p", { class: "klein leise mitte" }, alle.length + " Übersichtsarbeiten. Zusammengefasst von einer kostenlosen KI, jede Zahl von einer zweiten KI gegen den Abstract geprüft. Im Zweifel gilt die Originalarbeit.")];
}
// Frag die Studien (ab 3.17, Fabian: „eine KI bei Studien, die man Sachen für sein Workout fragen kann, zum Beispiel was ist optimaler“).
// Die eigene KI des Kraftbuchs (ab 3.18, ki/kern.mjs) stützt sich auf die Studien (ab 3.174 sonst auf allgemeines Trainingswissen, unter der Antwort gesagt) und nennt sie ab 3.19 beim Namen („Schoenfeld u. a. 2019“). Die letzten Fragen gehen als Verlauf mit.
S.kiFragen = [];
async function studienFragen(frage) {
  frage = String(frage || "").trim(); if (!S.nutzer || frage.length < 3 || S.kiFrageLaeuft) return;
  if (!S.db.einst.kiOk) { S.kiFrageText = frage; return kiDarf(() => studienFragen(frage)); } // ab 3.147
  S.kiFrageLaeuft = frage; S.kiFrageText = ""; S.kiFrageFehler = null; render();
  try {
    const token = await S.nutzer.getIdToken();
    const r = await fetch(KI_URL, { signal: kiFrist(), method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ was: "studienfrage", frage, verlauf: S.kiFragen.slice(-3).map((x) => ({ frage: x.frage, antwort: x.erg.antwort })), sprache: S.db.einst.sprache === "en" ? "en" : "de" }) });
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) throw { meldung: (j && j.meldung) || "Die KI ist gerade nicht erreichbar." };
    S.kiFragen.push({ frage, erg: j });
  } catch (e) { S.kiFrageFehler = (e && e.meldung) || "Keine Verbindung zur KI. Bist du online?"; S.kiFrageText = frage; }
  S.kiFrageLaeuft = false; render();
}
// Ab 3.20 (Fabian: „cleaneres Popout von der KI auf dem iPhone“): wie ein Chat. Oben Titel und Schließen, in der Mitte Fragen und Antworten
// als Blasen, unten das Eingabefeld mit rundem Senden-Knopf (bleibt über der Tastatur). Studien aus der PubMed-Suche sind markiert.
function studienFrageTeil() {
  const feld = h("textarea", { class: "ki-eingabe", rows: 1, "data-k": "studien-frage", enterkeyhint: "send", placeholder: S.kiFragen.length ? "Noch eine Frage …" : "Frag etwas zum Training",
    oninput: (e) => { S.kiFrageText = e.target.value; e.target.style.height = "auto"; e.target.style.height = Math.min(120, e.target.scrollHeight) + "px"; },
    onkeydown: (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); studienFragen(feld.value); } } }); // ab 3.130 auch am Handy: die Taste heißt „Senden“
  feld.value = S.kiFrageText || "";
  const beleg = (s) => h("div", { class: "ki-beleg" }, h("span", { class: "dehn", translate: "no" }, s.name ? h("span", { class: "fett" }, s.name) : null, s.web ? h("span", { class: "ki-netz" }, "PubMed-Suche") : null, h("br"), h("span", { class: "leise" }, s.titel)),
    s.web && s.pmid ? h("a", { class: "text-knopf klein", href: "https://pubmed.ncbi.nlm.nih.gov/" + s.pmid + "/", target: "_blank", rel: "noopener" }, "Öffnen")
      : s.pmid ? h("button", { type: "button", class: "text-knopf klein", onclick: () => { zeige("studien", { zeig: s.pmid }); setTimeout(() => { const el = document.querySelector('[data-k="studie-' + s.pmid + '"]'); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }, 60); } }, "Ansehen")
      : s.doi ? h("a", { class: "text-knopf klein", href: "https://doi.org/" + s.doi, target: "_blank", rel: "noopener" }, "Öffnen") : null);
  const verlauf = h("div", { class: "ki-verlauf", "data-k": "ki-verlauf" },
    !S.kiFragen.length ? h("div", { class: "ki-leer" }, h("div", { class: "ki-leer-symbol" }, ic("funken")), h("p", { class: "fett" }, "Frag die Studien"),
      h("p", { class: "klein leise" }, "Die KI antwortet mit den Studien im Kraftbuch und nennt sie beim Namen. Gibt es dazu keine, sucht sie in PubMed oder antwortet aus allgemeinem Trainingswissen und sagt das dazu."),
      h("div", { class: "ki-vorschlaege" }, ["8 oder 15 Wiederholungen?", "Wie lange Pause zwischen Sätzen?", "Bringt Kreatin etwas?"].map((t) => h("button", { type: "button", class: "ki-chip", onclick: () => { S.kiFrageText = t; studienFragen(t); } }, t)))) : null,
    S.kiFragen.map((x, i) => [h("div", { class: "ki-blase ich", translate: "no" }, x.frage),
      h("div", { class: "ki-blase ki", "data-k": "studien-antwort-" + i }, h("p", { translate: "no" }, x.erg.antwort),
        (x.erg.studien || []).length ? h("div", { class: "ki-belege" }, x.erg.studien.map(beleg)) : null,
        x.erg.wissen || x.erg.nichts ? h("p", { class: "ki-herkunft mini leise", "data-k": "ki-herkunft" }, [x.erg.nichts ? "In PubMed nichts Passendes gefunden." : null,
          x.erg.wissen ? ((x.erg.studien || []).length ? "Zum Teil allgemeines Trainingswissen, nicht aus einer Studie." : "Allgemeines Trainingswissen, keine Studie.") : null].filter(Boolean).join(" ")) : null)]),
    S.kiFrageLaeuft ? h("div", { class: "ki-blase ich", translate: "no" }, S.kiFrageLaeuft) : null,
    S.kiFrageLaeuft ? h("div", { class: "ki-blase ki laedt-punkte", "aria-label": "Die KI liest die Studien" }, h("i"), h("i"), h("i")) : null,
    S.kiFrageFehler ? h("p", { class: "fehler klein", role: "status", "data-k": "studien-ki-fehler" }, S.kiFrageFehler) : null,
    S.kiFragen.length ? h("p", { class: "mini leise mitte" }, "Ersetzt keine Trainerin und keinen Trainer. Bei Schmerzen ärztlich abklären lassen.") : null);
  setTimeout(() => { verlauf.scrollTop = verlauf.scrollHeight; });
  return h("section", { class: "ki-chat", "data-k": "studien-ki" },
    h("div", { class: "ki-kopf" }, h("span", { class: "griff-strich", "aria-hidden": "true" }), h("h2", { class: "dehn" }, ic("funken"), " KI"),
      S.kiFragen.length ? h("button", { type: "button", class: "text-knopf klein", "data-k": "ki-neu", onclick: () => { S.kiFragen = []; S.kiFrageFehler = null; render(); } }, "Neu") : null,
      h("button", { type: "button", class: "rund-x", "data-k": "dialog-zu", "aria-label": "Schließen", onclick: () => { S.dialog = null; render(); } }, ic("x"))),
    verlauf,
    !S.nutzer ? h("p", { class: "klein ki-anmelden", "data-k": "studien-ki-anmelden" }, "Dafür musst du angemeldet sein (im Profil anmelden).")
      : h("form", { class: "ki-fuss", onsubmit: (e) => { e.preventDefault(); studienFragen(feld.value); } }, feld,
        h("button", { type: "submit", class: "ki-senden" + (S.kiFrageLaeuft ? " laedt" : ""), "data-k": "studien-fragen", "aria-label": "Senden", disabled: !!S.kiFrageLaeuft }, ic("senden"))));
}
// Übungsbild mit weichem Übergang zwischen Start und Ende, ab 3.20 mit Regler zum selbst Durchgehen
const VIDEOS = []; // wird beim Bauen mit den Dateien aus media gefüllt (bauen.py)
function clipTeil(u) {
  if (VIDEOS.includes(u.id)) { // echtes Video (Gemini, Schleife), ab 3.27 für jede Übung mit Datei media/<Kennung>.mp4
    const v = h("video", { src: "media/" + u.id + ".mp4", muted: true, loop: true, playsinline: true, preload: "auto", "aria-label": u.name + ", Bewegung als Video" });
    v.muted = true; v.setAttribute("playsinline", ""); const standbild = bildVon(u.id); if (standbild) v.poster = standbild[2]; // ab 3.228: ohne Netz blieb hier eine leere Fläche
    v.addEventListener("error", () => { const fig = v.closest("figure"); if (fig && !fig.querySelector(".ohne-netz")) { fig.querySelectorAll("figcaption").forEach((x) => x.remove()); fig.append(h("figcaption", { class: "klein ohne-netz" }, "Das Video kommt, sobald du Netz hast.")); } });
    if (!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { v.autoplay = true; let zuSehen = true, angehalten = false;
      v.addEventListener("canplay", () => { if (zuSehen) v.play().catch(() => {}); }, { once: true });
      // ab 3.226 (Akku): aus dem Bild gescrollt hält das Video an, vorher lief es unsichtbar weiter
      if (window.IntersectionObserver) new IntersectionObserver((e) => { zuSehen = e[e.length - 1].isIntersecting;
        if (!zuSehen && !v.paused) { v.pause(); angehalten = true; } else if (zuSehen && angehalten) { angehalten = false; v.play().catch(() => {}); } }).observe(v); }
    const tipp = ls.get("kb-video-tipp") ? null : h("figcaption", { class: "klein" }, "Tippen zum Anhalten"); // ab 3.218: nur bis zum ersten Antippen
    return h("figure", { class: "clip video", "data-k": "clip", onclick: () => { v.paused ? v.play().catch(() => {}) : v.pause(); if (tipp) { tipp.remove(); ls.set("kb-video-tipp", 1); } } }, h("div", { class: "clip-bild" }, v), tipp);
  }
  const zwei = BILDER[u.id] !== 1, fig = h("figure", { class: "clip", "data-k": "clip" }, h("div", { class: "clip-bild" }, h("img", { src: bildVon(u.id)[0], alt: u.name + ", Startposition" }), zwei ? h("img", { src: bildVon(u.id)[1], alt: u.name + ", Endposition" }) : null),
    h("figcaption", { class: "klein" }, zwei ? "Start und Ende der Bewegung" : "So sieht die Übung aus"));
  // ab 3.228: Nie geöffnet und kein Netz: statt zweier kaputter Bilder das kleine, vorgeladene Bild
  const klein = bildVon(u.id)[2];
  for (const img of fig.querySelectorAll("img")) img.addEventListener("error", () => { if (fig.querySelector(".ohne-netz")) return; fig.replaceChildren(h("div", { class: "clip-bild" }, h("img", { src: klein, alt: u.name })), h("figcaption", { class: "klein ohne-netz" }, "Das große Bild kommt, sobald du Netz hast.")); });
  return fig;
}
function studieKarte(e, namen) {
  // Englisch (ab 3.17, Fabian: „wenn die App auf Englisch gestellt ist, ist der Bereich für dein Training bei den Studien trotzdem auf Deutsch“): e.en kommt aus der Studien-Automatik
  if (S.db.einst.sprache === "en" && e.en && e.en.kurz) e = { ...e, ...e.en };
  const mehr = h("div", { class: "stapel", hidden: true, "data-k": "studie-text-" + e.pmid },
    h("p", { translate: e.en ? "no" : null }, e.ergebnis),
    h("p", { class: "praxis" }, h("strong", null, "Für dein Training: "), h("span", { translate: e.en ? "no" : null }, e.praxis)),
    e.grenzen ? h("p", { class: "klein leise" }, h("strong", null, "Grenzen: "), h("span", { translate: e.en ? "no" : null }, e.grenzen)) : null,
    h("p", { class: "klein leise" }, "Originaltitel: " + e.titel),
    h("div", { class: "zeile umbruch" }, h("a", { class: "knopf klein zweit", href: "https://pubmed.ncbi.nlm.nih.gov/" + e.pmid + "/", target: "_blank", rel: "noopener" }, "In PubMed ansehen"),
      e.doi ? h("a", { class: "knopf klein zweit", href: "https://doi.org/" + e.doi, target: "_blank", rel: "noopener" }, "Beim Verlag lesen") : null));
  const auf = h("button", { type: "button", class: "text-knopf links", "data-k": "studie-mehr-" + e.pmid, "aria-expanded": "false", onclick: () => { const zu = mehr.hidden; mehr.hidden = !zu; auf.setAttribute("aria-expanded", zu ? "true" : "false"); auf.textContent = zu ? "Weniger anzeigen" : "Ergebnis und Tipp lesen"; } }, "Ergebnis und Tipp lesen");
  return h("article", { class: "karte studie", "data-k": "studie-" + e.pmid },
    h("div", { class: "zeile" }, h("span", { class: "klein leise dehn" }, [e.art, e.jahr, e.studien ? e.studien + " Studien" : null, e.teilnehmer ? e.teilnehmer.toLocaleString(gebiet()) + " Teilnehmende" : null].filter(Boolean).join(" · ")), istNeu(e) ? h("span", { class: "marke-neu" }, "Neu") : null),
    h("h3", { translate: e.en ? "no" : null }, e.kurz),
    h("p", { class: "klein leise" }, e.autoren + " · " + e.journal),
    mehr, auf);
}
// Änderungen für den Plan in der Zusammenfassung (ab 3.16)
function planAendKarte(D) {
  const A = S.planAend;
  if (A.fertig != null) return h("p", { class: "klein g-gruen fett", "data-k": "pa-fertig" }, ic("haken"), " " + A.fertig + (A.fertig === 1 ? " Änderung" : " Änderungen") + " in " + (A.plan ? "den Plan" : "die Vorlage") + " übernommen.");
  return h("section", { class: "karte stapel eng pa-karte", "data-k": "pa-karte" },
    h("h3", null, "Änderungen für " + (A.plan ? "den Plan" : "die Vorlage")),
    h("p", { class: "klein leise" }, "Du hast anders trainiert als in „" + A.name + "“ geplant: " + A.liste.slice(0, 3).map((a) => a.text + (a.zeigen ? " " + a.zeigen : "")).join(", ") + (A.liste.length > 3 ? " und " + (A.liste.length - 3) + " mehr" : "") + "."),
    knopf("Ansehen und übernehmen", () => { S.dialog = { art: "planaend", zurueck: D }; render(); }, "pa-ansehen", "zweit breit"));
}

// ab 3.211: eine Übung nach dem Training: letztes Mal → heute, darunter was beim nächsten Mal ansteht
function rueckZeile(r, i) {
  const art = r.urteil > 0 ? ["plus", "▲", "besser"] : r.urteil < 0 ? ["minus", "▼", "weniger"] : r.urteil === 0 ? ["leise", "=", "gleich"] : null;
  return h("div", { class: "rueck-zeile stapel eng", "data-k": "rueck-" + i },
    h("div", { class: "zeile" }, h("span", { class: "fett dehn" }, r.name), r.rekord ? h("span", { class: "gold", role: "img", "aria-label": "Neuer Rekord", "data-k": "rueck-rekord-" + i }, ic("pokal")) : null),
    h("p", { class: "klein rueck-satz", "data-k": "rueck-satz-" + i }, art ? h("span", { class: art[0], role: "img", "aria-label": art[2] }, art[1] + " ") : null,
      r.vorher ? h("span", { class: "leise" }, satzKurz(r.uid, r.vorher) + " → ") : null, h("strong", { class: art ? art[0] : null }, satzKurz(r.uid, r.heute)),
      r.vorher ? null : h("span", { class: "leise" }, " · ", h("span", null, r.neuerBereich ? "Neuer Bereich" : "Erstes Mal"))),
    r.kurz ? h("p", { class: "klein", "data-k": "rueck-naechstes-" + i }, r.kurz) : null,
    r.stillstand ? h("p", { class: "klein tipp", "data-k": "stillstand-" + i }, "Seit 3 Trainings kein Fortschritt" + (r.bereich ? " bei " + r.bereich : "") + ". Tipp: eine leichtere Woche mit " + (r.hilfe ? "etwas mehr Hilfe" : "etwa 10 % weniger Gewicht") + ", danach wieder steigern, oder ein paar Wochen einen anderen Wiederholungsbereich.") : null);
}

/* Dialoge */
function dialog() {
  const D = S.dialog, zu = () => { S.dialog = D.zurueck || null; render(); };
  let inhalt;
  if (D.art === "wahl") {
    const liste = h("div", { class: "wahl-liste", "data-k": "wahl-liste" });
    const zeileVon = (u, vor, unter) => { const an = D.gew.includes(u.id);
      return h("button", { type: "button", class: "zeile ue-zeile" + (an ? " an" : ""), "data-k": "wahl-" + (vor || "") + u.id, "aria-pressed": an ? "true" : "false", onclick: () => { if (D.einzeln) { if (D.plan) { planTauschen(D.tag, D.xi, bevorzugteVariante(u.id)); S.dialog = null; } else if (D.fuer === "tr-tausch") { S.dialog = null; trEditTauschen(D.xi, bevorzugteVariante(u.id)); } else tauschWahl(D.xi, bevorzugteVariante(u.id)); return render(); } D.gew = an ? D.gew.filter((x) => x !== u.id) : [...D.gew, u.id]; fuellen(); los.textContent = D.gew.length ? "Hinzufügen (" + D.gew.length + ")" : "Hinzufügen"; } }, daumen(u.id),
        h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, listenName(u)), h("span", { class: "klein leise" }, unter || listenUnter(u))), h("span", { class: "auswahl" }, an ? ic("haken") : null)); };
    const vorab = () => { const e = ersatzTeil(D, zeileVon) /* ab 3.163 */, z = zuletztTeil(D, zeileVon); /* ab 3.77 */ return e.length && !z.length ? [...e, h("p", { class: "wahl-titel klein leise fett" }, "Alle Übungen")] : [...e, ...z]; };
    const fuellen = () => liste.replaceChildren(...vorab(), ...mitMehr(uebungenTreffer(D.suche || "", D.gruppe), (u) => zeileVon(u)), ...uebersetzt([nichtsGefunden(D.suche || "", D.gruppe, () => { D.gruppe = null; render(); }, () => { S.dialog = { art: "neu-uebung", gruppe: D.gruppe || "Brust", geraet: "lh", name: (D.suche || "").trim(), zurueck: D }; render(); }), seltenKnopf(D.suche || "", D.gruppe, () => fuellen())].filter(Boolean)));
    const los = knopf(D.gew.length ? "Hinzufügen (" + D.gew.length + ")" : "Hinzufügen", () => { const ids = D.gew.map(bevorzugteVariante); if (!ids.length) return zu(); if (D.fuer === "training") uebungenDazu(ids); else if (D.fuer === "tr-edit") trEditUebungenDazu(ids); else if (D.fuer === "tr-neu") { S.dialog = null; trNachtragen(ids); return; } else if (D.fuer === "plan") planDazu(D.tag, ids); else vorlageDazu(S.db.vorlagen[D.fuer], ids); S.dialog = null; render(); }, "wahl-los", "haupt breit");
    fuellen();
    inhalt = [h("div", { class: "zeile" }, h("h2", { class: "dehn" }, D.einzeln ? "Übung tauschen" : "Übungen wählen"), h("button", { type: "button", class: "text-knopf", "data-k": "dialog-zu", onclick: zu }, "Abbrechen")),
      h("input", { class: "suche", type: "search", "data-k": "wahl-suche", placeholder: "Übung suchen", value: D.suche || "", oninput: (e) => { D.suche = e.target.value; fuellen(); } }),
      h("div", { class: "chips" }, ["Alle", ...sichtbareGruppen()].map((g) => h("button", { type: "button", "aria-pressed": (D.gruppe || "Alle") === g ? "true" : "false", onclick: (e) => { D.gruppe = g === "Alle" ? null : g; for (const b of e.target.parentNode.children) b.setAttribute("aria-pressed", b === e.target ? "true" : "false"); fuellen(); } }, g))),
      liste, D.einzeln ? null : los];
  } else if (D.art === "varianten") {
    inhalt = variantenTeil(D, zu);
  } else if (D.art === "anders") {
    inhalt = andersTeil(zu);
  } else if (D.art === "daten") {
    inhalt = datenTeil(zu);
  } else if (D.art === "karte") {
    inhalt = karteTeil(D, zu); if (!inhalt) { S.dialog = null; return null; }
  } else if (D.art === "wochenziel") {
    inhalt = wochenzielTeil(zu);
  } else if (D.art === "problem") {
    inhalt = problemTeil(zu);
  } else if (D.art === "beenden") {
    const offen = S.aktiv.uebungen.reduce((a, x) => a + x.saetze.filter((s) => !s.ok).length, 0);
    const spaet = vergessenSeit(S.aktiv), tag = spaet && new Date(spaet).toDateString() !== new Date(jetzt()).toDateString() ? datumText(spaet) + " um " : "um "; // ab 3.160
    const saetze = S.aktiv.uebungen.reduce((a, x) => a + x.saetze.filter((s) => s.ok && s.art !== "w").length, 0);
    inhalt = [h("h2", null, "Training beenden"),
      h("p", { class: "fett zahl", "data-k": "beenden-summe" }, dauerText((spaet || jetzt()) - S.aktiv.start) + " · " + saetze + (saetze === 1 ? " Satz" : " Sätze")), // ab 3.275 Abschluss-Blatt (Umbau Schritt 4)
      spaet ? h("p", { "data-k": "vergessen" }, "Dein letzter Satz war " + tag + new Date(spaet).toLocaleTimeString(gebiet(), { hour: "2-digit", minute: "2-digit" }) + " Uhr. Das Training endet dort und dauerte " + dauerText(spaet - S.aktiv.start) + ".") : null, offen ? h("p", { class: "klein leise" }, offen + (offen === 1 ? " Satz ist nicht abgehakt und wird" : " Sätze sind nicht abgehakt und werden") + " nicht gespeichert.") : null,
      abschlussZeilen(S.aktiv),
      knopf("Speichern", trainingBeenden, "beenden-ja", "haupt breit"),
      spaet ? knopf("Bis jetzt zählen (" + dauerText(jetzt() - S.aktiv.start) + ")", () => trainingBeenden(true), "beenden-jetzt", "zweit breit") : null, knopf("Weiter trainieren", zu, "beenden-nein", "zweit breit")];
  } else if (D.art === "verwerfen") {
    inhalt = [h("h2", null, "Training verwerfen?"), h("p", { class: "leise" }, "Alle Sätze dieses Trainings gehen verloren."), knopf("Verwerfen", trainingVerwerfen, "verwerfen-ja", "rot breit"), knopf("Abbrechen", zu, "verwerfen-nein", "zweit breit")];
  } else if (D.art === "loeschen") {
    inhalt = [h("h2", null, "Training löschen?"), h("p", { class: "leise" }, "Es verschwindet aus Verlauf, Kurven und Rekorden."), beitragDa(D.id) ? h("p", { class: "klein", "data-k": "loeschen-beitrag" }, zwei("Dein Beitrag im Feed bleibt. Löschen kannst du ihn dort über die drei Punkte.", "Your post stays in the feed. You can delete it there using the three dots.")) : null, knopf("Löschen", () => trainingLoeschen(D.id), "loeschen-ja", "rot breit"), knopf("Abbrechen", zu, "loeschen-nein", "zweit breit")];
  } else if (D.art === "tauschwie") { // ab 3.217
    const x = S.aktiv.uebungen[D.xi], alt = uebung(x.u).name, n = x.saetze.filter((s) => s.ok).length, offen = x.saetze.some((s) => !s.ok);
    inhalt = [h("h2", null, uebung(D.u).name), h("p", { class: "leise", "data-k": "tauschwie-text" }, n === 1 ? zwei("Ein Satz ist schon fertig. Wo hast du ihn gemacht?", "One set is already done. Where did you do it?") : zwei(n + " Sätze sind schon fertig. Wo hast du sie gemacht?", n + " sets are already done. Where did you do them?")),
      knopf(offen ? zwei("Bei " + alt + ", nur den Rest tauschen", "On " + alt + ", swap only the rest") : zwei("Bei " + alt + ", jetzt mit " + uebung(D.u).name + " weiter", "On " + alt + ", continue with " + uebung(D.u).name), () => { tauschTeilen(D.xi, D.u); render(); }, "tausch-rest", "haupt breit"),
      knopf(zwei("Alles bei " + uebung(D.u).name + " eintragen", "Log everything as " + uebung(D.u).name), () => { S.dialog = null; tauschen(D.xi, D.u); render(); }, "tausch-alle", "zweit breit"),
      knopf("Abbrechen", zu, "tausch-nein", "zweit breit")];
  } else if (D.art === "sogehts") { // ab 3.257
    const u = uebung(D.uid);
    inhalt = [h("div", { class: "zeile" }, h("h2", { class: "dehn" }, u.name), h("button", { type: "button", class: "text-knopf", "data-k": "dialog-zu", onclick: zu }, "Schließen")),
      bildVon(u.id) ? clipTeil(u) : null, anleitungTeil(u.id)];
  } else if (D.art === "vergleich") { // ab 3.280: vom Überblick hierher gezogen
    const alle = trainingsNeu(), tonnen = alle.reduce((a, tr) => a + volumen(tr), 0) / 1000, rek = alle.reduce((a, tr) => a + tr.uebungen.reduce((b, x) => b + x.saetze.filter((s) => istRekord(x.u, s)).length, 0), 0);
    inhalt = [wochenVergleich() || h("h2", null, "Woche im Vergleich"), // ab 3.48
      h("section", { class: "stapel eng" }, h("h3", null, "Arbeitssätze pro Woche"), saeulen(wochenVerlauf(8))),
      h("p", { class: "klein leise mitte", "data-k": "fs-gesamt" }, "Insgesamt " + alle.length + (alle.length === 1 ? " Training, " : " Trainings, ") + kgText(Math.round(tonnen * 10) / 10) + " Tonnen, " + rek + (rek === 1 ? " Rekord" : " Rekorde")),
      knopf("Fertig", zu, "vergleich-zu", "zweit breit")];
  } else if (D.art === "uebmenue") { // ab 3.245
    inhalt = [h("h2", null, uebung(D.uid).name), knopf("KI fragen", kiOeffnen, "ueb-ki", "zweit breit"),
      trainingsNeu().some((tr) => tr.uebungen.some((x) => x.u === D.uid)) ? knopf("Alle Sätze löschen", () => { S.dialog = { art: "ueloeschen", uid: D.uid }; render(); }, "ueb-alle-loeschen", "zweit breit rot-text") : null, knopf("Abbrechen", zu, "ueb-menue-zu", "zweit breit")];
  } else if (D.art === "ueloeschen") {
    const u = loeschUmfang(D.uid), laeuft = S.aktiv && S.aktiv.uebungen.some((x) => x.u === D.uid);
    inhalt = [h("h2", null, "Alle Sätze löschen?"),
      h("p", { "data-k": "ueloeschen-zahl" }, zwei("Bei „" + uebung(D.uid).name + "“: " + satzWort(u.saetze) + " aus " + (u.trainings === 1 ? "1 Training" : u.trainings + " Trainings") + ".", "For “" + uebung(D.uid).name + "”: " + satzWort(u.saetze) + " from " + trainingWort(u.trainings) + ".")),
      h("p", { class: "klein leise" }, "Alle anderen Übungen und Varianten bleiben."),
      u.ganz ? h("p", { class: "klein", "data-k": "ueloeschen-ganz" }, u.ganz === 1 ? zwei("1 Training hat nur diese Übung und wird ganz gelöscht.", "1 workout has only this exercise and will be deleted completely.") : zwei(u.ganz + " Trainings haben nur diese Übung und werden ganz gelöscht.", u.ganz + " workouts have only this exercise and will be deleted completely.")) : null,
      laeuft ? h("p", { class: "klein" }, "Das laufende Training bleibt, wie es ist.") : null,
      knopf(D.gesichert ? "Sicherung gespeichert ✓" : "Erst Sicherung speichern", async () => { await sicherungSpeichern(); D.gesichert = true; render(); }, "ueloeschen-sichern", "zweit breit"),
      knopf(zwei(satzWort(u.saetze) + " löschen", "Delete " + satzWort(u.saetze)), () => alleSaetzeLoeschen(D.uid), "ueloeschen-ja", "rot breit"), knopf("Abbrechen", zu, "ueloeschen-nein", "zweit breit")];
  } else if (D.art === "satzart") {
    const x = S.aktiv.uebungen[D.xi], s = x.saetze[D.si], jetztArt = s.art || "n";
    inhalt = [h("h2", null, s.art === "w" ? "Aufwärmsatz" : "Satz " + satzZahl(x, D.si)),
      h("div", { class: "stapel eng" }, [["n", "Zählt für Fortschritt, Rekorde und die Sätze pro Muskel."], ["w", "Leichter Satz vorab. Zählt nicht für Fortschritt und Rekorde."],
        ["d", "Direkt nach dem Satz davor mit weniger Gewicht weitermachen, ohne Pause. Zählt als Arbeitssatz."]].map(([a, t]) =>
        h("button", { type: "button", class: "wahl-art" + (jetztArt === a ? " an" : ""), "data-k": "satzart-" + a, "aria-pressed": jetztArt === a ? "true" : "false", onclick: () => satzArtSetzen(D.xi, D.si, a) },
          h("span", { class: "fett art-" + a }, ART_NAME[a]), h("span", { class: "klein leise" }, t)))),
      standardBereich(x.u).einheit === "min" ? null : h("label", { class: "feld" }, h("span", { class: "klein leise" }, "Pause nach diesem Satz"), // ab 3.158
        h("select", { class: "pause-wahl", "data-k": "satz-pause", onchange: (e) => { if (e.target.value) s.pause = +e.target.value; else delete s.pause; sichern(); render(); } },
          [null, ...(s.pause && !PAUSEN.includes(s.pause) ? [...PAUSEN, s.pause].sort((a, b) => a - b) : PAUSEN)].map((sek) => { const o = h("option", { value: sek || "" }, sek ? uhr(sek) : "Wie die Übung (" + uhr(pauseVon(x)) + ")"); if (sek === (s.pause || null)) o.selected = true; return o; }))),
      h("p", { class: "klein leise" }, "Bis zum Versagen gibst du nach dem Satz als 0 Wiederholungen in Reserve an. Löschen geht auch durch Wischen nach links."),
      knopf("Satz löschen", () => { S.dialog = null; satzWeg(D.xi, D.si); }, "satzart-loeschen", "text-knopf rot breit"),
      knopf("Schließen", zu, "satzart-zu", "zweit breit")];
  } else if (D.art === "fertig") {
    const tr = S.db.trainings[D.id], rueck = trainingRueckmeldung(tr), arbeit = tr.uebungen.reduce((a, x) => a + x.saetze.filter((s) => s.art !== "w").length, 0), kg = volumen(tr);
    const P = aktiverPlan(), dran = P && P.tage.includes(tr.vorlage) ? planNaechster(P) : null;
    inhalt = [h("div", { class: "fertig-kopf" }, ic("pokal"), h("h2", null, rueck.some((r) => r.rekord) ? "Stark, neue Rekorde!" : "Stark gemacht!")),
      h("div", { class: "werte gross-werte" }, h("span", null, h("strong", { class: "zahl" }, dauerText(tr.ende - tr.start)), "Dauer"), kg ? h("span", null, h("strong", { class: "zahl" }, kgText(kg)), "kg bewegt") : null,
        h("span", null, h("strong", { class: "zahl" }, arbeit), arbeit === 1 ? "Satz" : "Sätze")), // ab 3.211: ohne Aufwärmsätze, wie im Verlauf
      h("div", { class: "stapel eng", "data-k": "rueckmeldung" }, rueck.length ? h("p", { class: "klein leise" }, rueck.some((r) => r.vorher) ? zwei("Bester Satz: letztes Mal → heute", "Best set: last time → today") : zwei("Dein bester Satz heute", "Your best set today")) : null,
        rueck.map(rueckZeile),
        leichtFaellig() ? knopf("Leichte Woche starten", leichtStarten, "fertig-leicht", "zweit klein") : null), /* ab 3.54, ab 3.241 nur wenn mehrere Übungen stillstehen */
      dran ? h("p", { class: "fertig-dran", "data-k": "fertig-dran" }, zwei("Als Nächstes im Plan: ", "Next in your routine: "), h("strong", null, tagWort(planTage(P).indexOf(dran)) + " · " + dran.name)) : null,
      S.planAend && S.planAend.tr === tr.id ? planAendKarte(D) : null,
      h("div", { class: "stapel eng mitte", "data-k": "bewerten" }, h("p", { class: "klein leise" }, "Wie war dein Training?"), sterneWahl(tr)), // ab 3.211: unter dem Vergleich
      h("div", { class: "mitte" }, mitKnopf(tr, tr.id)),
      h("div", { class: "knopf-reihe" }, // ab 3.187: nebeneinander, damit „Fertig“ ohne Scrollen erreichbar bleibt
        knopf([ic("leute"), "Posten"], () => { S.dialog = { art: "posten", id: tr.id }; render(); }, "fertig-posten", "zweit"),
        knopf([ic("teilen"), "Als Bild"], () => trainingTeilen(tr), "fertig-teilen", "zweit"), // ab 3.36
        karteAus("health") ? null : knopf([ic("herz"), "Apple Health"], () => healthZurueck(tr), "fertig-health", "zweit")), // ab 3.115 (Kurzbefehl „Kraftbuch Training“)
      tr.vorlage ? null : knopf("Als Vorlage speichern", () => { alsVorlage(tr); S.dialog = null; render(); }, "fertig-vorlage", "zweit breit"),
      knopf("Fertig", zu, "fertig-zu", "haupt breit")];
  } else if (D.art === "teilen") {
    inhalt = teilenDialog(D, zu);
  } else if (D.art === "geteilt") {
    inhalt = geteiltDialog(D, zu);
  } else if (D.art === "planaend") {
    const A = S.planAend; if (!A) { S.dialog = D.zurueck || null; return dialog(); }
    const n = A.liste.filter((a) => a.an).length;
    inhalt = [h("h2", null, A.plan ? "In den Plan übernehmen?" : "In die Vorlage übernehmen?"),
      h("p", { class: "klein leise" }, (A.plan ? "Plantag „" : "Vorlage „") + A.name + "“. Tipp an, was nicht übernommen werden soll."),
      h("div", { class: "stapel eng", "data-k": "pa-liste" }, A.liste.map((a, i) => h("button", { type: "button", class: "wahl-art pa-zeile" + (a.an ? " an" : ""), "data-k": "pa-" + i, "aria-pressed": a.an ? "true" : "false", onclick: () => { a.an = !a.an; render(); } },
        h("span", { class: "zeile pa-kopf" }, h("span", { class: "auswahl" }, a.an ? ic("haken") : null), h("span", { class: "fett dehn" }, a.text)),
        a.zeigen ? h("span", { class: "klein" }, h("span", { class: "leise durch" }, a.alt), " → ", h("span", { class: "fett" }, a.zeigen)) : a.detail ? h("span", { class: "klein leise" }, a.detail) : null))),
     
      knopf(n ? "Übernehmen (" + n + ")" : "Nichts ausgewählt", () => { aenderungenUebernehmen(); S.dialog = D.zurueck || null; render(); }, "pa-ja", "haupt breit" + (n ? "" : " aus")),
      knopf("Nicht übernehmen", () => { S.planAend = null; S.dialog = D.zurueck || null; render(); }, "pa-nein", "zweit breit")];
    if (!n) inhalt[inhalt.length - 2].disabled = true;
  } else if (D.art === "essen") {
    inhalt = essenDialog(D, zu);
  } else if (D.art === "posten") {
    inhalt = postenDialog(D, zu); if (!inhalt) { S.dialog = null; return null; }
  } else if (D.art === "uemenue") {
    const x = S.aktiv.uebungen[D.xi], u = uebung(x.u), w = arbeitsGewicht(x), sch = hatStange(u.geraet) && w > 0 ? scheibenFuer(w, u.geraet, x.u) : null;
    // ab 3.111 (Fabian): Verschieben per Langdruck auf die Übung (sortierWarten in 43-extras.js), keine sichtbaren Menüpunkte mehr.
    // ab 3.194: „Nach oben/unten“ gibt es nur für Tastatur und Vorlesefunktion (nur-tastatur: sichtbar erst, wenn der Fokus darauf liegt)
    // ab 3.284 (Fabian: „das sieht alles irgendwie voll aus“): ruhige Zeilen; Einstellungen zeigen ihren Wert und klappen einzeln auf (D.auf).
    const einheit = standardBereich(x.u).einheit, lb = istLb(x.u), mitSchritt = u.geraet !== "kg" && einheit !== "min", andere = S.aktiv.uebungen.map((y, j) => [y, j]).filter(([, j]) => j !== D.xi);
    const tu = (k, text, fn, klasse = "") => h("button", { type: "button", class: "gr-zeile" + klasse, "data-k": k, onclick: fn }, h("span", { class: "dehn" }, text));
    const reihe = (k, titel, wert, ...inhalt) => { const auf = D.auf === k; return h("div", null,
      h("button", { type: "button", class: "gr-zeile", "data-k": "menue-" + k, "aria-expanded": auf ? "true" : "false", onclick: () => { D.auf = auf ? null : k; render(); } }, h("span", { class: "dehn" }, titel), h("span", { class: "gr-wert zahl" }, wert), ic(auf ? "ab" : "rechts")),
      auf ? h("div", { class: "menue-inhalt stapel eng" }, inhalt) : null); };
    const schritt = () => { const s = gewichtsSchritt(u.geraet, x.u); return kgText(lb ? kgZuLb(s) : s) + (lb ? " lb" : " kg"); };
    inhalt = [h("h2", null, u.name),
      h("div", { class: "gruppe" },
        tu("ue-tauschen", "Übung tauschen", () => { S.dialog = { art: "wahl", fuer: "tausch", xi: D.xi, gew: [], gruppe: u.gruppe, einzeln: true }; render(); }),
        tu("ue-aufwaermen", "Aufwärmsatz hinzufügen", () => { aufwaermen(D.xi); S.dialog = null; render(); }),
        tu("ue-ki", "KI fragen", kiOeffnen)),
      h("div", { class: "gruppe" },
        reihe("bereich", "Wiederholungsbereich", x.ziel ? x.ziel + (x.bis > x.ziel ? "–" + x.bis : "") : "–",
          h("div", { class: "segment umbruch-segment", role: "group", "aria-label": "Wiederholungsbereich" }, [[3, 5], [5, 8], [6, 10], [8, 12], [10, 15], [15, 20]].map(([a, b]) => h("button", { type: "button", "data-k": "bereich-" + a + "-" + b, "aria-pressed": x.ziel === a && (x.bis || a) === b ? "true" : "false", onclick: () => { x.ziel = a; x.bis = b; sichern(); render(); } }, a + "–" + b)))),
        reihe("pause", "Pause nach jedem Satz", uhr(pauseVon(x)),
          h("div", { class: "segment", role: "group", "aria-label": "Pause" }, [60, 90, 120, 180, 240].map((s) => h("button", { type: "button", "aria-pressed": pauseVon(x) === s ? "true" : "false", onclick: () => { x.pause = s; for (const y of x.saetze) delete y.pause; sichern(); render(); } }, uhr(s)))),
          h("p", { class: "klein leise", "data-k": "ue-pause-tipp" }, x.saetze.some((s) => s.pause) ? "Einzelne Sätze haben eine eigene Pause. Eine Wahl hier gilt wieder für alle." : "Nur für einen Satz: auf die Satznummer tippen.")), // ab 3.158
        x.ss || andere.length ? reihe("ss", "Supersatz", andere.filter(([y]) => x.ss && y.ss === x.ss).map(([y]) => uebung(y.u).name).join(", ") || "–",
          x.ss ? knopf("Supersatz lösen", () => { S.dialog = null; supersatz(D.xi, false); }, "ue-supersatz-weg", "zweit breit")
            : h("div", { class: "stapel eng", "data-k": "ss-wahl" }, h("p", { class: "klein leise" }, "Supersatz mit … (die gewählte Übung rückt direkt dahinter)"),
              ...andere.sort((p, q) => (p[1] === D.xi + 1 ? -1 : q[1] === D.xi + 1 ? 1 : p[1] - q[1]))
                .map(([y, j]) => knopf(uebung(y.u).name, () => { S.dialog = null; supersatzMit(D.xi, j); }, j === D.xi + 1 ? "ue-supersatz" : "ue-supersatz-" + j, "zweit breit links")))) : null,
        sch || u.geraet === "sm" || mitSchritt ? reihe("gewicht", sch ? "Scheiben und Schritt" : "Gewichtsschritt", sch ? kgText(sch.einheit === "lb" ? kgZuLb(w) : w) + " " + sch.einheit : mitSchritt ? schritt() : "",
          sch ? h("div", { class: "stapel eng", "data-k": "scheiben" }, h("p", { class: "klein leise" }, "Scheiben pro Seite für " + kgText(sch.einheit === "lb" ? kgZuLb(w) : w) + " " + sch.einheit + " (" + (u.geraet === "sz" ? "SZ-Stange " : "Stange ") + kgText(sch.stange) + " " + sch.einheit + "): " + (sch.seite.length ? sch.seite.map(kgText).join(", ") : "keine") + (sch.rest ? ". " + kgText(sch.rest) + " " + sch.einheit + " lassen sich nicht genau stecken." : "")), scheibenBild(sch)) : null,
          u.geraet === "sm" ? multipresseFeld(x.u) : null, // ab 3.165
          mitSchritt ? schrittFeld(x.u) : null) : null), // ab 3.202
      h("div", { class: "gruppe" }, tu("ue-weg", "Übung entfernen", () => { uebungWeg(D.xi); S.dialog = null; render(); }, " rot")),
      S.aktiv.uebungen.length > 1 ? h("p", { class: "mini leise gruppe-fuss", "data-k": "ue-tipp" }, "Zum Verschieben die Übung lange gedrückt halten.") : null,
      S.aktiv.uebungen.length > 1 ? h("div", { class: "stapel eng nur-tastatur", "data-k": "ue-schieben" }, schiebeKnopf(D.xi, -1), schiebeKnopf(D.xi, 1)) : null,
      knopf("Schließen", zu, "ue-zu", "zweit breit")];
  } else if (D.art === "mit") {
    const tr = D.id === "aktiv" ? S.aktiv : S.db.trainings[D.id]; if (!tr) { S.dialog = null; return null; }
    const mit = mitListe(tr), freunde = ((S.freunde || {}).liste || []), andere = mit.filter((m) => !m.uid);
    const vorschlaege = mitVorschlaege().filter((n) => !andere.some((m) => m.n.toLowerCase() === n.toLowerCase())).slice(0, 8);
    const feld = h("input", { class: "suche dehn", "data-k": "mit-name", placeholder: "Name", maxlength: "30", enterkeyhint: "done", onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); mitDazu(tr, feld.value); } } });
    const freundZeile = (f) => { const an = mit.some((m) => m.uid === f.uid);
      return h("button", { type: "button", class: "zeile ue-zeile" + (an ? " an" : ""), "data-k": "mit-freund-" + f.uid, "aria-pressed": an ? "true" : "false", onclick: () => mitFreund(tr, f) },
        h("span", { class: "avatar", "aria-hidden": "true" }, String(f.name || "?").slice(0, 1).toUpperCase()), h("span", { class: "dehn fett" }, f.name || "Freund"), h("span", { class: "auswahl" }, an ? ic("haken") : null)); };
    // Freunde, die nicht mehr verbunden sind, bleiben im Training stehen und lassen sich abwählen
    const alteFreunde = mit.filter((m) => m.uid && !freunde.some((f) => f.uid === m.uid)).map((m) => ({ uid: m.uid, name: m.n }));
    inhalt = [h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Mit wem hast du trainiert?"), h("button", { type: "button", class: "text-knopf", "data-k": "mit-x", onclick: zu }, "Fertig")),
      h("p", { class: "klein leise" }, "Deine Freunde"),
      !S.nutzer ? h("p", { class: "klein leise", "data-k": "mit-anmelden" }, "Melde dich im Profil mit Google an, dann wählst du hier deine Freunde aus.")
        : freunde.length || alteFreunde.length ? h("div", { class: "stapel eng", "data-k": "mit-freunde" }, [...freunde, ...alteFreunde].map(freundZeile))
        : h("div", { class: "stapel eng", "data-k": "mit-freunde-leer" }, h("p", { class: "klein leise" }, S.freundeLaedt ? "Freunde werden geladen …" : "Noch keine Freunde verbunden."), S.freundeLaedt ? null : knopf([ic("plus"), "Freund einladen"], einladen, "mit-einladen", "zweit breit")),
      h("p", { class: "klein leise" }, "Jemand ohne Kraftbuch"),
      andere.length ? h("div", { class: "chips", "data-k": "mit-liste" }, andere.map((m) => h("button", { type: "button", "aria-pressed": "true", "aria-label": m.n + " entfernen", "data-k": "mit-weg-" + m.n, onclick: () => mitWeg(tr, m) }, m.n, " ", ic("x")))) : null,
      h("div", { class: "zeile" }, feld, knopf("Dazu", () => mitDazu(tr, feld.value), "mit-dazu", "zweit")),
      vorschlaege.length ? h("div", { class: "chips", "data-k": "mit-vorschlaege" }, vorschlaege.map((n) => h("button", { type: "button", "aria-pressed": "false", "data-k": "mit-vor-" + n, onclick: () => mitDazu(tr, n) }, ic("plus"), " ", n))) : null,
      knopf("Fertig", zu, "mit-zu", "haupt breit")];
  } else if (D.art === "zusammen") { inhalt = zusammenDialog(D, zu); // ab 3.186
  } else if (D.art === "konto-wahl") { inhalt = kontoWahlDialog(D); // ab 3.247
  } else if (D.art === "aktion") { inhalt = aktionDialog(D, zu);
  } else if (D.art === "ki-ok") { inhalt = kiOkDialog(D, zu); // ab 3.147
  } else if (D.art === "gesund-ok") { inhalt = gesundOkDialog(D, zu); // ab 3.256
  } else if (D.art === "regeln-ok") { inhalt = regelnOkDialog(D, zu);
  } else if (D.art === "konto-weg") { inhalt = kontoWegDialog(D, zu);
  } else if (D.art === "komm") { inhalt = kommDialog(D, zu);
  } else if (D.art === "profil") { inhalt = profilDialog(D, zu);
  } else if (D.art === "post") { inhalt = postDialog(D, zu); if (!inhalt) { S.dialog = null; return null; }
  } else if (D.art === "ki") {
    inhalt = [studienFrageTeil()];
  } else if (D.art === "neu-uebung") {
    inhalt = [h("h2", null, "Eigene Übung"), h("input", { class: "suche", "data-k": "neu-name", placeholder: "Name der Übung", oninput: (e) => { D.name = e.target.value; } }),
      h("p", { class: "klein leise" }, "Muskelgruppe"), h("div", { class: "chips" }, GRUPPEN.map((g) => h("button", { type: "button", "aria-pressed": D.gruppe === g ? "true" : "false", onclick: () => { D.gruppe = g; render(); } }, g))),
      h("p", { class: "klein leise" }, "Gerät"), h("div", { class: "chips" }, Object.entries(GERAETE).map(([k, g]) => h("button", { type: "button", "aria-pressed": D.geraet === k ? "true" : "false", onclick: () => { D.geraet = k; render(); } }, g))),
      knopf("Anlegen", () => { const name = (D.name || "").trim(); if (!name) { S.hinweis = "Gib der Übung einen Namen."; return render(); } const id = "eigen-" + neueId(); S.db.uebungen[id] = { id, name, gruppe: D.gruppe, geraet: D.geraet, eigen: true, t: jetzt() }; sichern(); const w = D.zurueck; S.dialog = w || null; if (w) { w.suche = name; if (!w.einzeln) w.gew.push(id); } render(); }, "neu-los", "haupt breit"),
      knopf("Abbrechen", zu, "neu-zu", "zweit breit")];
  }
  if (D.art !== "fertig") S.dialogZu = () => { if (!D.laeuft) zu(); }; // ab 3.193: Esc schließt
  const el = h("div", { class: "dialog-hg" + (D.art === "ki" ? " ki-hg" : ""), onpointerdown: (e) => { el.unten = e.target === el; }, onclick: (e) => { if (e.target === el && el.unten && D.art !== "fertig" && !D.laeuft) zu(); } }, h("div", { class: "dialog" + (D.art === "wahl" || (D.art === "zusammen" && !D.ziel) ? " hoch" : D.art === "ki" ? " ki-blatt" : D.art === "aktion" ? " aktion-blatt" : D.art === "komm" ? " komm-blatt" : ""), role: "dialog", "aria-modal": "true", "data-k": "dialog-" + D.art }, inhalt));
  const blatt = el.firstChild, titel = blatt.querySelector("h2, h3"); blatt.setAttribute("aria-label", titel ? titel.textContent : D.art === "aktion" ? "Menü" : D.art === "ki" ? "Frag die Studien (KI)" : "Fenster"); // ab 3.149: Vorlesefunktion nennt das Fenster
  if (D.art === "neu-uebung" && D.name) setTimeout(() => { const i = el.querySelector("[data-k=neu-name]"); if (i) i.value = D.name; });
  return el;
}

// ab 3.165: Stangengewichte frei eintragen. Leeres Feld = Vorgabe; gespeichert wird immer kg.
function stangenFeld(titel, k, wert, platz, einheit, setzen) {
  return h("label", { class: "stangen-feld" }, h("span", { class: "dehn" }, titel),
    h("input", { class: "zahl-eingabe", inputmode: "decimal", "data-k": k, "aria-label": titel + " in " + einheit, value: wert == null ? "" : kgEingabe(wert), placeholder: kgText(platz), maxlength: 6,
      onchange: (e) => { const t = e.target.value.trim(), n = zahl(t); if (t && !(n >= 0 && n <= (einheit === "lb" ? 220 : 100))) { S.hinweis = "Trag ein Gewicht zwischen 0 und " + (einheit === "lb" ? 220 : 100) + " " + einheit + " ein."; return render(); }
        setzen(t ? n : null); S.db.einst.t = jetzt(); sichern(); render(); } }),
    h("span", { class: "leise" }, einheit));
}
// ab 3.202: kleinster Gewichtssprung dieser Übung. Leer = wie die Geräteart. Vorschläge, Aufwärmsätze und Plus/Minus richten sich danach.
function schrittFeld(uid) {
  const E = S.db.einst, lb = istLb(uid), eigen = eigenerSchritt(uid), g = uebung(uid).geraet, einheit = lb ? "lb" : "kg", ue = () => { const o = { ...(E.schrittJe || {}) }; delete o[uid]; return o; };
  const ohne = () => { const alt = E.schrittJe; E.schrittJe = ue(); const s = gewichtsSchritt(g, uid); E.schrittJe = alt; return s; };
  return h("div", { class: "stapel eng" }, h("label", { class: "stangen-feld" }, h("span", { class: "dehn" }, "Gewichtsschritt hier"),
    h("input", { class: "zahl-eingabe", inputmode: "decimal", "data-k": "ue-schritt", "aria-label": "Gewichtsschritt dieser Übung in " + einheit, value: eigen ? kgEingabe(lb ? kgZuLb(eigen) : eigen) : "", placeholder: kgText(lb ? 5 : ohne()), maxlength: 5,
      onchange: (e) => { const t = e.target.value.trim(), n = zahl(t); if (t && !(n >= 0.25 && n <= 50)) { S.hinweis = "Trag einen Schritt zwischen 0,25 und 50 ein."; return render(); }
        const o = ue(); if (t) o[uid] = lb ? lbZuKg(n) : n; E.schrittJe = o; E.t = jetzt(); sichern(); render(); } }),
    h("span", { class: "leise" }, einheit)),
    h("p", { class: "mini leise" }, "Springt das Gerät in anderen Stufen, zum Beispiel 5 kg? Dann passen die Vorschläge dazu."));
}
// Multipresse der Übung: gehört zum Gym/Gerät der Übung, wenn eines eingetragen ist, sonst gilt sie überall.
function multipresseFeld(uid) {
  const E = S.db.einst, ort = ortAktuell(uid), lb = istLb(uid), anz = (kg) => (kg == null ? null : lb ? kgZuLb(kg) : kg);
  const eigen = ort ? (E.smOrte || {})[ort] : E.smStange;
  const setzen = (n) => { const kg = n == null ? null : lb ? lbZuKg(n) : n;
    if (!ort) { if (kg == null) delete E.smStange; else E.smStange = kg; return; }
    const o = { ...(E.smOrte || {}) }; if (kg == null) delete o[ort]; else o[ort] = kg; E.smOrte = o; };
  return h("div", { class: "stapel eng" }, stangenFeld(ort ? "Stange der Multipresse in „" + ort + "“" : "Stange der Multipresse", "sm-stange", anz(eigen), anz(stangeVon("sm", uid)), lb ? "lb" : "kg", setzen),
    h("p", { class: "mini leise" }, "Ohne Scheiben. Steht oft am Gerät, manche wiegen viel weniger als eine Langhantel."));
}

function scheibenBild(sch) {
  const LB_FARBE = { 45: "20", 35: "15", 25: "10", 10: "5", 5: "2-5", 2.5: "1-25" };
  const platte = (p) => h("span", { class: "scheibe s" + (sch.einheit === "lb" ? LB_FARBE[p] : String(p).replace(".", "-")) }, h("b", null, kgText(p)));
  return h("div", { class: "stange-bild", role: "img", "aria-label": "Pro Seite " + (sch.seite.map(kgText).join(", ") || "keine Scheiben") },
    h("span", { class: "hantel-griff" }), [...sch.seite].reverse().map(platte), h("span", { class: "hantel-stange" }), sch.seite.map(platte), h("span", { class: "hantel-griff" }));
}

/* Symbole (eigene Pfade, 24er Raster, Strich in currentColor) */
const ICONS = {
  start: "M8 5.5v13l10.5-6.5z",
  laufen: "M14 4.5a1.6 1.6 0 1 0 0 .01M9 21l2.5-5.5-3-2.5 2-5 4.5 2 3.5.5M10.5 8.5L7 11M13 15l3 2 1 3.5",
  funken: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z",
  herz: "M12 20s-7-4.4-8.5-9C2.5 7.8 4.6 5 7.6 5c1.9 0 3.4 1 4.4 2.6C13 6 14.5 5 16.4 5c3 0 5.1 2.8 4.1 6-1.5 4.6-8.5 9-8.5 9z", hantel: "M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10", uhr: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", liste: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  punkte: "M5 12h.01M12 12h.01M19 12h.01", griff: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01", plus: "M12 5v14M5 12h14", haken: "M5 12.5l4.5 4.5L19 7.5", pokal: "M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6",
  pfeil: "M5 19L19 5M10 5h9v9", ab: "M6 9.5l6 6 6-6", leute: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3 5.5", kurve: "M4 19h16M5 15l4-5 4 3 6-7", buch: "M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5v-15zM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7h6", links: "M15 5l-7 7 7 7", rechts: "M9 5l7 7-7 7", hoch: "M6 15l6-6 6 6", senden: "M12 19V5M5.5 11.5L12 5l6.5 6.5", x: "M6 6l12 12M18 6L6 18",
  teilen: "M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7",
  notiz: "M5 4h14v10l-6 6H5V4zM13 20v-6h6M8.5 8.5h7M8.5 11.5h4",
  mikro: "M12 3.5a2.5 2.5 0 0 1 2.5 2.5v5.5a2.5 2.5 0 0 1-5 0V6A2.5 2.5 0 0 1 12 3.5zM6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V20M9 20h6", // ab 3.58 Spracheingabe
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.5v.01",
  stern: "M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.5z",
};
function ic(name) {
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "ic"); s.setAttribute("aria-hidden", "true");
  p.setAttribute("d", ICONS[name] || ""); s.append(p); return s;
}
