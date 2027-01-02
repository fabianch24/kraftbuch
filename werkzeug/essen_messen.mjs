// Misst die Essens-Schätzung mit gewogenen Mahlzeiten (ab 3.282). Bilder und Messwerte: Nutrition5k von Google, Lizenz CC BY 4.0
// (github.com/google-research-datasets/Nutrition5k); sie werden nur zum Messen geladen und nicht ins Repo gelegt.
// Aufruf: node werkzeug/essen_messen.mjs <alte ki/kern.mjs>   Schlüssel: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GROQ_API_KEY.
// Braucht python3 mit Pillow. Schreibt .cache/essen/ergebnis.json und eine Tabelle auf die Ausgabe. Kontingent: rund 150 Fotoanfragen.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const N5K = "https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset/";
const GERICHTE = "1557937157 1558110478 1558461792 1558722247 1559849497 1560800988 1560801829 1561393764 1561667238 1561739238 1562691064 1562774206 1562788568 1563898019 1564427455 1565811061 1566414291 1566838407".split(" ");
// Namen der Zutaten für die Messung „mit Mengen in der Notiz“, so wie man sie selbst tippen würde
const DEUTSCH = { "olive oil": "Olivenöl", bacon: "Bacon", "egg whites": "Eiklar", berries: "Beeren", milk: "Milch", "chia seeds": "Chiasamen", "greek yogurt": "griechischer Joghurt", "sweet potato": "Süßkartoffel", pepper: "Pfeffer", cauliflower: "Blumenkohl", chickpeas: "Kichererbsen", salt: "Salz", bulgur: "Bulgur", kale: "Grünkohl", "lemon juice": "Zitronensaft", parsley: "Petersilie", "scrambled eggs": "Rührei", "mixed greens": "Blattsalat", raspberries: "Himbeeren", "roasted potatoes": "Ofenkartoffeln", vinaigrette: "Essig-Öl-Dressing", cantaloupe: "Honigmelone", blackberries: "Brombeeren", granola: "Knuspermüsli", squash: "Kürbis", "pepperoni pizza": "Salamipizza", broccoli: "Brokkoli", pineapple: "Ananas", watermelon: "Wassermelone", "fried rice": "gebratener Reis", yam: "Süßkartoffel", "hash browns": "Kartoffelpuffer", "grilled chicken": "gegrilltes Hähnchen", olives: "Oliven", "cherry tomatoes": "Kirschtomaten", almonds: "Mandeln", apple: "Apfel", strawberries: "Erdbeeren", eggs: "Eier", "caesar salad": "Caesar-Salat", sugar: "Zucker", garlic: "Knoblauch", "soy sauce": "Sojasauce", "bok choy": "Pak Choi", "white rice": "Reis", pork: "Schweinefleisch", chicken: "Hähnchen", carrot: "Karotte", "spinach (raw)": "Spinat roh", "chicken breast": "Hähnchenbrust", "bell peppers": "Paprika", onions: "Zwiebeln", pears: "Birne", grapes: "Weintrauben", quinoa: "Quinoa", pilaf: "Reispfanne", "green onions": "Frühlingszwiebeln", "country rice": "Reis", "corn on the cob": "Maiskolben", fish: "Fisch" };
const MODELLE_MESSEN = (process.env.MODELLE || "cf-foto cf-foto2 groq-foto").split(" ");

const ordner = resolve(".cache/essen"); mkdirSync(ordner, { recursive: true });
const laden = async (pfad, datei) => { if (!existsSync(datei)) { const r = await fetch(N5K + pfad); if (!r.ok) throw new Error(pfad + " " + r.status); writeFileSync(datei, Buffer.from(await r.arrayBuffer())); } return readFileSync(datei); };
const meta = new Map(String(await laden("metadata/dish_metadata_cafe1.csv", ordner + "/meta.csv")).split("\n").map((z) => { const p = z.trim().split(","); const zutaten = [];
  for (let i = 6; i + 6 < p.length; i += 7) zutaten.push({ name: p[i + 1], g: Number(p[i + 2]) });
  return [p[0], { kcal: Number(p[1]), gramm: Number(p[2]), eiweiss: Number(p[5]), zutaten }]; }));
const gerichte = [];
for (const id of GERICHTE) {
  const png = ordner + "/" + id + ".png", jpg = ordner + "/" + id + ".jpg";
  await laden("imagery/realsense_overhead/dish_" + id + "/rgb.png", png);
  // wie die App: höchstens 640 Pixel, JPEG 72
  execFileSync("python3", ["-P", "-c", "import sys\nfrom PIL import Image\ni=Image.open(sys.argv[1]).convert('RGB'); i.thumbnail((640,640)); i.save(sys.argv[2],quality=72)", png, jpg]);
  const w = meta.get("dish_" + id);
  const notiz = w.zutaten.filter((z) => Math.round(z.g) >= 3).sort((a, b) => b.g - a.g).map((z) => Math.round(z.g) + " g " + (DEUTSCH[z.name] || z.name)).join(", ").slice(0, 300);
  gerichte.push({ id, ...w, notiz, bild: "data:image/jpeg;base64," + readFileSync(jpg).toString("base64") });
}

