/* ---------- Eigene Übung mit einer vorhandenen zusammenlegen (ab 3.186) ----------
   Wunsch bei Strong, vor allem nach einem Import. Es wird nichts gelöscht oder umgeschrieben, was sich nicht wiederherstellen lässt:
   Die eigene Übung behält ihren Eintrag und bekommt nur „zu“ (Kennung der anderen Übung). umziehen() rechnet daraus überall die Kennung um und
   merkt sich am Eintrag, woher er kam: x.von = [eigene, andere]. Die Änderungszeit t der Trainings und Vorlagen bleibt dabei bewusst gleich, sonst
   würde beim Abgleich eine noch nicht hochgeladene Änderung eines zweiten Geräts verlieren. umziehen() läuft bei jedem Speichern, beim Start und nach jedem
   Abgleich, deshalb ziehen auch Sätze von einem Gerät mit altem Stand, aus einer alten Sicherung oder einem neuen Import von selbst mit um.
   Trennen setzt „zu“ auf null, dann rechnet dieselbe Funktion zurück. Was danach direkt bei der anderen Übung eingetragen wurde, bleibt dort. */
const unbekannteUebung = (id) => !UEBUNGEN[id] && !KATALOG[id] && (!S.db.uebungen[id] || !!S.db.uebungen[id].weg);
function zielVon(id) { // wohin eine Übung zeigt (auch über mehrere Schritte), sonst sie selbst
  const weg = [id];
  for (;;) {
    const e = S.db.uebungen[weg[weg.length - 1]], z = e && !e.weg && e.zu;
    if (!z || (S.db.uebungen[z] && S.db.uebungen[z].weg)) return weg[weg.length - 1]; // die andere wurde gelöscht: dann gilt wieder die eigene
    if (weg.includes(z)) return weg.slice(weg.indexOf(z)).sort()[0]; // zwei Geräte haben gegenseitig zusammengelegt: überall dieselbe Wahl
    weg.push(z);
  }
}
const istUmgezogen = (id) => zielVon(id) !== id;
const zusammengelegtMit = (uid) => Object.values(S.db.uebungen).filter((e) => e && !e.weg && e.zu && e.id !== uid && zielVon(e.id) === uid);
function umziehen() {
  if (!Object.values(S.db.uebungen).some((e) => e && "zu" in e)) return 0;
  const ziele = new Map(), ziel = (id) => { let z = ziele.get(id); if (z === undefined) ziele.set(id, (z = zielVon(id))); return z; };
  let n = 0;
  const liste = (l) => { for (const x of l || []) {
    if (!x || typeof x.u !== "string") continue;
    const kam = Array.isArray(x.von) && x.von[1] === x.u ? x.von[0] : null, roh = kam || x.u, z = ziel(roh); // x.von gilt nur, solange die Übung danach nicht getauscht wurde
    if (z !== roh) { if (x.u !== z || !kam) { x.u = z; x.von = [roh, z]; n++; } continue; }
    if (!x.von) continue;
    if (kam && unbekannteUebung(kam)) continue; // die eigene Übung gibt es nicht mehr: Verlauf bleibt bei der anderen
    x.u = roh; delete x.von; n++;
  } };
  for (const tr of Object.values(S.db.trainings)) if (tr) liste(tr.uebungen);
  for (const v of Object.values(S.db.vorlagen)) if (v) liste(v.uebungen);
  if (S.aktiv) liste(S.aktiv.uebungen);
  if (n) trCache = { db: null, key: "", liste: [] }; // t ist gleich geblieben, der Zwischenspeicher merkt es sonst nicht
  return n;
}
// Notiz: eigener Text der Übung, darunter die Notizen der zusammengelegten, bis man den Zettel ändert (mit = schon übernommene Stände)
function notizTexte(uid) {
  const N = S.db.notizen || {}, n = N[uid], da = (n && n.mit) || {}, t = n && n.text ? [n.text] : [];
  for (const e of zusammengelegtMit(uid)) { const a = N[e.id]; if (a && a.text && a.text.trim() && (a.t || 0) > (da[e.id] || 0) && !t.some((x) => x.trim() === a.text.trim())) t.push(a.text.trim()); }
  return t.join("\n");
}
function notizSetzen(uid, text) {
  const N = (S.db.notizen = S.db.notizen || {}), mit = {}; for (const e of zusammengelegtMit(uid)) if (N[e.id]) mit[e.id] = N[e.id].t || 0;
  N[uid] = { id: uid, t: jetzt(), text, ...(Object.keys(mit).length ? { mit } : {}) }; sichern();
}
function uebungZaehlen(uid) {
  const r = { trainings: 0, saetze: 0, vorlagen: 0 };
  for (const tr of trainingsNeu()) { const l = tr.uebungen.filter((x) => x.u === uid); if (l.length) { r.trainings++; r.saetze += l.reduce((a, x) => a + x.saetze.length, 0); } }
  for (const v of lebend(S.db.vorlagen)) if ((v.uebungen || []).some((x) => x.u === uid)) r.vorlagen++;
  return r;
}
const nachStand = (e) => Math.max(jetzt(), (e.t || 0) + 1); // auch wenn die Uhr eines anderen Geräts vorging
function uebungZusammenlegen(id, zu) {
  const e = S.db.uebungen[id], E = S.db.einst; zu = zielVon(zu);
  if (!e || e.weg || istUmgezogen(id) || zu === id || unbekannteUebung(zu)) return false;
  // Einstellungen je Übung: nur ergänzen, was bei der anderen fehlt, und merken, damit Trennen es wieder herausnimmt
  const dazu = {}, neuDort = !uebungZaehlen(zu).trainings;
  // ab 3.204: auch der Gewichtsschritt zieht um, sonst schlug die App danach wieder Gewichte vor, die es am Gerät nicht gibt. Nur bei gleicher Einheit.
  for (const f of ["fav", "ziele", "lb", "schrittJe"]) { const w = (E[f] || {})[id]; if (w && !(E[f] || {})[zu] && (f !== "lb" || neuDort) && (f !== "schrittJe" || istLb(id) === istLb(zu))) { dazu[f] = w; E[f] = { ...E[f], [zu]: w }; E.t = jetzt(); } }
  e.zu = zu; e.dazu = dazu; e.t = nachStand(e); sichern(); return true;
}
function uebungTrennen(id) {
  const e = S.db.uebungen[id], E = S.db.einst; if (!e || e.weg || !e.zu) return false;
  for (const [f, w] of Object.entries(e.dazu || {})) if ((E[f] || {})[e.zu] === w) { E[f] = { ...E[f] }; delete E[f][e.zu]; E.t = jetzt(); }
  e.zu = null; delete e.dazu; e.bleibt = true; /* importReparatur lässt sie */ e.t = nachStand(e); sichern(); return true;
}

