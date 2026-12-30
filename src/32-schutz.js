/* ---------- Schutz und Store-Regeln (ab 3.147, Fabian 24.12.2026: „alle Kriterien von Apple erfüllen“, damit das Kraftbuch später in die Stores kann) ----------
   Datenschutzseite und Regeln in der App, KI-Einwilligung, Regeln vor dem ersten Beitrag, Wortfilter, Melden, Blockieren, Konto löschen.
   Welche Vorgabe wohin gehört, steht in doku/app-stores.md. Private Angaben dazu: nutzer/<uid>/daten/schutz
   = { blockiert: { <uid>: Name }, versteckt: [Kennungen gemeldeter Beiträge und Kommentare], code: Einladungscode, t }. */
const KONTAKT = "", KONTO_WEG = false; // setzt bauen.py aus src/anbieter.json
const kontoWegAn = () => KONTO_WEG || !!window.__kb_test_konto; // „Konto löschen“ wartet auf Fabians Ja (anbieter.json: kontoLoeschen)
const RECHT = { datenschutz: "Datenschutz", regeln: "Regeln und Hinweise" };
S.rechtText = {};
function rechtOeffnen(id) { S.dialog = null; zeige("recht", { id }); }
function viewRecht() {
  const art = RECHT[S.para.id] ? S.para.id : "datenschutz", id = art + (englisch() ? "-en" : ""), text = S.rechtText[id]; // ab 3.169: eigene englische Fassung
  if (!text) fetch(id + ".html").then((r) => { if (!r.ok) throw new Error(); return r.text(); }).then((t) => { S.rechtText[id] = new DOMParser().parseFromString(t, "text/html").querySelector("main").innerHTML; if (S.ansicht === "recht") render(); }, () => { S.rechtFehler = id; if (S.ansicht === "recht" && !S.rechtGezeigt) { S.rechtGezeigt = true; render(); } });
  const teil = h("article", { class: "karte stapel recht", translate: "no", "data-k": "recht-" + id, onclick: (e) => {
    const a = e.target.closest("a[href]"), z = a && /^(datenschutz|regeln|konto-loeschen)(?:-en)?\.html/.exec(a.getAttribute("href")); if (!z) return;
    e.preventDefault(); if (z[1] === "konto-loeschen") { zeige("mehr", { teil: "recht" }); if (S.nutzer && kontoWegAn()) kontoWegFragen(); } else rechtOeffnen(z[1]); } });
  if (text) teil.append(...new DOMParser().parseFromString(text, "text/html").body.childNodes); else teil.append(S.rechtFehler === id ? "Die Seite lädt gerade nicht. Bist du online?" : "Lädt …");
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("mehr") }, ic("links"), "Zurück"), h("h1", null, RECHT[art])), teil];
}
function anmeldeHinweis() {
  return h("p", { class: "mini leise" }, "Mit der Anmeldung speicherst du deine Daten online. ", h("button", { type: "button", class: "text-knopf klein inline", "data-k": "anmelde-datenschutz", onclick: () => rechtOeffnen("datenschutz") }, "Datenschutz"));
}

