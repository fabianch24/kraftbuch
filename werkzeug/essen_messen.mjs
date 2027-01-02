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

// Runde 2: zwei Antwortformate vergleichen. Die Anweisung wird im Abruf ausgetauscht, die rohe Antwort gespeichert und später ausgewertet.
const basis = neu.essenAnweisung(false, true), regel4 = basis.split("\n").find((z) => z.startsWith("4.")), beispiel = basis.slice(basis.indexOf('{"name": "Reis"'), basis.indexOf("}]", basis.indexOf('{"name": "Reis"')) + 1);
const mengen = " Nennt die NOTIZ Mengen, übernimm jede Zutat der Notiz mit genau diesen Gramm und lass keine weg.";
const FORMATE = {
  portion: basis.replace(regel4, '4. Je Zutat "kcal", "eiweiss", "kh" (Kohlenhydrate) und "fett" für genau die genannte Menge, nicht für 100 g. Beispiel: 180 g gekochter Reis haben etwa 210 kcal.' + mengen).replace(beispiel, '{"name": "Reis", "gramm": 180, "kcal": 210, "eiweiss": 6, "kh": 45, "fett": 0.5}').replace("höchstens 8", "höchstens 10"),
  je100: basis.replace(regel4, '4. Je Zutat die Nährwerte von 100 g dieses Lebensmittels, nicht der Portion: "kcal_100g", "eiweiss_100g", "kh_100g" (Kohlenhydrate) und "fett_100g".' + mengen).replace(beispiel, '{"name": "Reis", "gramm": 180, "kcal_100g": 117, "eiweiss_100g": 3.3, "kh_100g": 25, "fett_100g": 0.3}').replace("höchstens 8", "höchstens 10"),
};
let format = "portion";
const echt = globalThis.fetch;
const tausch = async (url, o) => { const b = JSON.parse(o.body); b.messages[0].content = FORMATE[format]; const r = await echt(url, { ...o, body: JSON.stringify(b) }); if (r.ok) { const j = await r.clone().json().catch(() => null); roh = (j && j.choices && j.choices[0].message.content) || ""; } return r; };
const kiNeu = neu.erstelle({ env, fetch: tausch, studienUrl: "", pruefeToken: async () => ({ uid: "messung", email: "" }) });
const zeilen = [];
for (const [modell, fmt, mitNotiz] of [["cf-foto", "portion", false], ["cf-foto", "portion", true], ["cf-foto", "je100", false], ["cf-foto", "je100", true], ["cf-foto2", "portion", false], ["cf-foto2", "portion", true]]) {
  format = fmt; neu.MODELLE.splice(0, neu.MODELLE.length, ...alle.neu.filter((m) => m.id === modell));
  for (const g of gerichte) {
    let r, ms = 0;
    for (let versuch = 1; versuch <= 2; versuch++) {
      roh = ""; r = await kiNeu.bearbeite({ token: "x", daten: { was: "essen", bild: g.bild, ...(mitNotiz ? { notiz: g.notiz } : {}) } });
      if (r.status === 200) { ms = r.body.ms; break; }
      await warte(15000);
    }
    zeilen.push({ modell, format: fmt, notiz: mitNotiz, id: g.id, wahr: { kcal: Math.round(g.kcal), eiweiss: Math.round(g.eiweiss) }, ms, roh, ...(r.status === 200 ? {} : { fehler: String((r.log && (r.log.versucht || r.log.fehler)) || r.status) }) });
    console.log(modell, fmt, mitNotiz ? "notiz" : "", g.id, r.status, ms);
    writeFileSync(ordner + "/ergebnis.json", JSON.stringify(zeilen, null, 1));
    await warte(500);
  }
}
