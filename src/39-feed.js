/* ---------- Feed (ab 3.15, Fabians Wunsch „Feed, in dem Nutzer ihre Workouts mit Bild posten, ähnlich wie Strava“) ----------
   Wer angemeldet ist, postet ein beendetes Training mit optionalem Foto und kurzem Text. Ab 3.21 sehen nur die eigenen Freunde die Posts (Feld „sicht“), die neuesten zuerst.
   Firebase Storage gibt es nur im kostenpflichtigen Blaze-Tarif. Deshalb verkleinert der Browser das Foto (JPEG, höchstens 1080 px, unter
   BILD_MAX Zeichen) und es liegt als data:-Adresse direkt im Post-Dokument feed/<uid>_<training> (Firestore erlaubt 1 MB pro Dokument).
   Regel „feed“ in src/firestore.rules: lesen alle Angemeldeten, schreiben und löschen nur die Person selbst, „Stark“ (likes) darf jede:r nur für sich setzen. */
const FEED = "feed", FEED_SEITE = 10, FEED_MAX = 100, BILD_MAX = 400000;
// Ab 3.21 (Fabian: Feed „nur meine Freunde“): Jeder Post trägt „sicht“ = eigene Kennung und die der Freunde. Die Regel lässt nur diese lesen,
// der Feed fragt mit array-contains nach der eigenen Kennung (ohne Sortierung in Firestore, sonst bräuchte es einen eigenen Index) und sortiert im Browser.
// Ändern sich die Freunde, bekommen die eigenen Posts die neue Liste (feedSichtAbgleich), so sehen neue Freunde auch ältere Posts.
async function sichtListe() {
  if (!S.freunde || !S.freunde.liste || jetzt() - S.freunde.t > 5000) await freundeLaden(); // ab 3.178: frisch, sonst sahen gerade dazugekommene Freunde den Post nicht
  const l = ((S.freunde && S.freunde.liste) || []).map((x) => x.uid).filter(Boolean);
  return [S.nutzer.uid, ...[...new Set(l)].sort()].slice(0, 300);
}
// ab 3.237: geht alle eigenen Beiträge durch (seitenweise, wegen der Fotos darin) und nacheinander, damit ein älterer Lauf nie einen neueren überschreibt.
// Bricht er ab (kein Netz, Liste ändert sich), bleibt kb-feedsicht alt und das nächste Laden der Freunde holt es nach.
let sichtLauf = Promise.resolve();
function feedSichtAbgleich() { return (sichtLauf = sichtLauf.then(sichtAbgleichen)); }
const SICHT_SEITE = 20;
function sichtSoll() {
  if (!S.nutzer || S.kontoWeg || !FB.fs || !S.freunde || !S.freunde.t || S.freunde.fehler) return null;
  return [S.nutzer.uid, ...[...new Set(S.freunde.liste.map((x) => x.uid).filter(Boolean))].sort()].slice(0, 300);
}
async function sichtAbgleichen() {
  const soll = sichtSoll(); if (!soll) return;
  const ich = soll[0], text = JSON.stringify(soll), schluessel = "alle:" + ich + ":" + soll.join(","), gilt = () => JSON.stringify(sichtSoll()) === text;
  if (ls.get("kb-feedsicht", "") === schluessel) return;
  try {
    for (let letzter = null; ;) {
      const snap = await FB.fs.getDocs(FB.fs.query(FB.fs.collection(FB.db, FEED), FB.fs.where("uid", "==", ich), ...(letzter ? [FB.fs.startAfter(letzter)] : []), FB.fs.limit(SICHT_SEITE)));
      for (const d of snap.docs) { if (!gilt()) return; if (JSON.stringify(d.data().sicht || []) !== text) await FB.fs.updateDoc(feedDok(d.id), { sicht: soll }); }
      if (snap.docs.length < SICHT_SEITE) break; letzter = snap.docs[snap.docs.length - 1];
    }
    if (gilt()) ls.set("kb-feedsicht", schluessel);
  } catch (e) { /* nächstes Mal */ }
}
// ab 3.237: Im Feed stehen nur eigene Beiträge und die von Freunden. Ist jemand noch nicht in der Liste (gerade erst verbunden), wird sie einmal frisch geholt.
const vonFreund = (p) => p.uid === S.nutzer.uid || ((S.freunde || {}).liste || []).some((x) => x.uid === p.uid);
async function nurFreunde(posts) {
  freundeAusSpeicher();
  if (!posts.every(vonFreund) && (!S.freunde || S.freunde.fehler || jetzt() - S.freunde.t > 5000)) await freundeLaden();
  return S.nutzer ? posts.filter(vonFreund) : [];
}
// ab 3.237: „Stark“ auf fremden Beiträgen steht auch privat bei einem selbst (nutzer/<uid>/daten/kommentare, Feld stark), damit „Konto löschen“ es überall findet
function starkMerken(ids, weg) {
  return FB.fs.setDoc(FB.fs.doc(FB.db, "nutzer", S.nutzer.uid, "daten", "kommentare"), { stark: weg ? FB.fs.arrayRemove(...ids) : FB.fs.arrayUnion(...ids) }, { merge: true });
}
function starkNachtragen(posts) { // was vor dieser Version schon „Stark“ war
  const ich = S.nutzer.uid, ids = posts.filter((p) => p.uid !== ich && (p.likes || []).includes(ich)).map((p) => p.id).sort(), stand = ich + ":" + ids.join(",");
  if (!ids.length || S.kontoWeg || ls.get("kb-stark", "") === stand) return;
  starkMerken(ids).then(() => ls.set("kb-stark", stand), () => {});
}
// ab 3.237: ein Beitrag geht immer samt Kommentaren. Ohne Netz wartet das, bis wieder eins da ist (sonst sähe die Liste der Kommentare leer aus).
async function beitragLoeschen(id) {
  const ich = S.nutzer.uid, holen = FB.fs.getDocsFromServer || FB.fs.getDocs; let docs = [];
  for (;;) {
    if (!S.nutzer || S.nutzer.uid !== ich) throw new Error("abgemeldet");
    try { docs = (await holen(FB.fs.query(kommSammlung(id)))).docs; break; }
    catch (e) { if (verweigert(e)) break; if (!/unavailable|offline|network/i.test(String((e && e.code) || "") + String((e && e.message) || ""))) throw e; }
    await new Promise((r) => setTimeout(r, 2000));
  }
  await Promise.all(docs.map((k) => FB.fs.deleteDoc(FB.fs.doc(FB.db, FEED, id, "kommentare", k.id))));
  await FB.fs.deleteDoc(feedDok(id));
}
// ab 3.252: Beiträge beim Laden in Form bringen, wie den Wochenstand (wochenPruefen in 38-freunde.js)
function beitragPruefen(p) {
  const aus = { ...p, uid: textGut(p.uid, 128), name: textGut(p.name, 24), titel: textGut(p.titel, 60), text: textGut(p.text, 500), tr: textGut(p.tr, 40), t: zeitGut(p.t) };
  for (const [k, max] of [["dauer", 1440], ["saetze", 1000], ["kg", 1e7]]) if (p[k] != null) aus[k] = zahlGut(p[k], max);
  const texte = (l, max, n) => (Array.isArray(l) ? l : []).filter((x) => typeof x === "string" && x).map((x) => x.slice(0, max)).slice(0, n);
  aus.likes = texte(p.likes, 128, 1000); aus.begl = texte(p.begl, 128, 6); aus.uebungen = texte(p.uebungen, 60, 12);
  aus.mit = objekteGut(p.mit).map((m) => ({ n: textGut(m.n, 30), ...(typeof m.uid === "string" ? { uid: m.uid } : {}) })).filter((m) => m.n.trim()).slice(0, 6);
  aus.sterne = Number.isInteger(p.sterne) && p.sterne >= 1 && p.sterne <= 5 ? p.sterne : 0;
  const mak = p.mak && typeof p.mak === "object" ? p.mak : {}; aus.mak = {};
  for (const k of ["kcal", "eiweiss", "kohlenhydrate", "fett"]) if (Number.isFinite(mak[k]) && mak[k] >= 0) aus.mak[k] = Math.min(mak[k], 1e5);
  return aus;
}
function feedAusSpeicher() { const c = cacheHolen("kb-feed"); return Array.isArray(c) ? objekteGut(c).filter((p) => typeof p.id === "string").map(beitragPruefen) : null; }
const feedDok = (id) => FB.fs.doc(FB.db, FEED, id);
// ab 3.227: Ohne Netz meldet Firestore ein Speichern erst, wenn wieder eins da ist. Vorher blieb „Wird gepostet …“ oder die Löschfrage stehen.
// Darum wartet die Oberfläche nur kurz: true = angekommen, false = geht später raus (solange das Kraftbuch offen bleibt). Ein späterer Fehler wird gemeldet.
function baldDa(arbeit) {
  return new Promise((ok, nein) => {
    let spaet = false;
    const uhr = setTimeout(() => { spaet = true; ok(false); }, navigator.onLine === false ? 1000 : 8000);
    arbeit.then(() => { clearTimeout(uhr); if (!spaet) ok(true); }, (e) => { clearTimeout(uhr); if (!spaet) return nein(e); S.hinweis = zwei("Ein Schritt von vorhin hat doch nicht geklappt.", "One of your earlier actions did not go through."); render(); });
  });
}
const spaeterText = (de, en) => zwei("Gerade kein gutes Netz. " + de + " Lass das Kraftbuch so lange offen.", "Weak connection. " + en + " Keep Kraftbuch open until then.");
const beitragDa = (id) => !!S.nutzer && ((S.feed || {}).posts || feedAusSpeicher() || []).some((p) => p.id === S.nutzer.uid + "_" + id);