/* Einwilligungen: einst.kiOk (KI) und einst.regelnOk (Feed) = Zeitpunkt oder 0. „weiter“ holt nach, was die Person gerade tun wollte. */
function zustimmungFragen(art, weiter) { S.dialog = { art, zurueck: S.dialog || undefined, weiter }; render(); return false; }
// ab 3.255: Essensfotos gehen an einen anderen Anbieter. Wer früher zugestimmt hat (ohne kiFoto), wird beim nächsten Foto neu gefragt.
function kiDarf(weiter, foto) { const E = S.db.einst; return E.kiOk && (!foto || E.kiFoto === 2) ? true : zustimmungFragen("ki-ok", weiter); }
function feedDarf(weiter) { return S.db.einst.regelnOk ? true : zustimmungFragen("regeln-ok", weiter); }
function zustimmen(feld) { const D = S.dialog, E = S.db.einst; E[feld] = E.t = jetzt(); if (feld === "kiOk") E.kiFoto = 2; sichern(); S.dialog = D.zurueck || null; render(); if (D.weiter) D.weiter(); }
function kiAusschalten(an) { const E = S.db.einst; E.kiOk = an ? jetzt() : 0; E.t = jetzt(); sichern(); render(); }
function kiOkDialog(D, zu) {
  return [h("h2", null, "Darf die KI deine Angaben verarbeiten?"),
    h("p", null, "Das Kraftbuch schickt nur das, was du gerade fragst, an eine KI:"),
    h("ul", { class: "recht-liste" }, h("li", null, "Fragen an die Studien und deinen Trainingsplan an Groq oder Cloudflare"), h("li", null, "Essensfotos mit deiner Notiz an Cloudflare oder Groq")),
    h("p", { class: "klein leise" }, "Name und E-Mail-Adresse gehen nicht mit. Ohne Zustimmung geht alles andere wie gewohnt. In den Einstellungen kannst du das jederzeit ändern."),
    h("button", { type: "button", class: "text-knopf klein links", "data-k": "ki-ok-mehr", onclick: () => rechtOeffnen("datenschutz") }, "Mehr zum Datenschutz"),
    knopf("Einverstanden", () => zustimmen("kiOk"), "ki-ok-ja", "haupt breit"), knopf("Nein, ohne KI", zu, "ki-ok-nein", "zweit breit")];
}
function regelnOkDialog(D, zu) {
  return [h("h2", null, "Kurz zu den Regeln"),
    h("p", null, "Im Feed gilt: respektvoll bleiben. Beleidigungen, Hass, Drohungen, sexuelle Inhalte und fremde Fotos ohne Erlaubnis sind verboten. Wer sich nicht daran hält, verliert seine Beiträge und den Zugang."),
    h("button", { type: "button", class: "text-knopf klein links", "data-k": "regeln-ok-mehr", onclick: () => rechtOeffnen("regeln") }, "Alle Regeln lesen"),
    knopf("Einverstanden", () => zustimmen("regelnOk"), "regeln-ok-ja", "haupt breit"), knopf("Abbrechen", zu, "regeln-ok-nein", "zweit breit")];
}

/* Gesundheitsdaten (ab 3.256): Gewicht, Zielgewicht, Körpermaße, Werte aus Apple Health und Läufe mit Puls gehen nur mit eigener Zustimmung online
   (einst.gesundOk = Zeitpunkt, 0 = nein, fehlt = noch nicht gefragt). Ohne bleiben sie auf dem Gerät; was schon online ist, bleibt dort, bis die Person es löscht.
   Den Abgleich hält 11-abgleich.js an diese Regel (gesundHoch, einstFuerOben). Neue Arten von Gesundheitsdaten in istGesund bzw. GESUND_EINST eintragen. */
