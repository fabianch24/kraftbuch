// Meldungen aus dem Feed (ab 3.147, App Store 1.2: „melden“): prüft die Angaben und baut die Mail an den Betreiber. Der gemeldete Text ist fremd, deshalb nur als Text.
export const GRUENDE = { beleidigung: "Beleidigung oder Mobbing", hass: "Hass oder Diskriminierung", sexuell: "Sexueller Inhalt", gewalt: "Gewalt oder Drohung", rechte: "Eigenes Foto oder eigene Daten", anderes: "Etwas anderes" };
const ARTEN = { beitrag: "Beitrag", kommentar: "Kommentar", person: "Person" };
const kennung = (x) => (typeof x === "string" && /^[A-Za-z0-9_-]{1,120}$/.test(x) ? x : "");
const text = (x, max) => String(x == null ? "" : x).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function meldung(d, von) {
  if (!d || typeof d !== "object" || !Object.hasOwn(ARTEN, d.art) || !Object.hasOwn(GRUENDE, d.grund)) return null;
  const person = kennung(d.person), id = kennung(d.id), post = kennung(d.post);
  if (!person || person === von || (d.art !== "person" && !id) || (d.art === "kommentar" && !post)) return null;
  const ort = d.art === "beitrag" ? "feed/" + id : d.art === "kommentar" ? "feed/" + post + "/kommentare/" + id : "gym/" + person;
  const zeilen = ["Grund: " + GRUENDE[d.grund], "Gemeldet: " + ARTEN[d.art] + " von " + (text(d.name, 24) || "ohne Namen") + " (Kennung " + person + ")", "Inhalt laut Meldung: " + (text(d.text, 600) || "ohne Text"), "Ort in Firestore: " + ort, "Gemeldet von Kennung: " + von,
    "", "Was tun: in der Firebase-Konsole (Projekt fabians-kraftbuch) unter Firestore den Ort öffnen und prüfen. Verstößt der Inhalt gegen die Regeln, das Dokument löschen. Bei schweren oder wiederholten Fällen unter Authentication das Konto mit der Kennung deaktivieren."];
  return { betreff: "Kraftbuch-Meldung: " + ARTEN[d.art] + ", " + GRUENDE[d.grund], text: zeilen.join("\n"), html: "<!doctype html><html lang=\"de\"><body style=\"font:16px/1.5 sans-serif\">" + zeilen.map((z) => "<p>" + esc(z) + "</p>").join("") + "</body></html>" };
}

// Höchstens 10 Meldungen je Person und Stunde (je Instanz der Funktion)
export function bremse(max = 10, dauer = 3600000) {
  const gezaehlt = new Map();
  return (uid, t = Date.now()) => { const l = (gezaehlt.get(uid) || []).filter((x) => t - x < dauer); if (l.length >= max) return false; l.push(t); gezaehlt.set(uid, l); if (gezaehlt.size > 2000) gezaehlt.delete(gezaehlt.keys().next().value); return true; };
}