// Foto im Browser verkleinern: längste Seite 1080 px, JPEG; wird die Datei zu groß, kleiner und stärker komprimiert
async function bildVerkleinern(datei) {
  const url = URL.createObjectURL(datei);
  try {
    const img = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nein(new Error("Bild")); i.src = url; });
    let seite = 1080, q = 0.82, daten = null;
    for (let n = 0; n < 7; n++) {
      const f = Math.min(1, seite / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * f)); c.height = Math.max(1, Math.round(img.naturalHeight * f));
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      daten = c.toDataURL("image/jpeg", q);
      if (daten.length <= BILD_MAX) return daten;
      seite = Math.round(seite * 0.82); q = Math.max(0.55, q - 0.07);
    }
    return null;
  } finally { URL.revokeObjectURL(url); }
}

function postVon(tr, text, bild) {
  const uebungen = tr.uebungen.map((x) => String(uebung(x.u).name).slice(0, 60)).slice(0, 12);
  const d = { uid: S.nutzer.uid, name: meinName(), t: jetzt(), titel: String(tr.name || "Training").slice(0, 60), dauer: Math.min(1440, Math.max(0, Math.round(((tr.ende || jetzt()) - tr.start) / 60000))),
    saetze: Math.min(1000, tr.uebungen.reduce((a, x) => a + x.saetze.filter(zaehlt).length, 0)), kg: Math.min(10000000, Math.round(volumen(tr))), uebungen, tr: String(tr.id).slice(0, 40) };
  const t = String(text || "").trim().slice(0, 500); if (t) d.text = t;
  if (bild) d.bild = bild;
  if (tr.sterne >= 1 && tr.sterne <= 5) d.sterne = Math.round(tr.sterne); // ab 3.111 (Fabian): vergebene Sterne im Beitrag
  mitAnPost(d, mitListe(tr));
  return d;
}
// ab 3.139 (Fabian: „bei Läufen soll man auch ein Foto im Feed posten“): nur Felder, die die Feed-Regel schon erlaubt. Puls und Notiz bleiben privat.
const laufEintrag = (id) => { const e = String(id).startsWith("lauf-") && S.db.koerper[id]; return e && !e.weg && e.lauf ? e : null; };
const laufTitel = (l) => (l.art || "Lauf") + (laufKm(l) > 0 ? ", " + kgText(Math.round(laufKm(l) * 100) / 100) + " km" : "");
function laufPostVon(e, text, bild) {
  const l = e.lauf, sek = laufSek(l), tempo = laufTempo(sek, laufKm(l));
  const d = { uid: S.nutzer.uid, name: meinName(), t: jetzt(), titel: laufTitel(l).slice(0, 60), tr: String(e.id).slice(0, 40), uebungen: [tempo, l.hm ? l.hm + " Höhenmeter" : ""].filter(Boolean) };
  if (sek > 0) d.dauer = Math.min(1440, Math.round(sek / 60));
  const t = String(text || "").trim().slice(0, 500); if (t) d.text = t;
  if (bild) d.bild = bild;
  return d;
}
// ab 3.111 (Fabian: „mit wem man trainiert hat“ und beim Essen „mit Person XY“, dann soll der Beitrag auch im Profil der Person stehen): mit = Namen, begl = Kennungen der Begleitung aus der App
function mitAnPost(d, liste) {
  const mit = liste.filter((m) => m && m.n).slice(0, 6).map((m) => ({ n: String(m.n).slice(0, 30), ...(m.uid ? { uid: String(m.uid).slice(0, 60) } : {}) }));
  if (mit.length) d.mit = mit;
  const begl = [...new Set(mit.map((m) => m.uid).filter((u) => u && u !== d.uid))]; if (begl.length) d.begl = begl;
}
// ab 3.111: Sind die neuen Felder in den Regeln noch nicht veröffentlicht, wird der Post ohne sie angelegt statt gar nicht
async function feedSchreiben(id, post) {
  try { await FB.fs.setDoc(feedDok(id), post); }
  catch (e) {
    if (!verweigert(e) || !["sterne", "mak", "mit", "begl"].some((k) => k in post)) throw e;
    const alt = { ...post }; for (const k of ["sterne", "mak", "mit", "begl"]) delete alt[k];
    await FB.fs.setDoc(feedDok(id), alt);
  }
}
// ab 3.250 (Fabian: „die Fortschrittsfotos auch in den Feed posten“): nur das eine angetippte Foto geht online, mit seinem Datum. Gewicht und die anderen Fotos bleiben privat.
const fotoEintrag = (id) => { const e = String(id).startsWith("bild-") && S.db.koerper[id]; return e && !e.weg && e.bild ? e : null; };
function fotoPostVon(e, text, bild) {
  const d = { uid: S.nutzer.uid, name: meinName(), t: jetzt(), titel: "Fortschrittsfoto", tr: String(e.id).slice(0, 40), uebungen: [datumText(e.datum)], bild };
  const t = String(text || "").trim().slice(0, 500); if (t) d.text = t;
  return d;
}
const postBegleitet = (p, uid) => (p.begl || []).includes(uid); // Beitrag, in dem diese Person markiert ist
// ab 3.111: Makros einer Mahlzeit als Leiste unten ins Foto zeichnen (so sind sie auf dem Bild, auch beim Teilen und im Profilraster)
async function makrosAufBild(bild, mak) {
  if (!bild || !mak) return bild;
  const teile = [["kcal", mak.kcal, ""], ["Eiweiß", mak.eiweiss, " g"], ["KH", mak.kohlenhydrate, " g"], ["Fett", mak.fett, " g"]].filter((x) => x[1] != null);
  if (!teile.length) return bild;
  try {
    const img = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nein(new Error("Bild")); i.src = bild; });
    let seite = Math.max(img.naturalWidth, img.naturalHeight), q = 0.82;
    for (let n = 0; n < 7; n++) {
      const f = Math.min(1, seite / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * f)); c.height = Math.max(1, Math.round(img.naturalHeight * f));
      const g = c.getContext("2d"); g.drawImage(img, 0, 0, c.width, c.height);
      const hoch = Math.round(c.width * 0.2), rand = Math.round(c.width * 0.04), gr = g.createLinearGradient(0, c.height - hoch * 1.6, 0, c.height);
      gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.72)"); g.fillStyle = gr; g.fillRect(0, c.height - hoch * 1.6, c.width, hoch * 1.6);
      const spalte = (c.width - 2 * rand) / teile.length, zahlGr = Math.round(c.width * 0.058), wortGr = Math.round(c.width * 0.032);
      teile.forEach(([name, wert, einheit], i) => {
        const x = rand + i * spalte;
        g.fillStyle = "#fff"; g.font = "700 " + zahlGr + "px system-ui, -apple-system, sans-serif"; g.fillText(String(wert) + enText(einheit), x, c.height - rand - wortGr * 1.5);
        g.fillStyle = "rgba(255,255,255,.85)"; g.font = "500 " + wortGr + "px system-ui, -apple-system, sans-serif"; g.fillText(enText(name), x, c.height - rand);
      });
      const daten = c.toDataURL("image/jpeg", q);
      if (daten.length <= BILD_MAX) return daten;
      seite = Math.round(seite * 0.85); q = Math.max(0.55, q - 0.06);
    }
  } catch (e) { /* ohne Leiste weiter */ }
  return bild;
}
// ab 3.111: Sterne, Begleitung und Makros unter dem Beitrag (auch ohne Foto)
function postZusatz(p, ich) {
  const mit = (p.mit || []).filter((m) => m && m.n), m = p.mak;
  const makros = m ? [m.kcal != null ? m.kcal + " kcal" : null, m.eiweiss != null ? m.eiweiss + " g Eiweiß" : null, m.kohlenhydrate != null ? m.kohlenhydrate + " g KH" : null, m.fett != null ? m.fett + " g Fett" : null].filter(Boolean) : [];
  if (!p.sterne && !mit.length && !makros.length) return null;
  const namen = mit.map((x) => ({ n: ich && x.uid === ich ? zwei("dir", "you") : vorname(x.n) }));
  return h("div", { class: "post-zusatz stapel eng", "data-k": "post-zusatz-" + p.id },
    p.sterne ? h("span", { class: "sterne-klein", "aria-label": p.sterne + " von 5 Sternen", "data-k": "post-sterne-" + p.id }, "★".repeat(p.sterne) + "☆".repeat(5 - p.sterne)) : null,
    mit.length ? h("span", { class: "klein", translate: "no", "data-k": "post-mit-" + p.id }, ic("leute"), " Mit " + mitText(namen)) : null,
    makros.length ? h("span", { class: "klein leise", "data-k": "post-makros-" + p.id }, makros.join(" · ")) : null);
}
async function feedPosten(D) {
  const tr = S.db.trainings[D.id], lauf = tr ? null : laufEintrag(D.id), foto = tr || lauf ? null : fotoEintrag(D.id), fotoDaten = foto ? koerperBild(foto.id) : null;
  if (!(tr || lauf || fotoDaten) || !S.nutzer || !FB.fs || D.laeuft) return;
  if (!feedDarf(() => feedPosten(D))) return; // ab 3.147: Regeln und Wortfilter
  if (unzulaessig(D.text, tr && tr.name, meinName())) { D.fehler = FILTER_TEXT; return render(); }
  D.laeuft = true; render();
  try {
    const id = S.nutzer.uid + "_" + (tr || lauf || foto).id, post = tr ? postVon(tr, D.text, D.bild) : lauf ? laufPostVon(lauf, D.text, D.bild) : fotoPostVon(foto, D.text, fotoDaten);
    const da = await baldDa((async () => {
      post.sicht = await sichtListe();
      // ab 3.141: erneutes Posten ersetzt den Beitrag, „Stark“, Foto und Text von vorher bleiben (nichts Neues gewählt)
      try { const s = await FB.fs.getDoc(feedDok(id)), alt = s.exists() ? s.data() : null;
        if (alt) { if ((alt.likes || []).length) post.likes = alt.likes; for (const k of ["bild", "text"]) if (!post[k] && alt[k]) post[k] = alt[k]; } } catch (e) {} // noch kein Beitrag da: die Regel verweigert das Lesen
      await feedSchreiben(id, post);
    })());
    S.feedRegeln = true; S.dialog = null; S.feed = null; S.hinweis = da ? "Gepostet. Deine Freunde sehen es jetzt im Feed." : spaeterText("Dein Beitrag geht raus, sobald es wieder reicht.", "Your post will be sent as soon as it improves.");
    zeige("feed");
  } catch (e) {
    D.laeuft = false;
    if (verweigert(e)) { S.feedRegeln = false; D.fehler = "Der Feed ist noch nicht freigeschaltet. Versuch es später noch einmal."; }
    else D.fehler = "Posten hat nicht geklappt. Bist du online?";
    render();
  }
}
// Ab 3.26 (Fabian: „manchmal sieht man die Kommentare erst, wenn man auf die Kommentare drückt, und dann spawnen die erst“): Posts und ihre Kommentare
// kommen zusammen und werden einmal gezeichnet. Beide liegen zusätzlich im Speicher (kb-feed, kb-komm), damit der Feed beim Öffnen sofort vollständig dasteht, auch offline.
async function feedLaden(mehr, erzwingen) {
  if (mehr && S.feed) { S.feed.zeigen = (S.feed.zeigen || FEED_SEITE) + FEED_SEITE; await kommVorladen(S.feed.posts.slice(0, S.feed.zeigen)); return render(); } // ältere Posts sind schon geladen
  if (!S.nutzer || !FB.fs) return;
  if (S.feedLaedt) return S.feedLaedt;
  const zeigen = (S.feed && S.feed.zeigen) || FEED_SEITE;
  S.feedLaedt = (async () => {
    try {
      const snap = await FB.fs.getDocs(FB.fs.query(FB.fs.collection(FB.db, FEED), FB.fs.where("sicht", "array-contains", S.nutzer.uid), FB.fs.limit(FEED_MAX)));
      if (!S.schutz) await schutzLaden();
      const posts = (await nurFreunde(snap.docs.map((x) => beitragPruefen({ ...x.data(), id: x.id })).filter(sichtbar))).sort((a, b) => (b.t || 0) - (a.t || 0));
      // Kommentare höchstens 0,8 s abwarten, danach erscheinen die Posts trotzdem und die Kommentare kommen nach (ab 3.27.2, Fabian: „hat teilweise sehr lange geladen“)
      const komm = kommVorladen(posts.slice(0, zeigen), true); let spaet = false;
      await Promise.race([komm, new Promise((r) => setTimeout(() => { spaet = true; r(); }, 800))]);
      if (spaet) komm.then(() => { if (["feed", "profil", "freund"].includes(S.ansicht)) renderLeise(); });
      S.feed = { posts, zeigen, t: jetzt() - ((S.freunde || {}).fehler ? 50000 : 0) }; // Freundesliste gerade nicht da: bald noch einmal
      starkNachtragen(posts); S.feedRegeln = true; postBilderMerken(posts.slice(0, 30));
    } catch (e) {
      if (verweigert(e)) S.feedRegeln = false;
      S.feed = { posts: S.feed ? S.feed.posts : [], zeigen, t: jetzt() - 50000, fehler: !verweigert(e) }; // ab 3.25: nach 10 Sekunden neu versuchen, alte Posts bleiben stehen
    }
  })();
  try { await S.feedLaedt; } finally { S.feedLaedt = null; }
  if (["feed", "profil", "freund"].includes(S.ansicht) || (S.dialog && S.dialog.art === "post")) renderLeise();
}
async function feedLoeschen(id) {
  S.dialog = null; render();
  try {
    const da = await baldDa(beitragLoeschen(id));
    if (S.feed) { S.feed.posts = S.feed.posts.filter((p) => p.id !== id); postBilderMerken(S.feed.posts.slice(0, 30)); }
    S.hinweis = da ? "Post gelöscht." : spaeterText("Gelöscht wird, sobald es wieder reicht.", "It will be deleted as soon as it improves.");
  }
  catch (e) { S.hinweis = "Löschen hat nicht geklappt."; }
  render();
}
async function feedStark(p) {
  const ich = S.nutzer.uid, an = (p.likes || []).includes(ich);
  p.likes = an ? (p.likes || []).filter((u) => u !== ich) : [...(p.likes || []), ich]; render();
  try { await FB.fs.updateDoc(feedDok(p.id), { likes: an ? FB.fs.arrayRemove(ich) : FB.fs.arrayUnion(ich) }); starkMerken([p.id], an).catch(() => {}); }
  catch (e) { p.likes = an ? [...p.likes, ich] : p.likes.filter((u) => u !== ich); S.hinweis = "Das hat nicht geklappt."; render(); }
}
// Kommentare (ab 3.17, Fabian: „im Kraftbuch-Feed soll man frei kommentieren“): feed/<post>/kommentare/<uid>_<zeit> mit uid, name, t, text (bis 300 Zeichen).
// Regel in src/firestore.rules: lesen alle Angemeldeten, schreiben nur als man selbst, löschen eigene Kommentare oder alle unter dem eigenen Post.
// Ab 3.26 stehen sie in einem Blatt wie bei Instagram, Löschen durch langes Drücken auf den Kommentar. Ohne veröffentlichte Regel: Hinweis „wird eingerichtet“.
S.komm = {}; // Post → { offen, liste, laedt, fehler, regeln, text, sendet }
const kommSammlung = (pid) => FB.fs.collection(FB.db, FEED, pid, "kommentare");
function kommAusSpeicher() { const c = cacheHolen("kb-komm") || {}; for (const pid in c) { const K = S.komm[pid] = S.komm[pid] || {}; if (!K.liste) K.liste = c[pid]; } }
function kommMerken() { const o = {}; for (const p of ((S.feed || {}).posts || []).slice(0, 15)) { const K = S.komm[p.id]; if (K && K.liste) o[p.id] = K.liste.slice(-30); } cacheSetzen("kb-komm", o); }
async function kommentareLaden(pid) {
  const K = S.komm[pid] = S.komm[pid] || {}; if (!S.nutzer || !FB.fs || K.laedt) return;
  K.laedt = true; if (!K.liste) render();
  try { const snap = await FB.fs.getDocs(FB.fs.query(kommSammlung(pid), FB.fs.orderBy("t", "asc"), FB.fs.limit(100)));
    K.liste = snap.docs.map((x) => ({ id: x.id, ...x.data() })).filter(sichtbar); K.regeln = true; K.fehler = null; }
  catch (e) { K.liste = K.liste || []; if (verweigert(e)) K.regeln = false; else K.fehler = "Kommentare laden gerade nicht. Bist du online?"; }
  K.laedt = false; kommMerken(); renderLeise();
}
// Ab 3.25 (Instagram-Art): Anzahl und die letzten zwei Kommentare stehen schon unter dem Post. Still geladen, ein Neuzeichnen am Ende.
async function kommVorladen(posts, still) {
  if (!S.nutzer || !FB.fs || !posts.length) return;
  await Promise.all(posts.map(async (p) => {
    const K = S.komm[p.id] = S.komm[p.id] || {}; if (K.laedt || K.sendet || K.regeln === false) return;
    try { const snap = await FB.fs.getDocs(FB.fs.query(kommSammlung(p.id), FB.fs.orderBy("t", "asc"), FB.fs.limit(100)));
      if (!K.laedt && !K.sendet) { K.liste = snap.docs.map((x) => ({ id: x.id, ...x.data() })).filter(sichtbar); K.regeln = true; } }
    catch (e) { if (verweigert(e)) K.regeln = false; }
  }));
  kommMerken(); if (!still && S.ansicht === "feed") renderLeise();
}
function kommAuf(pid) { S.komm[pid] = S.komm[pid] || {}; S.dialog = { art: "komm", id: pid, zurueck: S.dialog && S.dialog.art === "post" ? S.dialog : undefined }; render(); kommentareLaden(pid); } // Blatt öffnen, im Hintergrund frisch laden
async function kommentieren(pid) {
  const K = S.komm[pid], text = String((K && K.text) || "").trim().slice(0, 300); if (!text || !S.nutzer || K.sendet) return;
  if (!feedDarf(() => kommentieren(pid))) return; if (unzulaessig(text)) { K.fehler = FILTER_TEXT; return render(); } // ab 3.147
  const id = S.nutzer.uid + "_" + jetzt(), k = { uid: S.nutzer.uid, name: meinName(), t: jetzt(), text };
  K.sendet = true; render();
  try {
    const uid = S.nutzer.uid, da = await baldDa(FB.fs.setDoc(FB.fs.doc(FB.db, FEED, pid, "kommentare", id), k).then(() => {
      FB.fs.setDoc(FB.fs.doc(FB.db, "nutzer", uid, "daten", "kommentare"), { ids: FB.fs.arrayUnion(pid + "/" + id) }, { merge: true }).catch(() => {}); })); // ab 3.147: damit „Konto löschen“ auch Kommentare findet, die man nicht mehr sieht
    K.liste = [...(K.liste || []).filter((x) => x.id !== id), { id, ...k }]; K.text = "";
    K.fehler = da ? null : spaeterText("Der Kommentar geht raus, sobald es wieder reicht.", "Your comment will be sent as soon as it improves."); }
  catch (e) { if (verweigert(e)) K.regeln = false; else K.fehler = "Senden hat nicht geklappt. Bist du online?"; }
  K.sendet = false; kommMerken(); render();
  const v = document.querySelector('[data-k="kommentare-' + CSS.escape(pid) + '"]'); if (v) v.scrollTop = v.scrollHeight;
}
async function kommentarLoeschen(pid, kid) {
  const K = S.komm[pid]; S.dialog = { art: "komm", id: pid }; render();
  try { const da = await baldDa(FB.fs.deleteDoc(FB.fs.doc(FB.db, FEED, pid, "kommentare", kid))); K.liste = K.liste.filter((x) => x.id !== kid); kommMerken();
    K.fehler = da ? null : spaeterText("Gelöscht wird, sobald es wieder reicht.", "It will be deleted as soon as it improves."); }
  catch (e) { S.hinweis = "Löschen hat nicht geklappt."; }
  render();
}
// Blatt „Kommentare“ (Dialog art „komm“): Liste, unten das Eingabefeld. Langes Drücken bietet „Löschen“ (eigene und unter dem eigenen Post) und ab 3.147 „Melden“ und „Blockieren“ (fremde) an.
function kommDialog(D, zu) {
  const p = ((S.feed || {}).posts || []).find((x) => x.id === D.id) || { id: D.id }, K = S.komm[p.id] = S.komm[p.id] || {}, postMein = S.nutzer && p.uid === S.nutzer.uid;
  const feld = h("textarea", { class: "post-feld komm-feld", rows: "1", maxlength: "300", "data-k": "komm-text-" + p.id, placeholder: "Kommentar hinzufügen …", enterkeyhint: "send",
    oninput: (e) => { K.text = e.target.value; e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px"; },
    onkeydown: (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); kommentieren(p.id); } } });
  feld.value = K.text || "";
  const darf = (c) => S.nutzer && (c.uid === S.nutzer.uid || postMein);
  const menue = (c) => { if (!S.nutzer) return; const fremd = c.uid !== S.nutzer.uid; S.dialog = { art: "aktion", zurueck: { art: "komm", id: p.id }, titel: "Kommentar", aktionen: [...(fremd ? fremdAktionen({ art: "kommentar", id: c.id, post: p.id, uid: c.uid, name: c.name, text: c.text }) : []), ...(darf(c) ? [["Löschen", () => kommentarLoeschen(p.id, c.id), "komm-loeschen-" + c.id, true]] : [])] }; render(); };
  return [h("div", { class: "blatt-kopf" }, h("h2", null, "Kommentare")),
    h("div", { class: "kommentare", "data-k": "kommentare-" + p.id },
      K.regeln === false ? h("p", { class: "klein leise", "data-k": "komm-regeln" }, "Kommentare werden gerade eingerichtet. Bald kannst du hier schreiben.")
        : [!K.liste ? [1, 2, 3].map(() => h("div", { class: "kommentar platzhalter", "aria-hidden": "true" }, h("span", { class: "avatar klein-avatar" }), h("span", { class: "dehn stapel eng" }, h("i"), h("i")))) : null,
          (K.liste || []).map((c) => h("div", { class: "kommentar lang-druck", "data-k": "komm-" + c.id, "data-lang": "", onlang: () => menue(c) },
            avatarVon(c.name, "klein-avatar", c.uid),
            h("div", { class: "dehn" }, h("p", { class: "komm-text", translate: "no" }, h("strong", null, c.name || "Jemand"), " ", h("span", { class: "mini leise" }, feedZeit(c.t || 0))), h("p", { class: "komm-inhalt", translate: "no" }, c.text)))),
          K.liste && !K.liste.length ? h("div", { class: "komm-leer" }, h("strong", null, "Noch keine Kommentare"), h("span", { class: "klein leise" }, "Schreib den ersten.")) : null],
      K.fehler ? h("p", { class: "klein fehler" }, K.fehler) : null),
    K.regeln === false ? null : h("div", { class: "komm-eingabe" }, avatarVon(meinName(), "klein-avatar", S.nutzer && S.nutzer.uid), feld,
      h("button", { type: "button", class: "text-knopf komm-senden", "data-k": "komm-senden-" + p.id, disabled: K.sendet ? true : null, ontouchend: (e) => { if (K.sendet) return; e.preventDefault(); kommentieren(p.id); }, /* ab 3.262: sofort, bevor die Tastatur zugeht und der Knopf wegfährt */ onclick: () => kommentieren(p.id) }, K.sendet ? "…" : "Posten"))];
}
// Vorschau unter dem Post wie bei Instagram: „Alle N Kommentare ansehen“ und die letzten zwei
function kommVorschau(p) {
  const K = S.komm[p.id]; if (!K || !K.liste || !K.liste.length) return null;
  return h("div", { class: "komm-vorschau" },
    K.liste.length > 2 ? h("button", { type: "button", class: "text-knopf leise komm-alle", "data-k": "komm-alle-" + p.id, onclick: () => kommAuf(p.id) }, "Alle " + K.liste.length + " Kommentare ansehen") : null,
    K.liste.slice(-2).map((c) => h("p", { class: "komm-kurz", translate: "no", onclick: () => kommAuf(p.id) }, h("strong", null, c.name || "Jemand"), " ", c.text)));
}
function feedZeit(t) {
  const m = Math.round((jetzt() - t) / 60000), d = new Date(t), uhrzeit = d.toLocaleTimeString(gebiet(), { hour: "2-digit", minute: "2-digit" });
  const heute = new Date(jetzt()); heute.setHours(0, 0, 0, 0);
  if (m < 1) return "gerade eben"; if (m < 60) return "vor " + m + (m === 1 ? " Minute" : " Minuten");
  if (t >= heute.getTime()) return "heute, " + uhrzeit; if (t >= heute.getTime() - TAG) return "gestern, " + uhrzeit;
  return datumText(t) + ", " + uhrzeit;
}
// Ab 3.25 (Fabian: „mehr an Instagram orientieren“): Post ohne Kartenrahmen. Kopf mit Name und Zeit, Foto über die ganze Breite
// (ohne Foto eine ruhige Tafel mit den Werten), Aktionsleiste mit Symbolen, Unterschrift, Kommentar-Vorschau.
// Ab 3.25: Das Foto-Element bleibt über das Neuzeichnen hinweg dasselbe. Vorher wurde bei jedem Neuzeichnen (Stark, Kommentar, Abgleich)
// ein neues Bild aus der langen data:-Adresse gebaut; auf dem iPhone blieb es dann oft leer, bis man den Reiter wechselte.
const POST_BILDER = new Map();
// ab 3.28 (Fabian: „oft fehlen Fotos und laden erst im Nachhinein“): Die Fotos lagen mit im localStorage (kb-feed). Der ist auf dem iPhone schnell
// voll, dann blieb der ganze Speicher leer oder große Fotos fehlten, bis der Feed online da war. Jetzt liegen die Fotos im Browser-Speicher (IndexedDB,
// wie die Essensfotos) und kb-feed nur noch als Text. Beim Öffnen kommen beide zusammen, bevor der Feed gezeichnet wird.
function postBilderMerken(posts) {
  for (const p of posts) if (p.bild && POST_GEMERKT.get(p.id) !== p.bild.length) { POST_GEMERKT.set(p.id, p.bild.length); fotoIdb("put", "post-" + p.id, p.bild).catch(() => {}); }
  cacheSetzen("kb-feed", posts.map((p) => (p.bild ? { ...p, bild: null, bildIdb: true } : p)));
}
const POST_GEMERKT = new Map();
async function postBilderAusSpeicher(posts) {
  await Promise.all(posts.filter((p) => p.bildIdb && !p.bild).map((p) => fotoIdb("get", "post-" + p.id).then((d) => { if (d) { p.bild = d; POST_GEMERKT.set(p.id, d.length); } }, () => {})));
}
function postBild(id, bild, alt) {
  let el = POST_BILDER.get(id);
  // ab 3.26: doppelt tippen = Stark (wie Instagram). Ohne Hülle um das Bild: die Hülle ließ Safari die Seite herauszoomen (Fabians Screenshot vom 08.12.).
  if (!el || el._quelle !== bild) { el = h("img", { class: "post-bild", src: bild, alt, "data-doppel": "", ondoppel: () => postDoppel(id, el) }); el._quelle = bild; POST_BILDER.set(id, el); }
  if (POST_BILDER.size > 60) POST_BILDER.delete(POST_BILDER.keys().next().value);
  return el;
}
function postKarte(p) {
  const mein = S.nutzer && p.uid === S.nutzer.uid, likes = p.likes || [], an = S.nutzer && likes.includes(S.nutzer.uid);
  const bild = typeof p.bild === "string" && p.bild.startsWith("data:image/") ? p.bild : null, essen = String(p.tr || "").startsWith("essen-"), lauf = String(p.tr || "").startsWith("lauf-"), foto = String(p.tr || "").startsWith("bild-"); // ab 3.23 auch Mahlzeiten, ab 3.139 Läufe, ab 3.250 Fortschrittsfotos
  const K = S.komm[p.id], n = K && K.liste ? K.liste.length : 0;
  const werte = [p.dauer != null ? [dauerText(p.dauer * 60000), "Dauer"] : null, p.saetze != null ? [String(p.saetze), p.saetze === 1 ? "Satz" : "Sätze"] : null, p.kg ? [kgText(p.kg), "kg bewegt"] : null].filter(Boolean);
  const zahlTeil = (wort, z) => [h("span", { class: "sr" }, wort + (z ? " · " : "")), z ? h("span", { class: "zahl" }, String(z)) : null];
  return h("article", { class: "post", "data-k": "post-" + p.id },
    h("div", { class: "post-kopf" }, h("button", { type: "button", class: "post-avatar", "aria-label": "Profil von " + (p.name || "jemandem"), onclick: () => (mein ? zeige("profil") : zeige("freund", { id: p.uid })) }, avatarVon(p.name, null, p.uid)),
      h("div", { class: "dehn post-wer" }, h("strong", { translate: "no" }, p.name || "Jemand"), h("span", { class: "klein leise" }, essen ? h("span", { "data-k": "post-essen-" + p.id }, "Mahlzeit · ") : lauf ? h("span", { "data-k": "post-lauf-" + p.id }, "Lauf · ") : foto ? h("span", { "data-k": "post-foto-" + p.id }, "Fortschritt · ") : null, feedZeit(p.t || 0))),
      mein ? h("button", { type: "button", class: "symbol-knopf leise", "data-k": "post-menue-" + p.id, "aria-label": "Mehr zum Post",
        onclick: () => { S.dialog = { art: "aktion", aktionen: [["Löschen", () => { S.dialog = { art: "aktion", titel: "Post löschen? Er verschwindet auch bei deinen Freunden.", aktionen: [["Löschen", () => feedLoeschen(p.id), "post-loeschen-ja", true]] }; render(); }, "post-loeschen-" + p.id, true]] }; render(); } }, ic("punkte"))
        : S.nutzer ? h("button", { type: "button", class: "symbol-knopf leise", "data-k": "post-menue-" + p.id, "aria-label": "Mehr zum Post",
          onclick: () => { S.dialog = { art: "aktion", aktionen: fremdAktionen({ art: "beitrag", id: p.id, uid: p.uid, name: p.name, text: [p.titel, p.text].filter(Boolean).join(": ") }) }; render(); } }, ic("punkte")) : null),
    bild ? postBild(p.id, bild, (essen ? "Foto vom Essen von " : lauf ? "Foto vom Lauf von " : foto ? "Fortschrittsfoto von " : "Foto zum Training von ") + (p.name || "jemandem"))
      : p.bildIdb ? h("div", { class: "post-bild platzhalter", "aria-hidden": "true" })
      : h("div", { class: "post-tafel" }, h("span", { class: "klein leise" }, essen ? "Mahlzeit" : lauf ? "Lauf" : "Training"), h("strong", { class: "post-tafel-titel", translate: essen || lauf || foto ? null : "no" }, p.titel || "Training"),
        werte.length ? h("div", { class: "post-tafel-werte" }, werte.map(([z, w]) => h("span", null, h("strong", { class: "zahl" }, z), h("span", { class: "klein leise" }, w)))) : null),
    h("div", { class: "post-aktionen" },
      h("button", { type: "button", class: "symbol-knopf stark-knopf" + (an ? " an" : ""), "data-k": "stark-" + p.id, "aria-pressed": an ? "true" : "false", title: "Stark", disabled: mein ? true : null, onclick: () => feedStark(p) }, ic("flamme"), ...zahlTeil("Stark", likes.length)),
      h("button", { type: "button", class: "symbol-knopf", "data-k": "komm-auf-" + p.id, title: "Kommentieren", onclick: () => kommAuf(p.id) }, ic("blase"), ...zahlTeil("Kommentieren", n))),
    h("div", { class: "post-text-teil" },
      bild || p.bildIdb ? h("p", { class: "post-titel", translate: essen || lauf || foto ? null : "no" }, h("strong", null, p.titel || "Training"), werte.length ? h("span", { class: "leise" }, " · " + werte.map(([z, w]) => z + " " + w).join(" · ")) : null) : null,
      p.text ? h("p", { class: "post-text", translate: "no" }, h("strong", null, p.name || "Jemand"), " ", p.text) : null,
      postZusatz(p, S.nutzer && S.nutzer.uid),
      (p.uebungen || []).length ? h("p", { class: "klein leise" }, p.uebungen.map((u, i) => [i ? " · " : null, h("span", { translate: lauf || foto || appName(u) ? null : "no" }, u)])) : null,
      kommVorschau(p)));
}
// Kopf des Reiters Freunde (ab 3.25): Titel mit zwei Symbolknöpfen (Posten, Einladen), darunter die Reihe mit runden Bildern wie bei Instagram,
// dann die Umschaltung Feed / Aktivität (vorher „Freunde“ › „Freunde“).
function freundeRing(x) { return x.leer || !x.letztes || !x.letztes.d ? "" : wannText(x.letztes.d) === "heute" ? " heute" : (x.woche || 0) > 0 ? " woche" : ""; }
function zuFreund(uid) { if (uid === "ich" || (S.nutzer && uid === S.nutzer.uid)) zeige("profil"); else zeige("freund", { id: uid }); }
// Plus im Feed (ab 3.26, Fabian: „beim Feed, wenn man auf das Plus drückt, auch Essen hinzufügen können“): Auswahl wie bei Instagram
function postenAuswahl() {
  const letztes = trainingsNeu()[0], lauf = laufListe()[0], foto = bildListe().pop();
  S.dialog = { art: "aktion", titel: "Was möchtest du posten?", aktionen: [
    letztes ? ["Letztes Training: " + (letztes.name || "Training"), () => { S.dialog = { art: "posten", id: letztes.id }; render(); }, "plus-training"] : null,
    lauf ? ["Letzter Lauf: " + laufTitel(lauf.lauf), () => { S.dialog = { art: "posten", id: lauf.id }; render(); }, "plus-lauf"] : null,
    foto ? ["Letztes Fortschrittsfoto", () => { S.dialog = { art: "posten", id: foto.id }; render(); }, "plus-foto"] : null,
    ["Essen", () => { S.dialog = { art: "essen", zeit: jetzt(), posten: true }; render(); }, "plus-essen"]].filter(Boolean) };
  render();
}
function postDoppel(id, img) {
  const p = ((S.feed || {}).posts || []).find((x) => x.id === id); if (!p) return;
  if (S.nutzer && p.uid !== S.nutzer.uid && !(p.likes || []).includes(S.nutzer.uid)) feedStark(p);
  const post = document.querySelector('[data-k="post-' + CSS.escape(id) + '"]'), bild = post && post.querySelector("img.post-bild"); if (!bild || !document.documentElement.classList.contains("bewegt")) return;
  const x = h("span", { class: "herz-gross", "aria-hidden": "true", style: "top:" + (bild.offsetTop + bild.offsetHeight / 2) + "px" }, ic("flamme")); post.append(x); setTimeout(() => x.remove(), 800); if (navigator.vibrate) navigator.vibrate(10);
}
function freundeKopf(teil) {
  const posten = postenAuswahl;
  let leiste = null;
  if (ichVorab()) {
    freundeAusSpeicher(); // ab 3.20: sofort den letzten Stand zeigen
    if (S.nutzer && (!S.freunde || jetzt() - S.freunde.t > 60000)) freundeLaden();
    const ich = gymStand();
    leiste = h("div", { class: "freunde-leiste", "data-k": "freunde-leiste", role: "list" },
      h("button", { type: "button", class: "freund-blase ich" + freundeRing(ich), role: "listitem", "data-k": "freund-ich", "aria-label": "Dein Profil", onclick: () => zuFreund("ich") },
        h("span", { class: "blase-bild" }, avatarVon(ich.name, null, ichVorab().uid)), h("span", { class: "mini" }, "Du")),
      ((S.freunde || {}).liste || []).map((x) => h("button", { type: "button", class: "freund-blase" + freundeRing(x), role: "listitem", "data-k": "freund-" + x.uid, onclick: () => zuFreund(x.uid) },
        h("span", { class: "blase-bild" }, avatarVon(x.name, null, x.uid)), h("span", { class: "mini", translate: "no" }, String(x.name || "Freund").split(" ")[0]))),
      h("button", { type: "button", class: "freund-blase einladen", role: "listitem", "data-k": "leiste-einladen", onclick: einladen }, h("span", { class: "blase-bild" }, ic("plus")), h("span", { class: "mini" }, "Einladen")));
  }
  return h("header", { class: "kopf freunde-kopf" },
    h("div", { class: "zeile" }, h("h1", { class: "dehn" }, "Freunde"),
      S.nutzer ? h("button", { type: "button", class: "symbol-knopf", "data-k": "feed-posten", "aria-label": "Posten", title: "Posten", onclick: posten }, ic("plus")) : null,
      S.nutzer ? h("button", { type: "button", class: "symbol-knopf", "data-k": "kopf-einladen", "aria-label": "Freund einladen", title: "Freund einladen", onclick: einladen }, ic("leute")) : null,
      fragenKnopf()),
    leiste);
}
// Ab 3.19 (Fabian: „Feed und Freunde kombinieren, nicht bei Fortschritt“): ein Reiter „Freunde“ mit Feed und Wochenstand
function viewFeed() {
  const kopf = freundeKopf("feed");
  if (!ichVorab()) return [kopf, h("section", { class: "karte stapel", "data-k": "feed-anmelden" }, h("h2", null, "Mitmachen"),
    h("p", { class: "leise" }, "Melde dich an, dann siehst du die Trainings deiner Freunde und kannst deine eigenen mit Foto posten."),
    knopf("Mit Google anmelden", anmelden, "feed-zu-mehr", "haupt breit"))];
  feedVorbereiten(); // ab 3.20: sofort den letzten Stand zeigen, ab 3.26 mit Kommentaren
  S.aktualisieren = () => { freundeLaden(); return feedLaden(false, true); }; // Freunde laden nebenher, der Kreis wartet nur auf die Posts
  // ab 3.28 (Fabian: „man soll im Feed einstellen können, ob man zum Beispiel das Essen sehen möchte“): Alles, nur Training oder nur Essen
  const filter = S.db.einst.feedFilter || "alle", istEssen = (p) => String(p.tr || "").startsWith("essen-");
  const F0 = S.feed || { posts: [] }, F = { ...F0, posts: (F0.posts || []).filter((p) => filter === "alle" || (filter === "essen") === istEssen(p)) };
  const wahl = h("div", { class: "chips feed-filter", role: "group", "aria-label": "Im Feed zeigen", "data-k": "feed-filter" },
    [["alle", "Alles"], ["training", "Training"], ["essen", "Essen"]].map(([id, name]) => h("button", { type: "button", "data-k": "feed-filter-" + id, "aria-pressed": filter === id ? "true" : "false",
      onclick: () => { if (filter === id) return; S.db.einst.feedFilter = id; sichern(); render(); } }, name)));
  return [kopf, wochenRangliste(), /* ab 3.49 */ S.feed && (F0.posts || []).length ? wahl : null,
    S.feedRegeln === false ? h("p", { class: "karte klein", "data-k": "feed-regeln" }, "Der Feed wird gerade eingerichtet. Sobald er freigeschaltet ist, erscheinen hier die Workouts.") : null,
    F.fehler ? h("p", { class: "klein fehler", "data-k": "feed-fehler" }, "Der Feed lädt gerade nicht. Bist du online? Er versucht es gleich noch einmal.") : null,
    !S.feed ? h("div", { class: "feed-liste" }, [1, 2].map(() => h("div", { class: "post platzhalter", "aria-hidden": "true" }, h("div", { class: "post-kopf" }, h("span", { class: "avatar" }), h("i")), h("div", { class: "platz-bild" })))) : !F.posts.length && S.feedRegeln !== false && !F.fehler ? leer(trainingsNeu()[0] ? "Noch keine Posts. Tippe oben auf Plus und poste dein letztes Training." : "Noch keine Posts von dir oder deinen Freunden.") : null,
    h("div", { class: "feed-liste", "data-k": "feed-liste" }, F.posts.slice(0, F.zeigen || FEED_SEITE).map(postKarte)),
    F.posts.length > (F.zeigen || FEED_SEITE) ? knopf(S.feedLaedt ? "Lädt …" : "Ältere Posts laden", () => feedLaden(true), "feed-mehr", "zweit breit") : null];
}
// Blatt „Im Feed posten“ (Dialog art „posten“, aufgerufen aus der Zusammenfassung, dem Training im Verlauf und dem Feed)
function postenDialog(D, zu) {
  const tr = S.db.trainings[D.id], lauf = tr ? null : laufEintrag(D.id), foto = tr || lauf ? null : fotoEintrag(D.id); if (!tr && !lauf && !foto) return null;
  const fotoDaten = foto ? koerperBild(foto.id) : null, fotoFehlt = foto && FOTOS.get("koerperbild-" + foto.id) === "fehlt";
  if (!S.nutzer) return [h("h2", null, "Im Feed posten"), h("p", { class: "leise", "data-k": "posten-anmelden" }, "Melde dich mit Google an, dann kannst du " + (lauf ? "deinen Lauf" : foto ? "dein Foto" : "dein Training") + " posten."),
    knopf("Mit Google anmelden", anmelden, "posten-zu-mehr", "haupt breit"), knopf("Abbrechen", zu, "posten-zu", "zweit breit")];
  const datei = h("input", { type: "file", accept: "image/*", class: "unsichtbar", "aria-label": "Foto wählen", tabindex: "-1", "data-k": "posten-datei", onchange: async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    D.bildLaedt = true; D.fehler = null; render();
    try { D.bild = await bildVerkleinern(f); if (!D.bild) D.fehler = "Das Foto ist zu groß. Nimm ein anderes."; }
    catch (x) { D.bild = null; D.fehler = "Dieses Foto lässt sich nicht öffnen. Nimm ein anderes."; }
    D.bildLaedt = false; render(); } });
  const feld = h("textarea", { class: "suche post-feld", "data-k": "posten-text", rows: "3", maxlength: "500", placeholder: "Wie lief's? (freiwillig)", value: D.text || "", oninput: (e) => { D.text = e.target.value; } });
  const schon = ((S.feed || {}).posts || []).some((p) => p.id === S.nutzer.uid + "_" + D.id); // ab 3.143
  return [h("h2", null, "Im Feed posten"),
    foto ? fotoDaten ? h("img", { class: "post-bild", src: fotoDaten, alt: "Fortschrittsfoto vom " + datumText(foto.datum), "data-k": "posten-vorschau" }) : h("p", { class: "klein leise" }, fotoFehlt ? "Foto liegt auf einem anderen Gerät" : "Foto lädt …")
    : lauf ? h("div", { class: "karte stapel eng" }, h("strong", null, laufTitel(lauf.lauf)),
      h("span", { class: "klein leise" }, [datumText(lauf.datum), laufSek(lauf.lauf) > 0 ? laufZeitText(laufSek(lauf.lauf)) : "", laufTempo(laufSek(lauf.lauf), laufKm(lauf.lauf))].filter(Boolean).join(" · ")))
    : h("div", { class: "karte stapel eng" }, h("strong", { translate: "no" }, tr.name || "Training"),
      h("span", { class: "klein leise" }, datumText(tr.start) + " · " + dauerText((tr.ende || jetzt()) - tr.start) + " · " + (tr.uebungen.reduce((a, x) => a + x.saetze.filter(zaehlt).length, 0) === 1 ? "1 Satz" : tr.uebungen.reduce((a, x) => a + x.saetze.filter(zaehlt).length, 0) + " Sätze") + " · " + kgText(Math.round(volumen(tr))) + " kg bewegt")),
    D.bild && !foto ? h("div", { class: "stapel eng" }, h("img", { class: "post-bild", src: D.bild, alt: "Gewähltes Foto", "data-k": "posten-vorschau" }),
      knopf("Foto entfernen", () => { D.bild = null; render(); }, "posten-foto-weg", "text-knopf rot")) : null,
    datei,
    D.bild || foto ? null : knopf([ic("kamera"), D.bildLaedt ? "Foto wird vorbereitet …" : "Foto hinzufügen (freiwillig)"], () => datei.click(), "posten-foto", "zweit breit"),
    feld,
    D.fehler ? h("p", { class: "klein fehler", "data-k": "posten-fehler" }, D.fehler) : null,
    h("p", { class: "klein leise" }, foto ? "Nur deine Freunde sehen deinen Vornamen und dieses eine Foto. Deine anderen Fortschrittsfotos und dein Gewicht bleiben privat." : "Nur deine Freunde sehen deinen Vornamen, " + (lauf ? "den Lauf (ohne Puls und Notiz)" : "das Training") + " und das Foto."),
    schon ? h("p", { class: "klein", "data-k": "posten-schon" }, "Das steht schon im Feed. Neu posten ersetzt den Beitrag, „Stark“ und Kommentare bleiben.") : null,
    foto && !fotoDaten ? null : knopf(D.laeuft ? "Wird gepostet …" : schon ? "Neu posten" : "Posten", () => feedPosten(D), "posten-los", "haupt breit"),
    knopf("Abbrechen", zu, "posten-zu", "zweit breit")];
}
Object.assign(ICONS, { blase: "M5 5.5h14A1.5 1.5 0 0 1 20.5 7v8a1.5 1.5 0 0 1-1.5 1.5h-7l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5z", bild: "M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-11zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.5h.01",
  kamera: "M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.5-2h5L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  flamme: "M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.6 3.9-8.8.9 1.9 1.6 3 3 3.6C12.8 7.3 13.6 5 14 3c2.6 2.4 4.5 6.1 4.5 10.2 0 4.6-2.7 7.8-6.5 7.8z" });