const GESUND_EINST = ["gewichtZiel"];
const gesundDarf = (E) => !!(E || S.db.einst).gesundOk;
function istGesund(x) { const l = x && !x.weg && x.lauf; return !!x && !x.weg && !!(x.kg || x.masse || x.hl || (l && (l.puls || l.pmax || (l.runden || []).some((r) => r && r.puls)))); }
const gesundDa = () => Object.values(S.db.koerper || {}).some(istGesund) || GESUND_EINST.some((k) => S.db.einst[k]);
// Darf dieser Eintrag hoch? Ein Löschvermerk immer dann, wenn der Eintrag oben noch steht (er trägt keine Werte).
const gesundHoch = (x, oben) => gesundDarf() || (x.weg ? !!oben : !istGesund(x));
// Die Einstellungen, wie sie online stehen dürfen: ohne Zustimmung bleibt dort, was schon da war
function einstFuerOben(E, dort) {
  if (gesundDarf(E)) return E;
  const x = { ...E }; for (const k of GESUND_EINST) if (dort && dort[k] !== undefined) x[k] = dort[k]; else delete x[k];
  return x;
}
// Einmal fragen, sobald es etwas hochzuladen gäbe, und erst, wenn die Antwort von einem anderen Gerät da wäre. Nie im Training oder beim Tippen.
function gesundFragen() {
  if (!S.nutzer || S.kontoWeg || S.sync !== "ok" || S.db.einst.gesundOk != null || S.gesundGefragt || S.dialog || S.aktiv || tipptGerade() || !gesundDa()) return;
  S.gesundGefragt = true; S.dialog = { art: "gesund-ok" }; render();
}
function gesundNein() { const E = S.db.einst; E.gesundOk = 0; E.t = jetzt(); sichern(); S.dialog = null; S.hinweis = "Neue Gesundheitswerte bleiben auf diesem Gerät."; render(); }
function gesundOkDialog(D, zu) {
  return [h("h2", null, "Gesundheitswerte online sichern?"),
    h("p", null, "Mit deiner Zustimmung speichert das Kraftbuch diese Werte in deinem Konto, damit sie gesichert und auf allen deinen Geräten da sind:"),
    h("ul", { class: "recht-liste" }, h("li", null, "Gewicht, Zielgewicht und Körpermaße"), h("li", null, "Werte aus Apple Health, zum Beispiel Schritte und Schlaf"), h("li", null, "Läufe mit Puls")),
    h("p", { class: "klein leise" }, "Nur du siehst sie, Freunde und die KI nie. Ohne Zustimmung bleiben neue Werte auf diesem Gerät. In den Einstellungen kannst du das jederzeit ändern."),
    h("button", { type: "button", class: "text-knopf klein links", "data-k": "gesund-ok-mehr", onclick: () => rechtOeffnen("datenschutz") }, "Mehr zum Datenschutz"),
    knopf("Einverstanden", () => zustimmen("gesundOk"), "gesund-ok-ja", "haupt breit"), knopf("Nein, nur auf diesem Gerät", gesundNein, "gesund-ok-nein", "zweit breit")];
}
// Bei den Werten selbst: sagen, dass sie nicht online gesichert werden
function gesundZeile() {
  if (!S.nutzer || gesundDarf() || !gesundDa()) return null;
  return h("p", { class: "klein leise", "data-k": "gesund-zeile" }, "Neue Gesundheitswerte bleiben nur auf diesem Gerät. ", h("button", { type: "button", class: "text-knopf klein inline", "data-k": "gesund-aendern", onclick: () => zustimmungFragen("gesund-ok") }, "Online sichern"));
}

/* Wortfilter: nur eindeutige Beleidigungen, Hass, Drohungen und sexuelle Gewalt (deutsch und englisch). Fluchen im Gym bleibt erlaubt.
   Ganze Wörter, damit „Spastik“ oder „Mongolei“ durchgehen. */
const SPERRE = new RegExp("(^|[^a-zß])(" + ["hurens(o|oe)hn\\w*", "nutten?", "fotzen?", "missgeburt(en)?", "kanaken?", "neger[ns]?", "nigg(er|a)[sz]?", "schwuchteln?", "spast(i|is|en)?", "judens(a|ae)u\\w*", "untermensch(en)?",
  "sieg heil", "heil hitler", "vergas(en|t)", "vergewaltig\\w*", "kinderporn\\w*", "porno\\w*", "bring dich um", "(t(o|oe)te|h(a|ae)ng) dich( auf)?", "kill yourself", "kys", "faggots?", "retards?", "cunts?", "whores?", "sluts?", "rap(e|es|ed|ist)", "trann(y|ies)", "kikes?", "child porn"].join("|") + ")(?![a-zß])");
function unzulaessig(...texte) {
  const t = texte.filter(Boolean).join(" \n ").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[@4]/g, "a").replace(/3/g, "e").replace(/1|!(?=[a-z])/g, "i").replace(/0/g, "o").replace(/[5$]/g, "s");
  return SPERRE.test(t);
}
const FILTER_TEXT = "Der Text enthält Wörter, die im Feed nicht erlaubt sind. Bitte ändere ihn.";

