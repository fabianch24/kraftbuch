// Meldungen, die gerade nicht als Mail hinausgehen (ab 3.282): bei Netlify Blobs zwischenlagern, bis sie zugestellt sind, höchstens 90 Tage.
// laden() liefert den Speicher (get/setJSON/list/delete), in den Tests ein nachgestellter.
export const HALTBAR = 90 * 86400000;
const blobs = async () => (await import("@netlify/blobs")).getStore("meldungen");

export async function lege(m, { laden = blobs, jetzt = Date.now() } = {}) {
  await (await laden()).setJSON(jetzt + "-" + Math.random().toString(36).slice(2, 10), { zeit: jetzt, betreff: m.betreff, text: m.text, html: m.html });
}

// Schickt die Wartenden nach (ältestes zuerst, höchstens 20 je Lauf). Beim ersten Fehlschlag abbrechen: dann geht die Mail insgesamt nicht.
export async function nachsenden(senden, { laden = blobs, jetzt = Date.now() } = {}) {
  const lager = await laden(), keys = (await lager.list()).blobs.map((b) => b.key).sort();
  let gesendet = 0, weg = 0;
  for (const k of keys) {
    const m = await lager.get(k, { type: "json" });
    if (!m || jetzt - m.zeit > HALTBAR) { await lager.delete(k); weg++; continue; }
    if (gesendet >= 20) break;
    try { await senden(m); } catch (e) { return { gesendet, weg, offen: keys.length - gesendet - weg, fehler: String(e && e.message).slice(0, 60) }; }
    await lager.delete(k); gesendet++;
  }
  return { gesendet, weg, offen: keys.length - gesendet - weg };
}
