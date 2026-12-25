/* ---------- Konto und alle Daten löschen (ab 3.147, Vorbereitung App Store: Apple 5.1.1(v), Google „Konto löschen“) ----------
   Diese eine Funktion nutzen die App (32-schutz.js) und die Seite konto-loeschen.html (bauen.py setzt sie dort ein). Deshalb steht hier nichts aus der App.
   Reihenfolge: erst Spuren bei anderen (Stark, Kommentare), dann eigene Beiträge, Freundschaften und Wochenstand, zuletzt die privaten Daten.
   Bricht etwas ab (kein Netz), wirft sie einen Fehler; ein zweiter Versuch räumt den Rest auf. Das Google-Konto selbst bleibt unberührt. */
async function kontoDatenLoeschen(fs, db, uid) {
  const dok = (...t) => fs.doc(db, ...t), sammlung = (...t) => fs.collection(db, ...t);
  const suche = async (c, feld, op) => (await fs.getDocs(fs.query(c, fs.where(feld, op, uid)))).docs;
  const verboten = (e) => /permission|insufficient/i.test(String(e && (e.code || e.message || e)));
  const wennErlaubt = async (tun) => { try { return await tun(); } catch (e) { if (!verboten(e)) throw e; return null; } }; // fremder Beitrag nicht mehr sichtbar oder Regel noch alt
  for (const p of (await wennErlaubt(() => suche(sammlung("feed"), "sicht", "array-contains"))) || []) {
    const d = p.data(); if (d.uid === uid) continue;
    if ((d.likes || []).includes(uid)) await wennErlaubt(() => fs.updateDoc(dok("feed", p.id), { likes: fs.arrayRemove(uid) }));
    for (const k of (await wennErlaubt(() => suche(sammlung("feed", p.id, "kommentare"), "uid", "=="))) || []) await wennErlaubt(() => fs.deleteDoc(dok("feed", p.id, "kommentare", k.id)));
  }
  const liste = await wennErlaubt(() => fs.getDoc(dok("nutzer", uid, "daten", "kommentare"))); // eigene Kommentare, auch unter Beiträgen, die man nicht mehr sieht
  for (const ort of (liste && liste.exists() && liste.data().ids) || []) { const [p, k] = String(ort).split("/"); if (p && k) await wennErlaubt(() => fs.deleteDoc(dok("feed", p, "kommentare", k))); }
  // ab 3.237: „Stark“ unter Beiträgen, die man nicht mehr sieht (die Liste führt starkMerken in 39-feed.js); gibt es den Beitrag nicht mehr, ist nichts zu tun
  for (const p of (liste && liste.exists() && liste.data().stark) || []) await wennErlaubt(() => fs.updateDoc(dok("feed", String(p)), { likes: fs.arrayRemove(uid) }).catch((e) => { if (!/not-found|no document/i.test(String(e && (e.code || e.message)))) throw e; }));
  for (const p of await suche(sammlung("feed"), "uid", "==")) {
    for (const k of (await fs.getDocs(sammlung("feed", p.id, "kommentare"))).docs) await fs.deleteDoc(dok("feed", p.id, "kommentare", k.id));
    await fs.deleteDoc(dok("feed", p.id));
  }
  for (const feld of ["von", "an"]) for (const f of await suche(sammlung("freundschaften"), feld, "==")) await fs.deleteDoc(dok("freundschaften", f.data().von + "_" + f.data().an));
  await fs.deleteDoc(dok("gym", uid));
  for (const u of (await wennErlaubt(() => suche(sammlung("uebernahme"), "neu", "=="))) || []) await wennErlaubt(() => fs.deleteDoc(dok("uebernahme", u.id)));
  for (const d of (await fs.getDocs(sammlung("nutzer", uid, "daten"))).docs) await fs.deleteDoc(dok("nutzer", uid, "daten", d.id));
}