/* Blockieren und Ausblenden */
const schutzStand = () => S.schutz || cacheHolen("kb-schutz") || {};
const istBlockiert = (uid) => !!(schutzStand().blockiert || {})[uid];
const sichtbar = (x) => !istBlockiert(x.uid) && !(schutzStand().versteckt || []).includes(x.id);
const schutzDok = () => FB.fs.doc(FB.db, "nutzer", S.nutzer.uid, "daten", "schutz");
const neuerCode = () => [...crypto.getRandomValues(new Uint8Array(16))].map((n) => "abcdefghijkmnpqrstuvwxyz23456789"[n % 32]).join("");
async function schutzAendern(tun) { // immer auf dem frischen Stand, damit ein zweites Gerät keine Blockierung verliert
  if (S.kontoWeg) return;
  const uid = S.nutzer.uid, s = await FB.fs.getDoc(schutzDok()), d = { blockiert: {}, versteckt: [], ...(s.exists() ? s.data() : {}) };
  tun(d); d.versteckt = d.versteckt.slice(-300); if (!d.code) d.code = neuerCode(); d.t = jetzt();
  await FB.fs.setDoc(schutzDok(), sauber(d));
  if (S.nutzer && S.nutzer.uid === uid) { S.schutz = d; cacheSetzen("kb-schutz", d); }
}
async function schutzLaden() {
  if (!S.nutzer || !FB.fs || S.kontoWeg) return;
  try { const uid = S.nutzer.uid, s = await FB.fs.getDoc(schutzDok()); if (!s.exists() || !s.data().code) return await schutzAendern(() => {});
    if (S.nutzer && S.nutzer.uid === uid) { S.schutz = s.data(); cacheSetzen("kb-schutz", S.schutz); } } catch (e) { /* der letzte Stand aus dem Speicher gilt weiter */ }
}
function schutzAnwenden() { // Beiträge, Kommentare und Freunde sofort neu filtern, auch im Speicher des Geräts
  if (S.feed) { S.feed.posts = S.feed.posts.filter(sichtbar); postBilderMerken(S.feed.posts.slice(0, 30)); }
  for (const K of Object.values(S.komm)) if (K.liste) K.liste = K.liste.filter(sichtbar);
  if (S.freunde) { S.freunde.liste = S.freunde.liste.filter((x) => !istBlockiert(x.uid)); cacheSetzen("kb-freunde", S.freunde.liste); }
  kommMerken();
}
function blockierenFragen(uid, name) {
  S.dialog = { art: "aktion", titel: zwei((name || "Diese Person") + " blockieren? Ihr seid dann nicht mehr verbunden und seht nichts mehr voneinander.", "Block " + (name || "this person") + "? You will no longer be connected and will not see each other's content."), aktionen: [["Blockieren", () => blockieren(uid, name), "blockieren-ja", true]] }; render();
}
async function blockieren(uid, name) {
  S.dialog = null; render();
  try {
    const da = await baldDa((async () => {
      await schutzAendern((d) => { d.blockiert[uid] = String(name || "Jemand").slice(0, 24); d.code = neuerCode(); });
      await gymEntfreunden(uid, true); schutzAnwenden();
    })());
    S.hinweis = da ? "Blockiert. Aufheben kannst du das in den Einstellungen." : spaeterText("Blockiert wird, sobald es wieder reicht.", "Blocking happens as soon as it improves.");
    if (da && S.ansicht === "freund") return zurueck("feed");
  } catch (e) { S.hinweis = "Blockieren hat nicht geklappt. Bist du online?"; }
  render();
}
async function freigeben(uid) {
  try { await schutzAendern((d) => { delete d.blockiert[uid]; }); S.hinweis = "Nicht mehr blockiert. Schick einen Einladungslink, wenn ihr euch wieder verbinden wollt."; } catch (e) { S.hinweis = "Das hat nicht geklappt. Bist du online?"; }
  render();
}

/* Melden: geht über die Funktion „melden“ als Mail an den Betreiber. Der gemeldete Inhalt verschwindet bei der meldenden Person sofort. */
const MELDE_GRUENDE = [["beleidigung", "Beleidigung oder Mobbing"], ["hass", "Hass oder Diskriminierung"], ["sexuell", "Sexueller Inhalt"], ["gewalt", "Gewalt oder Drohung"], ["rechte", "Mein Foto oder meine Daten"], ["anderes", "Etwas anderes"]];
function meldenFragen(was) { // was = { art: "beitrag" | "kommentar" | "person", uid, name, id?, post?, text? }
  S.dialog = { art: "aktion", titel: "Was stimmt damit nicht?", aktionen: MELDE_GRUENDE.map(([g, text]) => [text, () => melden(was, g), "melden-" + g]) }; render();
}
async function melden(was, grund) {
  S.dialog = null; S.hinweis = "Wird gemeldet …"; render(); let ok = false;
  try {
    const r = await fetch(SERVER + "/.netlify/functions/melden", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + await S.nutzer.getIdToken() },
      body: JSON.stringify({ art: was.art, grund, person: was.uid, name: was.name || "", id: was.id || "", post: was.post || "", text: String(was.text || "").slice(0, 600) }) });
    const j = await r.json().catch(() => null); ok = !!(j && j.ok);
  } catch (e) { /* unten */ }
  if (was.id) { S.schutz = { ...schutzStand(), versteckt: [...(schutzStand().versteckt || []), was.id] }; schutzAnwenden(); schutzAendern((d) => { d.versteckt.push(was.id); }).catch(() => {}); }
  S.hinweis = ok ? "Danke, die Meldung ist angekommen." + (was.id ? " Du siehst den Inhalt nicht mehr." : "") : "Melden hat nicht geklappt. Versuch es später noch einmal" + (KONTAKT ? " oder schreib an " + KONTAKT + "." : ".");
  if (S.dialog || S.ansicht !== "feed") renderLeise(); else render();
}
function fremdAktionen(was) { return [["Melden", () => meldenFragen(was), "melden"], [zwei((was.name || "Person") + " blockieren", "Block " + (was.name || "person")), () => blockierenFragen(was.uid, was.name), "blockieren", true]]; }

