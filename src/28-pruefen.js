/* ---------- Beschädigte Daten (ab 3.208) ----------
   Ein kaputter Eintrag darf höchstens sich selbst kosten: Er wird beiseitegelegt (kb-defekt, steht mit in der Sicherungsdatei) und nicht
   angezeigt. Lässt sich die Kopie nicht speichern, wird der alte Stand nicht mehr überschrieben (lsGesperrt in 10-kern.js).
   Was ein Eintrag mindestens braucht, steht in SICHER_PRUEFEN (27-sicherung.js). Gelöschtes ({ weg }) braucht nichts. */
const brauchbar = (feld, x) => istEintrag(x) && (!!x.weg || !SICHER_PRUEFEN[feld] || !!SICHER_PRUEFEN[feld](x));
function beiseite(feld, id, wert, schluessel) {
  const liste = ls.get("kb-defekt", []), l = Array.isArray(liste) ? liste : [], inhalt = JSON.stringify(wert);
  if (l.some((d) => d.feld === feld && d.id === id && JSON.stringify(d.wert) === inhalt)) return true;
  if (ls.set("kb-defekt", [...l, { am: jetzt(), feld, id, wert }])) { ls.set("kb-defekt-neu", true); return true; }
  lsGesperrt.add(schluessel || "kb-db"); ls.set("kb-defekt-neu", true); return false;
}
// Liest einen gespeicherten Stand. Unlesbares wird als Text aufgehoben, bevor irgendetwas darüber geschrieben wird.
function standLesen(k, gut) {
  let roh = null; try { roh = localStorage.getItem(k); } catch (e) { return null; }
  if (roh == null) return null;
  try { const v = JSON.parse(roh); if (v === null || gut(v)) return v; } catch (e) { fehlerMerken(e); }
  beiseite(k, "ganz", roh, k);
  if (k === "kb-db") { ls.del("kb-mt"); ls.del("kb-offen"); S.dbUnlesbar = true; } // angemeldet: danach wieder alles aus der Cloud holen
  return null;
}
function standPruefen() {
  const db = S.db;
  for (const feld of Object.keys(SICHER_PRUEFEN)) {
    if (!istEintrag(db[feld])) { beiseite(feld, "alle", db[feld]); db[feld] = {}; continue; }
    for (const [id, x] of Object.entries(db[feld])) if (!brauchbar(feld, x)) { if (x != null) beiseite(feld, id, x); delete db[feld][id]; }
  }
  if (db.plan && !(istEintrag(db.plan) && (db.plan.weg || Array.isArray(db.plan.tage)))) { beiseite("plan", "plan", db.plan); db.plan = null; }
  if (!istEintrag(db.einst)) { beiseite("einst", "einst", db.einst); db.einst = { ...EINST_START }; }
}
// Fehlende Teile ergänzen (Stand aus einer älteren Version), dann prüfen: beim Start und wenn ein beiseitegelegtes Konto zurückkommt
function standAuffuellen() {
  for (const k of ["uebungen", "vorlagen", "trainings", "koerper", "essen", "notizen"]) S.db[k] = S.db[k] || {};
  if (S.db.plan === undefined) S.db.plan = null;
  S.db.einst = { ...EINST_START, ...(S.db.einst || {}) };
  standPruefen(); // ab 3.208: Kaputtes beiseitelegen, bevor etwas damit rechnet
}