const neu = await import("../ki/kern.mjs"), alt = await import(pathToFileURL(resolve(process.argv[2])));
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
let roh = "";
const mitlesen = async (url, o) => { const r = await fetch(url, o); if (r.ok) { const j = await r.clone().json().catch(() => null); roh = (j && j.choices && j.choices[0].message.content) || ""; } return r; };
const env = (k) => (k === "KI_NUTZER" ? "messung" : k === "CLOUDFLARE_API_TOKEN" || k === "CLOUDFLARE_ACCOUNT_ID" || k === "GROQ_API_KEY" ? process.env[k] : undefined);
const ki = (modul) => modul.erstelle({ env, fetch: mitlesen, studienUrl: "", pruefeToken: async () => ({ uid: "messung", email: "" }) });
const alle = { neu: [...neu.MODELLE], alt: [...alt.MODELLE] };
async function schaetze(art, modell, daten) {
  const modul = art === "alt" ? alt : neu;
  modul.MODELLE.splice(0, modul.MODELLE.length, ...alle[art].filter((m) => m.id === modell));
  let r;
  for (let versuch = 1; versuch <= 3; versuch++) {
    r = await ki(modul).bearbeite({ token: "x", daten: { was: "essen", ...daten } });
    if (r.status === 200) return r.body;
    await warte(versuch * 20000); // Grenze je Minute oder Aussetzer
  }
  return { fehler: (r.log && (r.log.versucht || r.log.fehler)) || r.status };
}

const zeilen = [];
for (const modell of MODELLE_MESSEN) {
  for (const g of gerichte) {
    for (const [art, mitNotiz] of [["alt", false], ["neu", false], ["alt", true], ["neu", true]]) {
      if (mitNotiz && modell !== MODELLE_MESSEN[0]) continue;
      roh = "";
      const r = await schaetze(art, modell, { bild: g.bild, ...(mitNotiz ? { notiz: g.notiz } : {}) });
      const merke = (variante, w) => zeilen.push({ modell, variante: variante + (mitNotiz ? "+notiz" : ""), id: g.id, wahr: { kcal: Math.round(g.kcal), eiweiss: Math.round(g.eiweiss) }, ...(w ? { kcal: w.kcal, eiweiss: w.eiweiss, ms: r.ms } : { fehler: r.fehler || "kein Essen" }) });
      const ok = r.essen === true;
      if (art === "alt") merke("alt", ok ? r : null);
      else {
        merke("zutaten+tabelle", ok ? r : null);
        const ohne = ok && neu.ausZutaten(neu.jsonAus(roh), false);
        merke("zutaten", ok ? ohne || r : null);
        if (ok) zeilen[zeilen.length - 2].zutaten = (r.zutaten || []).map((z) => z.name + " " + z.g + (z.tabelle ? " T" : ""));
      }
      console.log(modell, art, mitNotiz ? "notiz" : "", g.id, ok ? r.kcal + "/" + Math.round(g.kcal) + " kcal, " + r.ms + " ms" : JSON.stringify(r.fehler || "kein Essen"));
      await warte(modell.startsWith("groq") ? 9000 : 1000);
    }
  }
  writeFileSync(ordner + "/ergebnis.json", JSON.stringify(zeilen, null, 1));
}

// Nur Gerichte vergleichen, bei denen alle Varianten eines Modells geantwortet haben
const mittel = (a) => a.reduce((x, y) => x + y, 0) / a.length, median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
console.log("\n| Modell | Notiz | Variante | Gerichte | Kalorien daneben (Mittel) | Kalorien daneben (Mitte) | Eiweiß daneben (Mittel) | Sekunden |\n|---|---|---|---|---|---|---|---|");
for (const modell of MODELLE_MESSEN) for (const notiz of ["", "+notiz"]) {
  const z = zeilen.filter((x) => x.modell === modell && x.variante.endsWith("+notiz") === !!notiz); if (!z.length) continue;
  const raus = new Set(z.filter((x) => x.fehler != null).map((x) => x.id));
  for (const variante of ["alt", "zutaten", "zutaten+tabelle"]) {
    const l = z.filter((x) => x.variante === variante + notiz && !raus.has(x.id)); if (!l.length) continue;
    const k = l.map((x) => (Math.abs(x.kcal - x.wahr.kcal) / x.wahr.kcal) * 100), e = l.map((x) => Math.abs(x.eiweiss - x.wahr.eiweiss));
    console.log("|", [modell, notiz ? "Mengen" : "ohne", variante, l.length + " von " + gerichte.length, mittel(k).toFixed(0) + " %", median(k).toFixed(0) + " %", mittel(e).toFixed(1) + " g", (mittel(l.map((x) => x.ms)) / 1000).toFixed(1)].join(" | "), "|");
  }
}