/* Konto löschen: Google fragt die Anmeldung noch einmal ab (Firebase verlangt das), erst danach wird gelöscht. */
function kontoWegFragen() { S.wegFrage = null; S.dialog = { art: "konto-weg", lokal: true }; render(); }
function kontoWegDialog(D, zu) {
  if (D.laeuft) return [h("h2", null, "Konto wird gelöscht …"), h("p", { class: "leise", role: "status" }, "Lass das Kraftbuch kurz offen.")];
  return [h("h2", null, "Konto löschen"),
    h("p", null, "Gelöscht werden dein Kraftbuch-Konto, alle Trainings, Pläne, Mahlzeiten, Fotos und Körperwerte, deine Beiträge und Kommentare und alle Freundschaften. Das lässt sich nicht rückgängig machen."),
    h("p", { class: "klein leise" }, HUELLE ? "Dein Google- oder Apple-Konto bleibt. Melde dich vorher auf anderen Geräten ab, sonst laden sie ihren Stand wieder hoch." : "Dein Google-Konto bleibt. Melde dich vorher auf anderen Geräten ab, sonst laden sie ihren Stand wieder hoch."),
    h("div", null, knopf("Vorher Sicherung speichern", sicherungSpeichern, "konto-sicherung", "klein zweit")),
    h("label", { class: "schalter" }, h("span", { class: "dehn" }, "Auch die Daten auf diesem Gerät löschen"), h("input", { type: "checkbox", "data-k": "konto-lokal", checked: D.lokal, onchange: (e) => { D.lokal = e.target.checked; } })),
    D.fehler ? h("p", { class: "fehler klein", role: "alert", "data-k": "konto-fehler" }, D.fehler) : null,
    sicherKnopf("Konto löschen", () => kontoLoeschen(D), "konto-los", "rot breit", "konto", "Endgültig löschen?"), knopf("Abbrechen", zu, "konto-zu", "zweit breit")];
}
async function kontoLoeschen(D) {
  if (!S.nutzer || !FB.fs || D.laeuft) return;
  const u = S.nutzer; D.fehler = null;
  try { if (HUELLE) await huelleBestaetigen(u); else await FB.au.reauthenticateWithPopup(u, new FB.au.GoogleAuthProvider()); }
  catch (e) { const c = (e && e.code) || ""; D.fehler = /popup-closed|cancelled|SIGN_IN_CANCELED/.test(c) ? "Abgebrochen. Es wurde nichts gelöscht." : /mismatch/.test(c) ? (HUELLE ? "Das war ein anderes Konto. Es wurde nichts gelöscht." : "Das war ein anderes Google-Konto. Es wurde nichts gelöscht.") : "Die Anmeldung hat nicht geklappt. Es wurde nichts gelöscht."; return render(); }
  D.laeuft = true; S.kontoWeg = true; clearTimeout(S.syncUhr); render(); // ab hier lädt nichts mehr hoch
  try {
    for (let i = 0; i < 40 && S.sync === "laeuft"; i++) await new Promise((r) => setTimeout(r, 250));
    await kontoDatenLoeschen(FB.fs, FB.db, u.uid);
    await FB.au.deleteUser(u);
  } catch (e) { S.kontoWeg = false; D.laeuft = false; D.fehler = "Das Löschen ist nicht fertig geworden. Bist du online? Tippe noch einmal auf „Konto löschen“."; return render(); }
  const { [u.uid]: meins, ...andere } = ls.get("kb-beiseite", {}), nochWer = Object.keys(andere).length > 0; // ab 3.251: getrennt gehaltene Trainings anderer Konten bleiben, auch ihre Fotos
  if (D.lokal) {
    const bleibt = new Set(Object.values(andere).flatMap((a) => [...Object.keys(a.db.essen || {}), ...Object.keys(a.db.koerper || {}).map((id) => "koerperbild-" + id)]));
    try { const db = await fotoDb(); await new Promise((ok, nein) => { const tx = db.transaction("fotos", "readwrite"), st = tx.objectStore("fotos"), r = st.getAllKeys(); r.onsuccess = () => { for (const id of r.result) if (!bleibt.has(id)) st.delete(id); }; tx.oncomplete = ok; tx.onerror = nein; }); } catch (e) { /* keine Fotos */ }
    for (const sp of [localStorage, sessionStorage]) for (const k of Object.keys(sp)) if (k.startsWith("kb-") && !(k === "kb-beiseite" && nochWer)) sp.removeItem(k);
    if (meins && nochWer) ls.set("kb-beiseite", andere);
    S.db = leereDb(); S.aktiv = null; S.konto = ""; FOTOS.clear();
  } else for (const k of ["kb-schutz", "kb-komm", "kb-feedsicht", "kb-stark", "kb-fotos-oben", "kb-gesichert"]) ls.del(k);
  S.nutzer = S.schutz = S.feed = S.freunde = null; S.komm = {}; S.offen = new Set(); S.mt = {}; S.gymLetzter = null; S.kontoWeg = false; S.dialog = null;
  S.hinweis = "Dein Konto ist gelöscht." + (!D.lokal ? " Deine Trainings auf diesem Gerät sind noch da." : nochWer ? " Die Trainings des anderen Kontos auf diesem Gerät sind noch da." : ""); zeige("training");
}

