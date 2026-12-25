/* ---------- Health Connect, nur in der Android-App (Ordner huelle/, HealthConnect.kt) ----------
   Freiwillig, zwei Schalter unter Einstellungen › Health Connect, beide am Anfang aus: Körpergewicht lesen und fertige Trainings eintragen.
   Das Gewicht landet als kg-<Tag> in S.db.koerper wie jedes andere, mit hc = Zeit der Messung. Es geht damit nur den Weg, den Körperwerte schon
   gehen (Gerät, mit Anmeldung Firestore). Freunde und KI bekommen es nicht.
   Die Schalter gelten je Gerät und liegen in „kb-hc“: { gewicht, training, seit, da }. seit = Trainings erst ab dem Einschalten,
   da = { Trainings-Kennung: Stand (t) }, was schon in Health Connect steht. Doppelte verhindert zusätzlich Health Connect über die Kennung.
   Löschen gibt es dort nicht: Ein hier gelöschtes Training bleibt in Health Connect stehen, das sagt die Karte auch. */
const HEALTH = HUELLE && HUELLE.health || null, HC_TAGE = 30, HC_FRAGEN = {
  gewicht: "Darf das Kraftbuch dein Körpergewicht aus Health Connect lesen? Es steht dann unter Fortschritt und wird genauso gespeichert wie ein Gewicht, das du selbst einträgst. Freunde, KI und Werbung bekommen es nie.",
  training: "Darf das Kraftbuch deine fertigen Trainings in Health Connect eintragen? Geschrieben werden Name, Beginn und Ende, ab jetzt nach jedem Training. Andere Apps sehen sie nur, wenn du es ihnen dort erlaubst.",
};
const hcStand = () => ls.get("kb-hc", {}) || {}, hcMerken = (x) => ls.set("kb-hc", { ...hcStand(), ...x });
let hcReihe = Promise.resolve();
S.hc = null; // was Android erlaubt: { da: "ja" | "holen" | "nein", gewicht, training }; null = noch nicht gefragt

function hcSchalten(was, an) {
  S.hcNein = null;
  if (an) S.dialog = { art: "aktion", titel: HC_FRAGEN[was], aktionen: [["Ja, weiter", () => hcVerbinden(was), "hc-ja"]] }; else hcMerken({ [was]: false });
  render();
}
async function hcVerbinden(was) {
  S.dialog = null; render();
  try {
    S.hc = await HEALTH.erlauben(was); // Android fragt jetzt selbst noch einmal
    if (!S.hc[was]) S.hcNein = was;
    else {
      hcMerken(was === "training" ? { training: true, seit: jetzt() } : { gewicht: true }); const neu = await hcAbgleich();
      S.hinweis = was === "training" ? "Ab jetzt steht jedes fertige Training in Health Connect." : neu === 1 ? "1 Gewicht übernommen." : neu ? neu + " Gewichte übernommen." : "Verbunden. Neue Gewichte kommen von selbst.";
    }
  } catch (e) { S.hinweis = "Health Connect ist gerade nicht erreichbar. Versuch es später noch einmal."; }
  render();
}
// Beim Start, beim Zurückkommen in die App und nach jedem Training. Nacheinander, damit nichts doppelt läuft; was scheitert, kommt beim nächsten Mal dran.
function hcAbgleich() { hcReihe = hcReihe.then(hcLauf).catch((e) => { console.warn("Health Connect:", (e && e.message) || e); return 0; }); return hcReihe; }
function hcBald() { if (HEALTH && (hcStand().gewicht || hcStand().training)) setTimeout(hcAbgleich, 1000); }
async function hcLauf() {
  const E = hcStand(); if (!E.gewicht && !E.training) return 0;
  S.hc = await HEALTH.stand(); let neu = 0, fehl = null;
  if (E.gewicht && S.hc.gewicht) try { const l = await HEALTH.gewichte(jetzt() - HC_TAGE * TAG); if (hcStand().gewicht) neu = hcGewichte(l); } catch (e) { fehl = e; } // hakt das Lesen, trotzdem schreiben
  if (E.training && S.hc.training) await hcTrainings(E);
  if (fehl) throw fehl; return neu;
}
function hcGewichte(liste) { // je Tag die letzte Messung. Selbst Eingetragenes geht vor, Gelöschtes kommt nicht zurück.
  const K = S.db.koerper, tage = {}; let neu = 0;
  for (const m of liste) { if (!(m.kg >= 20 && m.kg <= 400) || m.zeit > jetzt()) continue; const tag = tagSchluessel(new Date(m.zeit)); if (!tage[tag] || m.zeit > tage[tag].zeit) tage[tag] = m; }
  for (const [tag, m] of Object.entries(tage)) {
    const id = "kg-" + tag, alt = K[id], kg = Math.round(m.kg * 10) / 10;
    if (alt && (alt.weg ? m.zeit <= alt.t : !alt.hc || m.zeit <= alt.hc)) continue;
    const d = new Date(m.zeit); d.setHours(12, 0, 0, 0); K[id] = { id, t: jetzt(), datum: d.getTime(), kg, hc: m.zeit }; neu++;
  }
  if (neu) { sichern(); renderLeise(); } return neu;
}
async function hcTrainings(E) {
  const ab = Math.max(E.seit || jetzt(), jetzt() - 2 * HC_TAGE * TAG), dran = Object.values(S.db.trainings).filter((tr) => !tr.weg && tr.ende >= ab && tr.ende <= jetzt()), da = {};
  for (const tr of dran) if ((E.da || {})[tr.id] != null) da[tr.id] = E.da[tr.id];
  const liste = dran.filter((tr) => da[tr.id] !== (tr.t || 0)).map((tr) => ({ id: tr.id, version: tr.t || 0, start: tr.start, ende: Math.max(tr.ende, tr.start + 60000), titel: enText(tr.name || "Krafttraining"), beweglichkeit: !!tr.mobility }));
  if (!liste.length) return; const fertig = new Set(await HEALTH.trainings(liste));
  for (const x of liste) if (fertig.has(x.id)) da[x.id] = x.version; hcMerken({ da });
}