/* Oberfläche: Knopf auf der Seite der eigenen Übung → andere wählen → prüfen und bestätigen. Trennen später auf der Seite der anderen Übung. */
function zusammenKnopf(u) {
  return knopf("Mit anderer Übung zusammenlegen", () => { S.dialog = { art: "zusammen", id: u.id }; render(); }, "ue-zusammen", "zweit breit");
}
function zusammenVorschlaege(u) { // sichere Treffer, dann gemeinsame Wörter im Namen; ein seltenes Wort („Butterfly“) zählt mehr als ein häufiges („Maschine“)
  const alle = alleUebungen().filter((x) => x.id !== u.id), punkte = new Map();
  for (const w of new Set(suchForm(u.name).split(" ").filter((x) => x.length > 2))) {
    const da = alle.filter((x) => { const p = suchPunkte(x, [w]); return p != null && p < 10; }); for (const x of da) punkte.set(x, (punkte.get(x) || 0) + 1 / da.length);
  }
  const wert = (x) => punkte.get(x) * (x.gruppe === u.gruppe ? 1.5 : 1) * (x.geraet === u.geraet ? 1.3 : 1) * (x.selten ? 0.5 : 1);
  const best = Math.max(0, ...[...punkte.keys()].map(wert)), nah = [...punkte.keys()].filter((x) => wert(x) > best * 0.15).sort((a, b) => wert(b) - wert(a) || a.name.length - b.name.length).slice(0, 4).map((x) => x.id);
  const imp = importVorschlaege(u.name); return [...new Set([importSicher(u.name), imp.nah ? imp.ids[0] : null, ...nah.slice(0, 2), ...imp.ids, ...nah])].filter((id) => id && id !== u.id && !istUmgezogen(id) && !unbekannteUebung(id)).slice(0, 4).map(uebung);
}
function zusammenDialog(D, zu) {
  const u = uebung(D.id);
  if (!D.ziel) {
    const liste = h("div", { class: "wahl-liste", "data-k": "wahl-liste" });
    const zeile = (z, vor) => h("button", { type: "button", class: "zeile ue-zeile", "data-k": "zus-" + (vor || "") + z.id, onclick: () => { D.ziel = vor ? z.id : bevorzugteVariante(z.id); render(); } }, daumen(z.id),
      h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, vor ? z.name : listenName(z)), h("span", { class: "klein leise" }, vor ? z.gruppe + " · " + (GERAETE[z.geraet] || "") : listenUnter(z))), ic("rechts"));
    const fuellen = () => { const suche = suchForm(D.suche || ""), vor = suche ? [] : zusammenVorschlaege(u), titel = (t) => h("p", { class: "wahl-titel klein leise fett" }, t);
      liste.replaceChildren(...uebersetzt(vor.length ? [titel("Passt vielleicht"), ...vor.map((z) => zeile(z, "v-")), titel("Alle Übungen")] : []),
        ...mitMehr(uebungenTreffer(D.suche || "", null, !!suche).filter((z) => z.id !== u.id), (z) => zeile(z))); };
    fuellen();
    return [h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Womit zusammenlegen?"), h("button", { type: "button", class: "text-knopf", "data-k": "dialog-zu", onclick: zu }, "Abbrechen")),
      h("p", { class: "klein leise" }, h("span", { translate: "no" }, "„" + u.name + "“"), " ", h("span", null, "geht in der Übung auf, die du hier wählst.")),
      h("input", { class: "suche", type: "search", "data-k": "zus-suche", placeholder: "Übung suchen", "aria-label": "Übung suchen", value: D.suche || "", oninput: (e) => { D.suche = e.target.value; fuellen(); } }), liste];
  }
  const z = uebung(D.ziel), a = uebungZaehlen(u.id), b = uebungZaehlen(z.id), ea = standardBereich(u.id).einheit, eb = standardBereich(z.id).einheit;
  const doppelt = lebend(S.db.vorlagen).filter((v) => (v.uebungen || []).some((x) => x.u === u.id) && (v.uebungen || []).some((x) => x.u === z.id)).length;
  const menge = (n, eins, viele) => n + " " + (n === 1 ? eins : viele);
  const inhalt = (r) => [menge(r.trainings, "Training", "Trainings"), menge(r.saetze, "Satz", "Sätze"), menge(r.vorlagen, "Vorlage", "Vorlagen")].join(" · ");
  const kasten = (x, r, k) => h("div", { class: "karte zeile", "data-k": k }, daumen(x.id), h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, x.name), h("span", { class: "klein leise" }, inhalt(r))));
  return [h("h2", null, "Zusammenlegen?"),
    h("div", { class: "zusammen-paar" }, kasten(u, a, "zus-von"), h("span", { class: "zusammen-pfeil", "aria-hidden": "true" }, ic("rechts")), kasten(z, b, "zus-nach")),
    variantenAuswahl(z, (id) => { D.ziel = id; render(); }, "zus-variante"),
    h("p", { class: "leise" }, "Verlauf, Vorlagen und Notiz ziehen um. Es geht kein Satz verloren, und du kannst es später wieder trennen."),
    ea !== eb ? h("p", { class: "klein zusammen-achtung", "data-k": "zus-einheit" }, "Achtung: Die eine zählt " + EINHEIT_NAME[ea] + ", die andere " + EINHEIT_NAME[eb] + ". Deine Zahlen bleiben, wie sie sind.") : null,
    istHilfe(z.id) ? h("p", { class: "klein zusammen-achtung", "data-k": "zus-hilfe" }, "Achtung: Bei der anderen Übung ist das Gewicht Hilfe. Weniger gilt dort als besser.") : null,
    doppelt ? h("p", { class: "klein zusammen-achtung", "data-k": "zus-doppelt" }, doppelt === 1 ? "In einer Vorlage stehen beide. Dort kommt die Übung danach zweimal vor." : "In " + doppelt + " Vorlagen stehen beide. Dort kommt die Übung danach zweimal vor.") : null,
    knopf("Zusammenlegen", () => { const id = u.id, ziel = z.id; S.dialog = null;
      if (uebungZusammenlegen(id, ziel)) { rueckMerken("Zusammengelegt.", () => { uebungTrennen(id); zeige("uebung", { id }); }); zeige("uebung", { id: ziel }); } else render(); }, "zus-ja", "haupt breit"),
    knopf("Andere wählen", () => { D.ziel = null; render(); }, "zus-andere", "zweit breit"), knopf("Abbrechen", zu, "zus-nein", "text-knopf breit")];
}
function zusammengelegtTeil(uid) {
  const l = zusammengelegtMit(uid); if (!l.length) return null;
  return klappTeil("zusammengelegt", "Zusammengelegt", l.length === 1 ? "mit einer eigenen Übung" : "mit " + l.length + " eigenen Übungen", () => h("section", { class: "karte stapel", "data-k": "zusammengelegt" },
    l.map((e) => h("div", { class: "zeile umbruch" }, h("span", { class: "dehn fett", translate: "no" }, e.name),
      sicherKnopf("Wieder trennen", () => { uebungTrennen(e.id); S.hinweis = "Wieder getrennt."; zeige("uebung", { id: e.id }); }, "trennen-" + e.id, "zweit klein", "trennen-" + e.id, "Wirklich trennen?"))),
    h("p", { class: "klein leise" }, "Beim Trennen geht alles zurück, was von dort kam. Was du seitdem hier eingetragen hast, bleibt hier.")));
}
