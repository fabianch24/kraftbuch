/* ---------- Vorlage oder Plan per Link teilen (ab 3.157) ----------
   Ohne Datenbank: Alles steht gepackt hinter dem # der Adresse (…/#teilen=z.…), das geht an keinen Server. Im Link stehen nur Namen, Übungen,
   Sätze, Wiederholungen, Pausen, Supersätze und Aufwärmsätze, keine Trainings, Gewichte oder Körperdaten.
   Ein Link kann von Fremden kommen: Alles wird geprüft und begrenzt, nur als Text angezeigt, erst nach der Vorschau übernommen,
   und Übernehmen legt immer Neues an (nichts Vorhandenes wird überschrieben). */
const TEILEN_MAX = { link: 20000, bytes: 100000, tage: 14, uebungen: 30 };
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ausB64url = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
// Text aus dem Link: ohne Steuerzeichen und Richtungsumkehrer, gekürzt
const teilText = (x, max) => (typeof x === "string" ? x.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() : "");
const teilZahl = (x, von, bis) => (Number.isInteger(x) && x >= von && x <= bis ? x : null);

// ab 3.182: feste Notiz der Vorlage, Zeilen bleiben erhalten
const teilNotiz = (x) => (typeof x === "string" ? x.slice(0, 1000).split("\n").map((z) => teilText(z, 300)).filter(Boolean).join("\n").slice(0, 300).trim() : "");
function teilPaket(art, name, vorlagen) {
  const e = {}, t = vorlagen.map((v) => {
    const gruppen = [], no = teilNotiz(v.notiz);
    return { n: v.name, ...(no ? { no } : {}), u: v.uebungen.slice(0, TEILEN_MAX.uebungen).map((x) => {
      const eigen = S.db.uebungen[x.u]; if (eigen && !eigen.weg && !UEBUNGEN[x.u]) e[x.u] = [eigen.name, eigen.gruppe, eigen.geraet];
      if (x.ss && !gruppen.includes(x.ss)) gruppen.push(x.ss);
      const z = [x.u, x.saetze || 3, x.ziel || null, x.bis || null, x.pause || null, x.ss ? gruppen.indexOf(x.ss) + 1 : 0, x.aw == null ? null : x.aw, x.pausen || null, x.wpausen || null, x.drop || null];
      while (z.length > 2 && !z[z.length - 1] && z[z.length - 1] !== 0) z.pop();
      return z; }) };
  });
  return { k: art, n: name, t, e };
}
async function teilenLink(paket) {
  const roh = new TextEncoder().encode(JSON.stringify(paket));
  let art = "j", bytes = roh;
  if (window.CompressionStream) { art = "z"; bytes = new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); }
  return teilAdresse("teilen.html", "#teilen=" + art + "." + b64url(bytes));
}
async function teilEntpacken(art, daten) {
  const bytes = ausB64url(daten);
  if (art === "j") return bytes.length <= TEILEN_MAX.bytes ? new TextDecoder().decode(bytes) : null;
  const leser = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), teile = [];
  for (let n = 0; ;) { const { done, value } = await leser.read(); if (done) break; n += value.length; if (n > TEILEN_MAX.bytes) { leser.cancel(); return null; } teile.push(value); }
  return new Blob(teile).text();
}
// Geprüftes Paket oder null. Unbekannte Übungen fallen weg und werden gezählt (fehlt).
function teilPruefen(p) {
  if (!p || typeof p !== "object" || !Array.isArray(p.t)) return null;
  const roh = p.e && typeof p.e === "object" ? p.e : {}, eigene = new Map();
  let fehlt = 0;
  const bekannt = (id) => {
    if (typeof id !== "string") return false;
    if (Object.hasOwn(roh, id)) {
      const [name, gruppe, geraet] = Array.isArray(roh[id]) ? roh[id] : [], n = teilText(name, 60);
      if (!n) return false;
      eigene.set(id, { name: n, gruppe: GRUPPEN.includes(gruppe) ? gruppe : "Ganzkörper", geraet: typeof geraet === "string" && Object.hasOwn(GERAETE, geraet) ? geraet : "so" });
      return true;
    }
    return Object.hasOwn(UEBUNGEN, id) || Object.hasOwn(KATALOG, id);
  };
  const tage = p.t.slice(0, TEILEN_MAX.tage).map((t, i) => {
    const liste = t && Array.isArray(t.u) ? t.u.slice(0, TEILEN_MAX.uebungen) : [];
    const uebungen = [];
    for (const z of liste) {
      if (!Array.isArray(z) || !bekannt(z[0])) { fehlt++; continue; }
      const x = { u: z[0], saetze: teilZahl(z[1], 1, 12) || 3 }, ziel = teilZahl(z[2], 1, 300), bis = teilZahl(z[3], 1, 300), pause = teilZahl(z[4], 10, 900), ss = teilZahl(z[5], 1, 30), aw = teilZahl(z[6], 0, 3);
      if (ziel) x.ziel = ziel; if (bis && (!ziel || bis >= ziel)) x.bis = bis; if (pause) x.pause = pause; if (ss) x.ss = ss; if (aw != null) x.aw = aw;
      for (const [feld, l] of [["pausen", z[7]], ["wpausen", z[8]]]) if (Array.isArray(l)) { const p = pausenKurz(l.slice(0, 20).map((s) => teilZahl(s, 10, 900))); if (p) x[feld] = p; } // ab 3.158
      if (Array.isArray(z[9])) { const d = [...new Set(z[9].slice(0, 12).map((i) => (Number.isInteger(i) && i >= 0 && i < x.saetze ? i : null)).filter((i) => i != null))].sort((a, b) => a - b); if (d.length) x.drop = d; } // ab 3.232
      uebungen.push(x);
    }
    const notiz = teilNotiz(t && t.no);
    return { name: teilText(t && t.n, 40) || "Tag " + (i + 1), uebungen, ...(notiz ? { notiz } : {}) };
  }).filter((t) => t.uebungen.length);
  if (!tage.length) return null;
  const art = p.k === "p" ? "p" : "v";
  return { art, name: teilText(p.n, 40) || tage[0].name, tage: art === "p" ? tage : tage.slice(0, 1), eigene, fehlt };
}
async function teilLesen(text) {
  const m = String(text || "").slice(0, TEILEN_MAX.link + 500).match(/#teilen=([zj])\.([A-Za-z0-9_-]+)/);
  if (!m || m[0].length > TEILEN_MAX.link) return null;
  try { await KATALOG_DA; const j = await teilEntpacken(m[1], m[2]); return j == null ? null : teilPruefen(JSON.parse(j)); }
  catch (e) { return null; }
}
async function teilenEmpfangen(text) {
  const g = await teilLesen(text);
  if (g) S.dialog = { art: "geteilt", g, link: teilAdresse("teilen.html", String(text).match(/#teilen=[zj]\.[A-Za-z0-9_-]+/)[0]) };
  else S.hinweis = Object.keys(KATALOG).length ? "Der Link ist unvollständig oder unlesbar. Lass ihn dir noch einmal schicken." : "Die Übungen sind noch nicht geladen. Öffne den Link noch einmal mit Internet.";
  render();
}
function teilenAusAdresse() {
  if (!/^#teilen=/.test(location.hash)) return;
  const text = location.hash; history.replaceState(null, "", location.pathname + location.search);
  teilenEmpfangen(text);
}
// Am iPhone öffnet ein Link Safari, die App vom Home-Bildschirm hat einen eigenen Speicher: dort den kopierten Link einfügen
async function teilenEinfuegen() {
  let t = ""; try { t = await navigator.clipboard.readText(); } catch (e) { /* gleich nachfragen */ }
  if (!/#teilen=/.test(t)) t = prompt(enText("Hier den Link einfügen:")) || "";
  if (!t) return;
  if (!/#teilen=/.test(t)) { S.hinweis = "Das ist kein Link zu einer Vorlage oder einem Plan."; return render(); }
  teilenEmpfangen(t);
}
async function teilKopieren(link) {
  try { await navigator.clipboard.writeText(link); S.hinweis = "Link kopiert."; } catch (e) { prompt(enText("Link zum Kopieren:"), link); }
  render();
}

// Übernehmen: immer neue Kennungen. Eigene Übungen mit gleichem Namen und Gerät werden mitbenutzt statt doppelt angelegt.
function geteiltNehmen(g) {
  const neuId = new Map();
  for (const [alt, e] of g.eigene) {
    const da = Object.values(S.db.uebungen).find((u) => !u.weg && u.geraet === e.geraet && u.name.toLowerCase() === e.name.toLowerCase());
    const id = da ? da.id : "eigen-" + neueId();
    if (!da) S.db.uebungen[id] = { id, ...e, eigen: true, t: jetzt() };
    neuId.set(alt, id);
  }
  const alsPlan = g.art === "p" && !aktiverPlan(), pid = alsPlan ? "plan-" + neueId() : null;
  const namen = new Set(lebend(S.db.vorlagen).map((v) => v.name));
  const ids = g.tage.map((t, i) => {
    const id = pid ? pid + "-" + (i + 1) : neueId(), gruppen = new Map();
    const uebungen = t.uebungen.map((x) => {
      const y = { ...x, u: neuId.get(x.u) || x.u };
      if (!y.ziel) { const b = standardBereich(y.u); y.ziel = b.ziel; y.bis = y.bis >= b.ziel ? y.bis : b.bis; }
      if (y.ss) { if (!gruppen.has(y.ss)) gruppen.set(y.ss, "ss-" + neueId()); y.ss = gruppen.get(y.ss); }
      return y;
    });
    const v = { id, name: namen.has(t.name) && !pid ? (t.name.slice(0, 30) + " (geteilt)") : t.name, t: jetzt(), uebungen };
    if (t.notiz) v.notiz = t.notiz;
    if (pid) v.plan = pid; else if (g.art === "p") v.ordner = g.name.slice(0, 30);
    S.db.vorlagen[id] = v; return id;
  });
  if (alsPlan) S.db.plan = { id: pid, name: g.name, t: jetzt(), tage: ids, naechster: 0 };
  ls.set("kb-vorlagen-auf", true); S.dialog = null; sichern(); zeige("training");
  S.hinweis = alsPlan ? "„" + g.name + "“ ist jetzt dein Plan. Oben steht das erste Training." : g.art === "p" ? "Die Tage stehen bei deinen Vorlagen im Ordner „" + g.name.slice(0, 30) + "“." : "„" + g.name + "“ ist jetzt bei deinen Vorlagen.";
  render();
}

async function teilenOeffnen(art, name, vorlagen) {
  const voll = vorlagen.filter((v) => v && !v.weg && v.uebungen.length);
  if (!voll.length) { S.hinweis = "Füge erst Übungen hinzu."; return render(); }
  const link = await teilenLink(teilPaket(art, name, voll));
  if (link.length > TEILEN_MAX.link) { S.hinweis = "Das ist zu groß für einen Link."; return render(); }
  S.dialog = { art: "teilen", name, link, plan: art === "p" }; render();
}
function teilenDialog(D, zu) {
  const senden = async () => {
    try { await navigator.share({ title: "Kraftbuch", text: enText(D.plan ? "Mein Trainingsplan" : "Meine Vorlage") + " „" + enText(D.name) + "“ " + enText("im Kraftbuch"), url: D.link }); }
    catch (e) { if (!e || e.name !== "AbortError") teilKopieren(D.link); }
  };
  return [h("h2", null, "„", h("span", { translate: "no" }, D.name), "“ teilen"),
    h("p", { class: "klein leise" }, "Im Link stehen nur Namen, Übungen, Sätze, Wiederholungen und Pausen. Keine Trainings, Gewichte oder Körperdaten."),
    navigator.share ? knopf([ic("teilen"), "Link senden"], senden, "teil-senden", "haupt breit") : null,
    knopf("Link kopieren", () => teilKopieren(D.link), "teil-kopieren", (navigator.share ? "zweit" : "haupt") + " breit"),
    knopf("Fertig", zu, "teil-zu", "zweit breit")];
}
function geteiltDialog(D, zu) {
  const g = D.g, plan = g.art === "p", alsPlan = plan && !aktiverPlan();
  const name = (x) => { const e = g.eigene.get(x.u); return e ? e.name : uebung(x.u).name; };
  const werte = (x) => { const b = x.ziel ? x : g.eigene.has(x.u) ? null : standardBereich(x.u); return b ? x.saetze + " × " + b.ziel + (b.bis > b.ziel ? "–" + b.bis : "") : x.saetze + (x.saetze === 1 ? " Satz" : " Sätze"); };
  const ios = HANDY_IOS && !navigator.standalone && FREMD_APP === null && !HUELLE;
  return [h("p", { class: "klein fett leise" }, plan ? "Geteilter Plan, " + g.tage.length + (g.tage.length === 1 ? " Trainingstag" : " Trainingstage") : "Geteilte Vorlage"),
    h("h2", { translate: "no" }, g.name),
    fremdKarte(D.link),
    h("div", { class: "stapel", "data-k": "geteilt-inhalt" }, g.tage.map((t) => h("div", { class: "stapel eng" }, plan ? h("h3", { translate: "no" }, t.name) : null,
      t.notiz ? h("p", { class: "klein leise", translate: "no", "data-k": "geteilt-notiz" }, t.notiz) : null,
      h("ul", { class: "plan-liste" }, t.uebungen.map((x) => h("li", { class: "plan-ue" + (x.ss ? " im-supersatz" : "") }, h("span", { class: "zahl" }, werte(x)), h("span", { class: "dehn", translate: "no" }, name(x)))))))),
    g.fehlt ? h("p", { class: "klein leise", "data-k": "geteilt-fehlt" }, g.fehlt + (g.fehlt === 1 ? " Übung kennt dein Kraftbuch nicht und fehlt." : " Übungen kennt dein Kraftbuch nicht und fehlen.")) : null,
    h("p", { class: "klein leise" }, alsPlan ? "Wird dein Plan. Deine Vorlagen bleiben, wie sie sind." : plan ? "Die Tage kommen als neue Vorlagen dazu. Dein Plan bleibt." : "Kommt als neue Vorlage dazu. Nichts wird überschrieben."),
    knopf(alsPlan ? "Als meinen Plan übernehmen" : "Zu meinen Vorlagen hinzufügen", () => geteiltNehmen(g), "geteilt-nehmen", "haupt breit"),
    ios ? h("div", { class: "stapel eng" }, h("p", { class: "klein leise" }, "Du nutzt Kraftbuch als App auf dem Home-Bildschirm? Dann kopiere den Link und füge ihn dort unter Vorlagen › Fertige ein."),
      knopf("Link kopieren", () => teilKopieren(D.link), "geteilt-kopieren", "zweit breit")) : null,
    knopf("Abbrechen", zu, "geteilt-zu", "zweit breit")];
}
Object.assign(window.__kb, { teilPaket, teilenLink, teilLesen }); // für die Tests