function hcKarte(karte, schalter) { // Einstellungen › Health Connect
  if (!S.hc) { HEALTH.stand().catch(() => ({ da: "nein" })).then((s) => { S.hc = s; renderLeise(); }); return karte(null, h("p", { class: "klein leise" }, "Einen Moment …")); }
  const E = hcStand(), an = (was) => !!(E[was] && S.hc[was]), oeffnen = (text, k) => h("div", null, knopf(text, () => HEALTH.oeffnen().catch(() => { S.hinweis = "Health Connect ließ sich nicht öffnen."; render(); }), k, "klein zweit"));
  const was = h("p", { class: "klein leise" }, "Health Connect sammelt auf deinem Handy Werte aus Waagen, Uhren und anderen Apps. Beides hier ist freiwillig.");
  if (S.hc.da === "nein") return karte(null, was, h("p", { "data-k": "hc-fehlt" }, "Dein Handy unterstützt Health Connect leider nicht."));
  if (S.hc.da === "holen") return karte(null, was, h("p", { "data-k": "hc-holen-text" }, "Auf deinem Handy fehlt Health Connect noch, oder es ist zu alt."), oeffnen("Im Play Store holen", "hc-holen"));
  const fehlt = S.hcNein || ["gewicht", "training"].find((x) => E[x] && !S.hc[x]);
  return karte(null, was,
    schalter("hc-gewicht", "Gewicht übernehmen", "Liest dein Körpergewicht, am Anfang die letzten 30 Tage", an("gewicht"), (x) => hcSchalten("gewicht", x)),
    schalter("hc-training", "Trainings eintragen", "Schreibt Name, Beginn und Ende jedes fertigen Trainings", an("training"), (x) => hcSchalten("training", x)),
    fehlt ? h("p", { class: "klein", "data-k": "hc-nein" }, "Android gibt die Erlaubnis gerade nicht. Schalte sie in Health Connect bei den App-Berechtigungen für das Kraftbuch ein.") : null,
    oeffnen("Health Connect öffnen", "hc-oeffnen"),
    h("p", { class: "mini leise" }, "Schaltest du etwas aus, bleibt stehen, was schon übertragen ist. Löschst du hier ein Training, lösch es in Health Connect extra."));
}
if (HEALTH) {
  setTimeout(hcBald, 2000); // erst die App zeigen
  document.addEventListener("visibilitychange", () => { if (document.hidden) return; hcBald(); if (S.ansicht === "mehr" && S.para.teil === "health") HEALTH.stand().then((s) => { S.hc = s; if (S.hcNein && s[S.hcNein]) S.hcNein = null; renderLeise(); }).catch(() => {}); }); // Rechte draußen geändert
}