/* Einstellungen: Datenschutz und Konto */
function schutzTeil() {
  const E = S.db.einst, block = Object.entries(schutzStand().blockiert || {});
  return h("section", { class: "karte stapel", "data-k": "schutz-teil" }, h("h2", null, "Datenschutz und Regeln"),
    h("label", { class: "schalter" }, h("span", { class: "dehn" }, "KI darf Fragen, Pläne und Essensfotos verarbeiten, wenn ich sie abschicke"), h("input", { type: "checkbox", "data-k": "ki-schalter", checked: !!E.kiOk, onchange: (e) => (e.target.checked ? (e.target.checked = false, kiDarf()) : kiAusschalten(false)) })),
    S.nutzer ? h("label", { class: "schalter" }, h("span", { class: "dehn" }, "Gewicht, Körpermaße, Health-Werte und Läufe mit Puls online sichern"), h("input", { type: "checkbox", "data-k": "gesund-schalter", checked: gesundDarf(), onchange: (e) => (e.target.checked ? (e.target.checked = false, zustimmungFragen("gesund-ok")) : gesundNein()) })) : null,
    S.nutzer && !gesundDarf() ? h("p", { class: "klein leise", "data-k": "gesund-stand" }, "Was davon schon online ist, bleibt dort, bis du den Eintrag löschst.") : null,
    h("div", { class: "zeile umbruch" }, knopf("Datenschutz", () => rechtOeffnen("datenschutz"), "zu-datenschutz", "klein zweit"), knopf("Regeln und Hinweise", () => rechtOeffnen("regeln"), "zu-regeln", "klein zweit"),
      KONTAKT ? knopf("Problem melden", problemMelden, "problem-melden", "klein zweit") : null),
    block.length ? h("div", { class: "stapel eng", "data-k": "blockiert-liste" }, h("p", { class: "klein leise" }, "Blockierte Personen"), block.map(([uid, name]) => h("div", { class: "zeile" }, h("span", { class: "dehn", translate: "no" }, name), knopf("Freigeben", () => freigeben(uid), "freigeben-" + uid, "klein zweit")))) : null,
    S.nutzer && kontoWegAn() ? h("div", null, knopf("Konto löschen", kontoWegFragen, "konto-loeschen", "text-knopf rot")) : null);
}
