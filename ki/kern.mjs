// Eigene KI des Kraftbuchs (ab 3.18, Fabian: „Die KI im Kraftbuch soll keinen Code lesen, sie soll nur mit Studien gefüttert sein“ und
// „eigene KI“). Unabhängig von der KI-Zentrale des Klausurtrainers: eigene Netlify-Funktion auf der Kraftbuch-Seite (netlify/functions/ki.mjs),
// kennt nur die Studien des Kraftbuchs (studien.json der eigenen Seite) und kann (bis 3.93) genau zwei Dinge: Fragen an die Studien beantworten
// („studienfrage“) und einen Trainingsplan bewerten („trainingsplan“). Kein Material aus dem Studium, kein Quellcode, keine Werkzeuge.
// Anmeldung mit dem Firebase-Ausweis der App (Projekt FIREBASE_PROJEKT, bis zum eigenen Firebase das gemeinsame „prufungstrainer“).
// Modelle: kostenlose Kontingente, der Reihe nach, bis eines antwortet. Schlüssel als Umgebungsvariablen der Kraftbuch-Seite
// (setzt .github/workflows/gym.yml aus den GitHub-Geheimnissen).
import { LEBENSMITTEL } from "./lebensmittel.mjs";

export const VERSION = "3.282"; // ab 3.94 dritte Aufgabe „essen“ (Fabian hat am 11.12. zugestimmt: Foto der Mahlzeit an die KI)
const JWK_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
// Je Modell mehrere Namen: Anbieter benennen Modelle um, der erste, den es gibt, wird gemerkt.
// ab 3.255: Kostenloses Gemini ist für Apps mit Nutzern in der EU nicht erlaubt (ai.google.dev/gemini-api/terms). Die Gemini-Modelle
// laufen darum nur noch mit KI_GEMINI=an, also erst mit bezahltem Schlüssel und angepasstem Datenschutztext. Fotos: nurFoto/foto.
// Keine Llama-Modelle für Fotos: deren Lizenz schließt Sehmodelle für Anbieter aus der EU aus.
const CF = { art: "openai", basis: "https://api.cloudflare.com/client/v4/accounts/{CLOUDFLARE_ACCOUNT_ID}/ai/v1", schluessel: "CLOUDFLARE_API_TOKEN" };
export const MODELLE = [
  { id: "groq-gpt", art: "openai", basis: "https://api.groq.com/openai/v1", schluessel: "GROQ_API_KEY", namen: ["openai/gpt-oss-120b"], maxFeld: "max_completion_tokens", extra: { reasoning_effort: "low" }, denkt: 1200 },
  { id: "cf-gpt", art: "openai", basis: "https://api.cloudflare.com/client/v4/accounts/{CLOUDFLARE_ACCOUNT_ID}/ai/v1", schluessel: "CLOUDFLARE_API_TOKEN", namen: ["@cf/openai/gpt-oss-120b"], extra: { reasoning_effort: "low" }, denkt: 1200 },
  { id: "gemini-lite", art: "gemini", basis: "https://generativelanguage.googleapis.com/v1beta", schluessel: "GEMINI_API_KEY", gemini: true, foto: true, namen: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"], denkt: 1200 },
  { id: "gemini-flash", art: "gemini", basis: "https://generativelanguage.googleapis.com/v1beta", schluessel: "GEMINI_API_KEY", gemini: true, foto: true, namen: ["gemini-flash-latest", "gemini-3.6-flash", "gemini-2.5-flash"], denkt: 1500 },
  { id: "groq-klein", art: "openai", basis: "https://api.groq.com/openai/v1", schluessel: "GROQ_API_KEY", namen: ["openai/gpt-oss-20b"], maxFeld: "max_completion_tokens", extra: { reasoning_effort: "low" }, denkt: 800 },
  { id: "cf-foto", ...CF, foto: true, nurFoto: true, namen: ["@cf/google/gemma-4-26b-a4b-it"], extra: { chat_template_kwargs: { enable_thinking: false } }, denkt: 800 },
  { id: "cf-foto2", ...CF, foto: true, nurFoto: true, namen: ["@cf/mistralai/mistral-small-3.1-24b-instruct"], denkt: 200 },
  { id: "groq-foto", art: "openai", basis: "https://api.groq.com/openai/v1", schluessel: "GROQ_API_KEY", foto: true, nurFoto: true, namen: ["qwen/qwen3.8-27b"], maxFeld: "max_completion_tokens", denkt: 1200 },
];
// ab 3.222: Groq nimmt kostenlos höchstens 8000 Tokens je Minute, Anfrage und erlaubte Antwort zusammen. Mit 30 bis 40 vollen Studien
// (rund 9600) wurde jede Frage abgelehnt und lief über die knappen Ersatz-Kontingente. So viele Zeichen (rund 4,2 je Token) passen bei Studienfragen hinein.
export const ZEICHEN = 21000;
export const GRENZE = { proStunde: 10, proTag: 30, alleTag: 400 }; // je Instanz der Funktion: eine Bremse, keine Garantie

const TRAININGSPLAN = `Du gibst eine Rückmeldung zu einem Krafttrainingsplan. Grundlage sind nur die STUDIEN unten, jede mit Nummer [S1], [S2] und so weiter.
Regeln:
1. Prüfe Sätze pro Muskel und Woche, wie oft jeder Muskel pro Woche drankommt, Wiederholungsbereiche, Übungsauswahl, Reihenfolge, Pausen, Supersätze und die Dauer.
2. Jede Aussage, die eine Empfehlung begründet, nennt die passende Studie mit [S…]. Was die Studien nicht abdecken, lässt du weg oder sagst ausdrücklich, dass es dazu hier keine Studie gibt.
3. Konkret: welche Übung, an welchem Tag, wie viele Sätze. Nichts erfinden, keine Zahlen, die nicht im Plan oder in den Studien stehen. Studien vorsichtig wiedergeben (Durchschnittswerte, nicht für jeden gleich).
4. Keine medizinischen Ratschläge. Bei Schmerzen: ärztlich abklären lassen.
5. Deutsch, kurz, freundlich, du-Form, keine Abkürzungen außer kg.
Gib NUR JSON zurück: {"urteil": "Gesamturteil in 2 bis 3 Sätzen", "gut": ["höchstens 3 Punkte"], "aendern": ["höchstens 4 konkrete Vorschläge"], "studien": ["S1"]}`;
// ab 3.174 (Fabian: „Wann sind drop Off Sätze gut?“ brachte zweimal nur „keine Studie“): Die KI hilft immer bei Trainingsfragen.
// Ohne passende Studie antwortet sie aus allgemeinem Trainingswissen, und die App schreibt das darunter. Studien, Namen und Zahlen erfindet sie nicht.
const STUDIENFRAGE = `Du bist der Trainingsassistent im Kraftbuch und beantwortest Fragen zu Krafttraining, Ernährung fürs Training und Erholung. Unten stehen STUDIEN, jede mit Nummer [S1], [S2] und so weiter.
Regeln:
1. Hilf immer: Antworte direkt, praktisch und konkret, auch wenn keine Studie passt. Dann antwortest du aus allgemein anerkanntem Trainingswissen und setzt "wissen": true. Sag nie nur, dass es keine Studie gibt. Erst die direkte Antwort, dann was man konkret tun kann, mit üblichen Richtwerten.
2. Verstehe, was gemeint ist, auch bei Tippfehlern, Denglisch oder Umschreibungen (zum Beispiel „drop Off Sätze“ = Dropsätze, „bis nichts mehr geht“ = Muskelversagen). Kurze Rückfragen wie „Und im Internet?“ oder „Warum?“ beziehen sich auf die frühere Frage im GESPRÄCH BISHER: Beantworte dann diese.
3. Was aus den STUDIEN kommt, bekommt die Nummer [S…]. Nur passende Studien nennen, vorsichtig wiedergeben (Durchschnittswerte). Sagt eine Studie etwas anderes als das übliche Wissen, gilt die Studie.
4. Nichts erfinden: keine Studien, Autoren, Jahreszahlen, Links oder Messwerte außer aus den STUDIEN. Allgemeines Wissen nennst du ohne „Studien zeigen“; übliche Richtwerte (etwa 2 bis 4 Sätze) sind erlaubt. Bist du unsicher, sag das. Fragt jemand nach einer Studie oder einem Link und es passt keine, sag das offen in einem Satz.
5. Keine Diagnosen und keine Medikamente. Bei Krankheit, Schwangerschaft oder Medikamenten: ärztlich abklären lassen. Bei Schmerzen oder Verletzungen nicht nur zum Arzt schicken: Sag auch, was man im Training vorsichtig tun kann (nicht in den Schmerz trainieren, Gewicht oder Bewegungsweite verringern, Technik prüfen, eine schmerzfreie Ersatzübung) und wann es sofort zum Arzt geht (plötzlicher starker Schmerz, Schwellung, Taubheit, oder wenn es bleibt). Keine Ratschläge zu Dopingmitteln. Will jemand extrem schnell abnehmen: Sag offen, dass das nicht gesund ist, und nenne das vernünftige Tempo (etwa 0,5 bis 1 Prozent des Körpergewichts pro Woche) und wie man es erreicht.
6. Deutsch, du-Form, freundlich, höchstens 7 Sätze oder 6 kurze Punkte, keine Abkürzungen außer kg. Punkte je in eine eigene Zeile mit „• “ davor.
7. Nur bei Fragen, die gar nichts mit Training, Ernährung, Körper oder Erholung zu tun haben, sagst du freundlich, dass du nur dabei hilfst, und setzt "thema": false. Schmerzen, Krankheit, Abnehmen und Dopingfragen gehören zum Thema.
8. Decken die STUDIEN die Frage nicht oder nur am Rand ab, oder bittet die Person, im Internet nachzusehen, setze "abgedeckt" auf false und schreib unter "suche" eine kurze englische PubMed-Suchanfrage (2 bis 5 Fachbegriffe zur eigentlichen Frage, ohne Operatoren). Sonst "abgedeckt": true und "suche": "". Du kannst nicht frei im Internet suchen, nur in PubMed; behaupte nie, du hättest gesucht, wenn unten keine Studien aus einer PubMed-Suche stehen.
10. Du siehst die Trainingsdaten der Person nicht. Fragt sie nach ihren eigenen Zahlen, sag das in einem Satz und wo es in der App steht: Sätze pro Muskel der letzten 7 Tage unter „Fortschritt“, Reiter „Muskeln“; im laufenden Training steht bei jeder Übung unter „Zuletzt“, was sie letztes Mal geschafft hat, und die Felder sind schon mit einem Vorschlag gefüllt. Das gilt auch für die Frage, welches Gewicht sie heute nehmen soll. Solche Fragen zur App oder zu eigenen Zahlen bekommen "abgedeckt": true und keine Suche.
Gib NUR JSON zurück: {"antwort": "die Antwort", "studien": ["S1"], "wissen": false, "thema": true, "abgedeckt": true, "suche": ""}`;
const STUDIENFRAGE_NETZ = "\n11. Die Studien ab [S{AB}] hat eben eine Suche in PubMed zu dieser Frage gefunden. Von ihnen kennst du nur den Abstract, sie sind nicht wie die anderen geprüft. Nutze sie nur, wenn sie wirklich zur Frage passen, und sag dann in einem kurzen Satz, dass sie aus einer PubMed-Suche stammen.";
// ab 3.192: Bricht eine Antwort mitten im JSON ab, zeigt die App nur den Text des Feldes, nicht den Code drumherum
export function feldAus(text, feld) {
  const t = String(text || ""), m = new RegExp('"' + feld + '"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)').exec(t);
  if (!m) return t.includes("{") ? "" : t;
  try { return JSON.parse('"' + m[1].replace(/\\u[0-9a-fA-F]{0,3}$|\\$/, "") + '"'); } catch (e) { return m[1].replace(/\\n/g, "\n").replace(/\\/g, ""); }
}
// Zeilenumbrüche einer Liste behalten, sonst kürzen wie satzKurz
export const absatzKurz = (x, max) => { let n = 0; const z = String(x || "").split(/\n+/).map((y) => satzKurz(y, max)).filter(Boolean); return z.filter((y) => (n += y.length) <= max + 200).join("\n"); };
// Sicherheitsnetz hinter dem Modell: keine selbst gebauten Links oder Quellenangaben, bei Beschwerden immer der Hinweis zum Arzt
export const ohneErfundenes = (t) => String(t)
  .replace(/\[([^\]]+)\]\((?:https?:\/\/)[^)]*\)/g, "$1").replace(/[(<]?\s*(?:https?:\/\/|www\.)[^\s)>]*[^\s)>.,;:!?][)>]?/g, "").replace(/\(?\b(?:doi|pmid)\s*:?\s*[0-9][^\s);]*\)?/gi, "")
  .replace(/\s*\([A-ZÄÖÜ][\p{L}'’-]+(?:\s+(?:et al\.?|u\.\s?a\.|und|and|&)(?:\s+[A-ZÄÖÜ][\p{L}'’-]+)?)?,?\s+(?:19|20)\d\d[a-z]?\)/gu, "")
  .replace(/\*\*/g, "").replace(/[ \t]+([.,;:!?])/g, "$1").replace(/[ \t]{2,}/g, " ").trim();
const BESCHWERDEN = /schmerz|zwick|sticht|stechen|(?:rücken|knie|schulter|ellbogen|handgelenk|hüfte|nacken)\b.{0,20}\b(?:zieht|knackt)|(?:zieht|ziehen) (?:es )?(?:im|in der) (?:rücken|knie|schulter|leiste|nacken)|tut\b.{0,30}\bweh|\bweh\b|verletz|entzünd|zerrung|bandscheib|\bpain|\bhurts?\b|injur/i;
const ARZT = /ärzt|arzt|ärztin|physio|doctor|physician|medical/i;
const INTERNET = /internet|online|google|im netz|\bweb\b|quelle|source/i;
// ab 3.94 (Fabian, 11.12.: „Ja, mit Foto an die KI“): Nährwerte einer Mahlzeit schätzen. Keine Studien nötig.
// ab 3.282 (Fabian: „ob man das irgendwie optimieren kann“): Die KI nennt die Zutaten einzeln mit Gramm, die App rechnet die Summe.
// Was eindeutig in der Lebensmitteltabelle steht (ki/lebensmittel.mjs, Bundeslebensmittelschlüssel), wird mit deren Werten gerechnet.
// Ab der Beschreibung allein geht es auch ohne Foto. Genauigkeit gemessen mit werkzeug/essen_messen.mjs, Ergebnis in doku/essen-messung.md.
export const essenAnweisung = (en, foto) => `Du schätzt die Nährwerte einer Mahlzeit ${foto ? "auf einem Foto" : "nach einer Beschreibung"}.
Regeln:
1. Zerlege die Mahlzeit in ihre Zutaten, höchstens 8. Denk an Verstecktes wie Öl, Butter, Soße, Dressing und Käse. Was man nicht sinnvoll zerlegen kann (zum Beispiel Pizza oder Döner), ist eine Zutat.
2. Schätze je Zutat die Gramm so, wie sie gegessen wird. ${foto ? "Orientiere dich an Teller, Besteck und Verpackung. " : "Ohne Mengenangabe nimm eine übliche Portion. "}Steht eine NOTIZ dabei, hat sie Vorrang: genannte Mengen genau übernehmen, genannte Zutaten aufnehmen.
3. "name": kurzer üblicher Lebensmittelname, zum Beispiel "Reis", "Hähnchenbrust", "Karotten", "Olivenöl". Nennt die Notiz ein Trockengewicht, hänge " roh" an.
4. Je Zutat die Werte für 100 g dieses Lebensmittels: "kcal", "eiweiss", "kh" (Kohlenhydrate) und "fett" in Gramm.
5. Ist ${foto ? "auf dem Bild" : "in der Beschreibung"} kein Essen oder Getränk, setze "essen" auf false und "zutaten" auf [].
6. "sicher": "hoch", "mittel" oder "niedrig". "hinweis": höchstens ein kurzer Satz, was die Schätzung unsicher macht, sonst leer.
7. ${en ? 'Schreib alle "name" und "hinweis" auf ENGLISCH, "sicher" bleibt hoch, mittel oder niedrig.' : "Deutsch, keine Abkürzungen außer kcal und g."}
Gib NUR JSON zurück: {"essen": true, "name": "kurzer Name der Mahlzeit", "zutaten": [{"name": "Reis", "gramm": 180, "kcal": 130, "eiweiss": 2.7, "kh": 28, "fett": 0.3}], "sicher": "mittel", "hinweis": ""}`;

// Namen vergleichbar machen: Umlaute, Mehrzahl, Reihenfolge der Wörter und Wörter, die nichts am Lebensmittel ändern
const NEBENWORT = /^(frisch|klein|gross|gehackt|gewuerfelt|geschnitten|gerieben|gemischt(?:e|er|es)?|in|scheiben|stuecke?|wuerfel|streifen|halbiert|fresh|sliced|diced|chopped|grated|pieces)(e|er|es|en)?$/;
const ZUSTAND = [[/^(gekocht|gegart|geduenstet|gedaempft|pochiert|blanchiert|boiled|cooked|steamed)/, "gekocht"], [/^(gebraten|angebraten|fried|pan-?fried|sauteed)/, "gebraten"], [/^(gegrillt|grilled)/, "gegrillt"],
  [/^(gebacken|geroestet|ueberbacken|baked|roasted)/, "gebacken"], [/^(roh|raw|dry|trocken)(e|er|es|en)?$/, "roh"]];
export function suchName(name) {
  const t = String(name || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").split(/[^a-z0-9%]+/).filter(Boolean);
  const w = [];
  for (let x of t) {
    const z = ZUSTAND.find(([re]) => re.test(x));
    if (z) x = z[1];
    else if (NEBENWORT.test(x)) continue;
    else { if (x.length > 4) x = x.replace(/n$/, ""); if (x.length > 3) x = x.replace(/s$/, ""); if (x.length > 3) x = x.replace(/e$/, ""); }
    if (!w.includes(x)) w.push(x);
  }
  return w.sort().join(" ");
}
const TABELLE = new Map();
for (const [code, bezeichnung, kcal, eiweiss, kh, fett, namen] of LEBENSMITTEL) {
  const art = /\broh\b/.test(bezeichnung) ? "roh" : /\bgekocht\b/.test(bezeichnung) ? "gekocht" : /\bgebraten\b/.test(bezeichnung) ? "gebraten" : /\bgegrillt\b/.test(bezeichnung) ? "gegrillt" : "";
  const werte = { code, bezeichnung, kcal100: kcal, eiweiss100: eiweiss, kh100: kh, fett100: fett }, liste = namen.split(";");
  for (const n of liste) TABELLE.set(suchName(n), werte);
  if (art) for (const n of liste) { const k = suchName(n + " " + art); if (!TABELLE.has(k)) TABELLE.set(k, werte); }
}
export const ausTabelle = (name) => TABELLE.get(suchName(name)) || null;
// Aus der Antwort des Modells die Zutaten und die Summe. Die Tabelle gilt nur, wenn Name und Größenordnung passen
// (sagt das Modell mehr als doppelt oder weniger als halb so viele Kalorien, meint es etwas anderes, etwa das Trockengewicht).
export function ausZutaten(j, mitTabelle = true) {
  const zahl = (x, max) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; }, eine = (x) => Math.round(x * 10) / 10;
  const zutaten = [];
  for (const z of Array.isArray(j && j.zutaten) ? j.zutaten : []) {
    const name = String((z && z.name) || "").replace(/\s+/g, " ").trim().slice(0, 40), g = Math.round(zahl(z && z.gramm, 2000));
    if (!name || !g) continue;
    let w = { kcal100: eine(zahl(z.kcal, 900)), eiweiss100: eine(zahl(z.eiweiss, 100)), kh100: eine(zahl(z.kh, 100)), fett100: eine(zahl(z.fett, 100)) };
    const t = mitTabelle && ausTabelle(name);
    if (t && (!w.kcal100 || Math.abs(t.kcal100 - w.kcal100) < 30 || (w.kcal100 / t.kcal100 <= 2 && t.kcal100 / w.kcal100 <= 2))) w = { kcal100: t.kcal100, eiweiss100: t.eiweiss100, kh100: t.kh100, fett100: t.fett100, tabelle: true };
    zutaten.push({ name, g, ...w });
    if (zutaten.length >= 10) break;
  }
  if (!zutaten.length) return null;
  const summe = (k, max) => Math.min(max, Math.round(zutaten.reduce((a, z) => a + z.g * z[k] / 100, 0)));
  return { zutaten, kcal: summe("kcal100", 4000), eiweiss: summe("eiweiss100", 300), kohlenhydrate: summe("kh100", 500), fett: summe("fett100", 300) };
}
const ENGLISCH = "Antworte auf ENGLISCH (die Studien sind deutsch zusammengefasst, übersetze, was du verwendest).";
// ab 3.192: Die Fragen sind deutsch und umgangssprachlich, die Studientitel englisch. Ohne diese Wortliste fehlten zu „Kardio“ oder „Bizeps“ die passenden Arbeiten.
const THEMA_WORT = { volumen: /s[aä]tz|sets?\b|volumen|volume|wächst|wachsen|breiter|bizeps|trizeps|muskel(?:aufbau|wachstum)|hypertroph/i, frequenz: /wie oft|frequenz|split|ganzkörper|push|pull|pro woche|a week|per week/i,
  last: /wiederholung|wdh|\breps?\b|schwer|leicht|gewicht|1rm|maximalkraft|stärker|stagn|plateau/i, versagen: /versagen|nichts mehr geht|failure|\brir\b|reserve/i, pausen: /pause|\brest\b/i, bewegung: /tief|bewegungs|\brom\b|teilwiederholung|dehnung|stretch/i,
  tempo: /tempo|langsam|schnell ablassen|exzentrisch/i, uebungen: /maschine|freie gewichte|hantel|übung|exercise|machine/i, programm: /drop|supersatz|superset|deload|periodisier|plan|stagn|plateau/i, protein: /prote|eiwei|whey|shake/i,
  supplemente: /kreatin|creatin|koffein|coffein|booster|supplement|beta.?alanin|citrullin|testo|steroid/i, ernaehrung: /ernähr|essen|diät|abnehm|fasten|kohlenhydrat|carbs|kalorien/i, ausdauer: /kardio|cardio|ausdauer|laufen|joggen|radfahren/i,
  erholung: /schlaf|sleep|erholung|regener|muskelkater|erkält|krank|deload|trainingspause|eisbad/i, personen: /frau|\balt\b|älter|senior|jugend|anfänger|jahre alt|wechseljahr|menstruation|periode/i };
const FUELLWOERTER = new Set("aber auch beim bringt dann dass dein deine denn eine einem einen einer habe haben kann mach machen mehr mein meine nach oder sein sind soll sollte trainieren training über viel viele wann warum wenn werde wird what with should does have much many".split(" "));

export class Fehler extends Error { constructor(status, code, extra = {}) { super(code); this.status = status; this.code = code; Object.assign(this, extra); } }
export const MELDUNG = {
  anmeldung: "Bitte melde dich neu an (Mehr › Anmelden).", eingabe: "Die Anfrage war unvollständig.", menge: "Für heute sind genug Fragen gestellt. Morgen geht es weiter.", stunde: "Das waren viele Fragen auf einmal. In einer Stunde geht es weiter.",
  studien: "Die Studien sind gerade nicht erreichbar.", ausfall: "Gerade antwortet kein Modell. Versuch es in ein paar Minuten noch einmal.", was: "Das kann die KI des Kraftbuchs nicht.",
};
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const kuerze = (x, max) => { const t = typeof x === "string" ? x.trim() : ""; return t.length > max ? t.slice(0, max) : t; };
export const satzKurz = (x, max = 300) => { const t = String(x || "").replace(/\s+/g, " ").trim(); if (t.length <= max) return t; const s = t.slice(0, max), p = Math.max(s.lastIndexOf(". "), s.lastIndexOf("! "), s.lastIndexOf("? ")); return (p > max * 0.5 ? s.slice(0, p + 1) : s.replace(/\s+\S*$/, "") + " …"); };
export function jsonAus(text) {
  const t = String(text || ""), a = t.indexOf("{");
  for (let e = t.lastIndexOf("}"); a >= 0 && e > a; e = t.lastIndexOf("}", e - 1)) { try { return JSON.parse(t.slice(a, e + 1)); } catch (x) { /* kürzer versuchen */ } }
  return null;
}

export function erstelle({ env, fetch: holen, studienUrl, jetzt = () => Date.now(), pruefeToken: tokenTest = null }) {
  // ab 3.30 eigenes Projekt „fabians-kraftbuch“; „prufungstrainer“ bleibt nur für Geräte, die noch die alte App-Version haben (danach streichen)
  const projekte = String(env("FIREBASE_PROJEKT") || "fabians-kraftbuch,prufungstrainer").split(/[\s,;]+/).filter(Boolean);
  let jwk = { bis: 0, geholt: 0, keys: {} }, studienStand = { t: 0, liste: null }, alleHeute = { tag: "", n: 0 };
  const gezaehlt = new Map(), gemerkt = {}; // gemerkt: Modell-ID -> Name, der zuletzt antwortete

  async function googleSchluessel(neu) {
    if (!neu && jwk.bis > jetzt()) return jwk.keys;
    if (neu && jetzt() - jwk.geholt < 60000) return jwk.keys;
    const r = await holen(JWK_URL, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Fehler(503, "ausfall");
    const alter = /max-age=(\d+)/.exec(r.headers.get("cache-control") || "");
    jwk = { bis: jetzt() + Math.min(Number(alter ? alter[1] : 3600), 21600) * 1000, geholt: jetzt(), keys: Object.fromEntries(((await r.json()).keys || []).map((k) => [k.kid, k])) };
    return jwk.keys;
  }
  async function pruefeToken(token) {
    if (tokenTest) return tokenTest(token);
    const teile = String(token || "").split(".");
    let kopf, daten;
    try { kopf = JSON.parse(new TextDecoder().decode(b64u(teile[0]))); daten = JSON.parse(new TextDecoder().decode(b64u(teile[1]))); } catch (e) { throw new Fehler(401, "anmeldung"); }
    if (teile.length !== 3 || kopf.alg !== "RS256" || typeof kopf.kid !== "string") throw new Fehler(401, "anmeldung");
    let keys = await googleSchluessel(false);
    if (!keys[kopf.kid]) keys = await googleSchluessel(true);
    if (!keys[kopf.kid]) throw new Fehler(401, "anmeldung");
    let ok = false;
    try {
      const key = await crypto.subtle.importKey("jwk", { kty: keys[kopf.kid].kty, n: keys[kopf.kid].n, e: keys[kopf.kid].e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
      ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(teile[2]), new TextEncoder().encode(teile[0] + "." + teile[1]));
    } catch (e) { ok = false; }
    const t = jetzt() / 1000;
    if (!ok || !projekte.includes(daten.aud) || daten.iss !== "https://securetoken.google.com/" + daten.aud || typeof daten.sub !== "string" || !daten.sub || !(daten.exp > t) || !(daten.iat <= t + 300)) throw new Fehler(401, "anmeldung");
    return { uid: daten.sub, email: daten.email_verified === true ? String(daten.email || "").toLowerCase() : "" };
  }
  const berlinTag = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date(jetzt()));
  function zaehle(nutzer) { // wer in KI_NUTZER steht (E-Mail oder Nutzernummer), hat keine Grenze
    const frei = String(env("KI_NUTZER") || "").split(/[\s,;]+/).filter(Boolean).some((x) => x === nutzer.uid || (nutzer.email && x.toLowerCase() === nutzer.email));
    if (frei) return null;
    const t = jetzt(), liste = (gezaehlt.get(nutzer.uid) || []).filter((x) => t - x < 864e5), stunde = liste.filter((x) => t - x < 36e5).length, tag = berlinTag();
    if (alleHeute.tag !== tag) alleHeute = { tag, n: 0 };
    if (liste.length >= GRENZE.proTag || alleHeute.n >= GRENZE.alleTag) throw new Fehler(429, "menge");
    if (stunde >= GRENZE.proStunde) throw new Fehler(429, "menge", { stunde: true });
    liste.push(t); gezaehlt.set(nutzer.uid, liste); alleHeute.n++;
    if (gezaehlt.size > 5000) gezaehlt.delete(gezaehlt.keys().next().value);
    return Math.max(0, Math.min(GRENZE.proStunde - stunde - 1, GRENZE.proTag - liste.length));
  }
  async function studienLaden() {
    if (studienStand.liste && jetzt() - studienStand.t < 36e5) return studienStand.liste;
    let j = null;
    try { const r = await holen(studienUrl, { signal: AbortSignal.timeout(4000) }); if (r.ok) j = await r.json(); } catch (e) { /* unten */ }
    const liste = j && Array.isArray(j.eintraege) ? j.eintraege.filter((e) => e && typeof e.titel === "string" && typeof e.kurz === "string").slice(0, 400) : [];
    if (!liste.length) { if (studienStand.liste) return studienStand.liste; throw new Fehler(503, "studien"); }
    studienStand = { t: jetzt(), liste };
    return liste;
  }
  const studieText = (e, voll, mitPraxis) => e.titel + " (" + [e.autoren, e.jahr, e.art].filter(Boolean).join(", ") + "). Kurz: " + e.kurz
    + (voll && typeof e.ergebnis === "string" ? " Ergebnis: " + e.ergebnis.slice(0, 450) : "") + (voll && mitPraxis && typeof e.praxis === "string" ? " Praxis: " + e.praxis.slice(0, 250) : "");
  const studienBlock = (auswahl) => auswahl.texte.map((t, i) => "[S" + (i + 1) + "] " + t).join("\n");
  const belegeVon = (texte, j, liste) => {
    const nrn = new Set([...texte.join(" ").matchAll(/\bS(\d{1,2})\b/g)].map((m) => +m[1]).concat((j && Array.isArray(j.studien) ? j.studien : []).map((x) => +String(x).replace(/\D/g, ""))));
    return [...nrn].filter((n) => n >= 1 && n <= liste.length).sort((a, b) => a - b).map((n) => { const e = liste[n - 1];
      return { nr: n, titel: e.titel, autoren: e.autoren || "", jahr: e.jahr || "", art: e.art || "", thema: e.thema || "", ...(e.doi ? { doi: String(e.doi) } : {}), ...(e.pmid ? { pmid: String(e.pmid) } : {}), ...(e.web ? { web: true } : {}) }; });
  };

  // Ab 3.19 (Fabian: „Ich mag es nicht, dass die Studien so nummeriert sind. Entweder gar nicht nennen oder beim Namen“):
  // Das Modell arbeitet weiter mit [S1], [S2], die Antwort nennt die Studie aber beim Namen, zum Beispiel „(Schoenfeld u. a. 2019)“.
  const kurzName = (e, en) => { const a = String(e.autoren || "").split(",").map((x) => x.trim()).filter(Boolean);
    const erster = a.length ? a[0].replace(/\s+(u\. a\.|et al\.?)$/, "").replace(/\s+[A-Z]{1,3}$/, "") : String(e.titel || "Studie").split(/\s+/).slice(0, 3).join(" ");
    return erster + (a.length > 1 || /u\. a\.|et al/.test(e.autoren || "") ? (en ? " et al." : " u. a.") : "") + (e.jahr ? " " + e.jahr : ""); };
  const mitNamen = (text, liste, en) => String(text)
    .replace(/[\[(]\s*S\d{1,2}(?:\s*(?:[,;]|und|and|&)\s*S?\d{1,2})*\s*[\])]/g, (m) => { const nrn = [...new Set([...m.matchAll(/\d{1,2}/g)].map((x) => +x[0]))].filter((nr) => nr >= 1 && nr <= liste.length);
      return nrn.length ? "(" + nrn.map((nr) => kurzName(liste[nr - 1], en)).join("; ") + ")" : ""; })
    .replace(/\bS(\d{1,2})\b/g, (m, nr) => (+nr >= 1 && +nr <= liste.length ? kurzName(liste[+nr - 1], en) : m))
    .replace(/\s+([.,;:!?])/g, "$1").replace(/ {2,}/g, " ").trim();

  // Ab 3.20 (Fabian: „mehr Studien, und die KI soll ins Internet schauen, falls es zu der Frage keine Studie in der App gibt“):
  // passende Studien nach Stichworten statt der ersten 60, und PubMed (Metaanalysen, Übersichtsarbeiten, randomisierte Studien) als Ergänzung.
  // Nach Stichworten die passendsten zuerst: die ersten „voll“ mit Ergebnis (und Praxis), danach nur die Kurzfassung, bis „zeichen“ erreicht ist.
  function passende(liste, text, { voll, zeichen, mitPraxis }) {
    const woerter = [...new Set(String(text).toLowerCase().normalize("NFC").split(/[^a-zäöüß0-9]+/).filter((w) => w.length >= 4 && !FUELLWOERTER.has(w)))];
    const themen = new Set(Object.keys(THEMA_WORT).filter((k) => THEMA_WORT[k].test(text)));
    const punkte = liste.map((e, i) => { const t = [e.titel, e.kurz, e.ergebnis, e.praxis, e.thema].filter((x) => typeof x === "string").join(" ").toLowerCase();
      return { e, i, p: woerter.reduce((a, w) => a + (t.includes(w) ? 1 : t.includes(w.slice(0, 5)) ? 0.5 : 0), 0) + (e.kern ? 0.2 : 0) + (themen.has(e.thema) ? (e.kern ? 8 : 6) : 0) }; });
    const gewaehlt = []; let laenge = 0;
    for (const x of punkte.sort((a, b) => b.p - a.p || a.i - b.i).slice(0, 40)) {
      const t = studieText(x.e, gewaehlt.length < voll, mitPraxis); if (gewaehlt.length && laenge + t.length + 8 > zeichen) break;
      laenge += t.length + 8; gewaehlt.push({ ...x, t });
    }
    gewaehlt.sort((a, b) => a.i - b.i);
    return { liste: gewaehlt.map((x) => x.e), texte: gewaehlt.map((x) => x.t) };
  }
  const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
  const xmlText = (x) => String(x || "").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  async function pubmed(suche, n, ende) {
    const q = String(suche).replace(/[^A-Za-z0-9 \-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120); if (q.length < 3) return [];
    const zeit = () => AbortSignal.timeout(Math.max(1000, Math.min(4000, ende - jetzt() - 9000)));
    const term = "(" + q + ") AND (meta-analysis[pt] OR systematic review[pt] OR randomized controlled trial[pt]) AND humans[mh] AND hasabstract";
    const r = await holen(EUTILS + "esearch.fcgi?db=pubmed&retmode=json&sort=relevance&retmax=" + n + "&term=" + encodeURIComponent(term), { signal: zeit() });
    const ids = r.ok ? (((await r.json()).esearchresult || {}).idlist || []).filter((x) => /^\d+$/.test(x)) : [];
    if (!ids.length) return [];
    const x = await holen(EUTILS + "efetch.fcgi?db=pubmed&retmode=xml&id=" + ids.join(","), { signal: zeit() });
    if (!x.ok) return [];
    return (await x.text()).split("<PubmedArticle>").slice(1).map((a) => {
      const pmid = (/<PMID[^>]*>(\d+)<\/PMID>/.exec(a) || [])[1], titel = xmlText((/<ArticleTitle>([\s\S]*?)<\/ArticleTitle>/.exec(a) || [])[1]);
      const abstract = xmlText([...a.matchAll(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g)].map((m) => m[1]).join(" "));
      const namen = [...a.matchAll(/<LastName>([\s\S]*?)<\/LastName>/g)].map((m) => xmlText(m[1])), jahr = (/<PubDate>[\s\S]*?<Year>(\d{4})<\/Year>/.exec(a) || [])[1] || "";
      return pmid && titel && abstract.length > 200 ? { pmid, titel, jahr, autoren: namen.length ? namen[0] + (namen.length > 1 ? " u. a." : "") : "", art: "PubMed-Suche", kurz: abstract.slice(0, 900), web: true } : null;
    }).filter(Boolean).slice(0, n);
  }

  async function sende(m, name, anfrage, ms) {
    const key = env(m.schluessel), max = anfrage.max + (m.denkt || 0);
    let url, kopf = { "content-type": "application/json" }, body;
    if (m.art === "gemini") {
      url = m.basis + "/models/" + encodeURIComponent(name) + ":generateContent"; kopf["x-goog-api-key"] = key;
      const teile = [{ text: anfrage.text }]; if (anfrage.bild) teile.unshift({ inlineData: { mimeType: anfrage.bild.typ, data: anfrage.bild.daten } }); // ab 3.94 Foto
      body = { systemInstruction: { parts: [{ text: anfrage.system }] }, contents: [{ role: "user", parts: teile }], generationConfig: { temperature: 0.2, maxOutputTokens: max } };
    } else {
      url = m.basis.replace(/\{(\w+)\}/g, (_, k) => env(k) || "") + "/chat/completions"; kopf.authorization = "Bearer " + key;
      const inhalt = anfrage.bild ? [{ type: "text", text: anfrage.text }, { type: "image_url", image_url: { url: "data:" + anfrage.bild.typ + ";base64," + anfrage.bild.daten } }] : anfrage.text;
      body = { model: name, messages: [{ role: "system", content: anfrage.system }, { role: "user", content: inhalt }], [m.maxFeld || "max_tokens"]: max, temperature: 0.3, ...(m.extra || {}) };
    }
    let r;
    try { r = await holen(url, { method: "POST", headers: kopf, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) }); } catch (e) { throw new Fehler(504, "ausfall"); }
    if (!r.ok) { const text = (await r.text().catch(() => "")).slice(0, 400); throw new Fehler(502, r.status === 404 || /model|not found|does not exist|decommission/i.test(text) ? "modell" : "ausfall", { http: r.status }); }
    const j = await r.json().catch(() => null);
    let text = "";
    if (m.art === "gemini") { const k = j && j.candidates && j.candidates[0]; text = ((k && k.content && k.content.parts) || []).filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join(""); }
    else { const k = j && j.choices && j.choices[0]; text = k && k.message && typeof k.message.content === "string" ? k.message.content : ""; }
    text = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    if (!text) throw new Fehler(502, "ausfall");
    return text;
  }
  // Welche Modelle mit den vorhandenen Schlüsseln laufen dürfen
  const bereit = (m) => !!env(m.schluessel) && (!m.basis.includes("{CLOUDFLARE_ACCOUNT_ID}") || !!env("CLOUDFLARE_ACCOUNT_ID")) && (!m.gemini || env("KI_GEMINI") === "an");
  async function frage(anfrage, ende) { // der Reihe nach, bis ein Modell antwortet; höchstens bis „ende“
    const versucht = [];
    for (const m of MODELLE) {
      if (!bereit(m) || (anfrage.bild ? !m.foto : m.nurFoto)) continue;
      for (const name of gemerkt[m.id] ? [gemerkt[m.id]] : m.namen) {
        const rest = ende - jetzt(); if (rest < 3000) break;
        const start = jetzt();
        try { const text = await sende(m, name, anfrage, Math.min(rest, anfrage.bild ? 11000 : 22000)); // Foto: Zeit für den Ersatz lassen
          if ((anfrage.bild || anfrage.json) && !jsonAus(text)) throw new Fehler(502, "ausfall"); // ab 3.255: unbrauchbare Antwort, nächstes Modell
          gemerkt[m.id] = name; return { text, von: m.id, ms: jetzt() - start, versucht }; }
        catch (e) { versucht.push(m.id + ":" + (e.code || "fehler")); if (e.code !== "modell") break; }
      }
    }
    throw new Fehler(503, "ausfall", { versucht });
  }

  function planText(d) {
    const p = d.plan, o = d.optionen && typeof d.optionen === "object" ? d.optionen : {};
    const zahl = (x, a, b) => { const n = Math.round(Number(x)); return Number.isFinite(n) && n >= a && n <= b ? n : null; };
    const z = ["Plan „" + (kuerze(p.name, 80) || "ohne Namen") + "“" + (zahl(o.tage, 1, 7) ? ", " + zahl(o.tage, 1, 7) + " Tage pro Woche" : "") + (zahl(o.dauer, 15, 240) ? ", etwa " + zahl(o.dauer, 15, 240) + " Minuten je Training" : "") + "."];
    p.tage.slice(0, 7).forEach((t, i) => {
      z.push("", "Tag " + (i + 1) + ": " + (kuerze(t && t.name, 60) || "ohne Namen"));
      for (const x of (t && Array.isArray(t.uebungen) ? t.uebungen : []).slice(0, 15)) {
        if (!x || !kuerze(x.name, 80)) continue;
        const s = zahl(x.saetze, 1, 12) || 3, a = zahl(x.ziel, 1, 100), b = zahl(x.bis, 1, 100), pause = zahl(x.pause, 10, 600);
        z.push("- " + kuerze(x.name, 80) + (kuerze(x.gruppe, 30) ? " (" + kuerze(x.gruppe, 30) + ")" : "") + ": " + s + " Sätze" + (a ? ", " + a + (b && b > a ? " bis " + b : "") + " Wiederholungen" : "")
          + (pause ? ", Pause " + pause + " Sekunden" : "") + (x.ss === true ? ", Supersatz mit der nächsten Übung" : ""));
      }
    });
    const w = d.wochensaetze && typeof d.wochensaetze === "object" ? Object.entries(d.wochensaetze).slice(0, 25).filter(([k, v]) => kuerze(k, 30) && zahl(v, 0, 200) != null) : [];
    if (w.length) z.push("", "Sätze pro Muskel und Woche (Hilfsmuskeln halb gezählt): " + w.map(([k, v]) => kuerze(k, 30) + " " + zahl(v, 0, 200)).join(", "));
    return z.join("\n");
  }

  const SCHRITTE = {
    async trainingsplan(d, nutzer, ende) {
      if (!d.plan || typeof d.plan !== "object" || !Array.isArray(d.plan.tage) || !d.plan.tage.length) throw new Fehler(400, "eingabe");
      const alle = await studienLaden(), rest = zaehle(nutzer);
      const system = d.sprache === "en" ? TRAININGSPLAN.replace("5. Deutsch, kurz, freundlich, du-Form, keine Abkürzungen außer kg.", "5. " + ENGLISCH + " Kurz, freundlich, keine Abkürzungen außer kg.") : TRAININGSPLAN;
      // ab 3.20 mehr Studien: zum Plan die Kernarbeiten und passende Themen, höchstens 40. Bewusst nicht gekürzt (3.222 verglichen:
      // mit weniger Ergebnissen wurde die Rückmeldung blasser), darum passt der Plan nicht in Groqs Grenze und läuft über das nächste Modell.
      const auswahl = passende(alle, "volumen sätze frequenz häufigkeit wiederholungen pausen versagen übungen programm muskel " + planText(d), { voll: 40, zeichen: Infinity }), studien = auswahl.liste;
      const r = await frage({ system, max: 1200, text: "STUDIEN:\n" + studienBlock(auswahl) + "\n\nPLAN:\n" + planText(d) }, ende);
      const j = jsonAus(r.text), liste = (x, n) => (Array.isArray(x) ? x : []).filter((y) => typeof y === "string" && y.trim()).slice(0, n).map((y) => satzKurz(y, 400));
      const urteil = j && typeof j.urteil === "string" ? satzKurz(j.urteil, 700) : satzKurz(feldAus(r.text, "urteil"), 900);
      const gut = j ? liste(j.gut, 3) : [], aendern = j ? liste(j.aendern, 4) : [];
      const belege = belegeVon([urteil, ...gut, ...aendern], j, studien), en = d.sprache === "en", nm = (t) => mitNamen(t, studien, en);
      return { urteil: nm(urteil), gut: gut.map(nm), aendern: aendern.map(nm), studien: belege.map((b) => ({ ...b, name: kurzName(studien[b.nr - 1], en) })), von: r.von, ms: r.ms, ...(rest != null ? { rest } : {}) };
    },
    async essen(d, nutzer, ende) { // ab 3.94, ab 3.282 mit Zutaten und auch ohne Foto
      const bild = typeof d.bild === "string" && d.bild ? d.bild : "", notiz = kuerze(d.notiz, 300);
      const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(bild);
      if (bild ? !m || m[2].length > 300000 : notiz.length < 3) throw new Fehler(400, "eingabe");
      const rest = zaehle(nutzer);
      const r = await frage({ system: essenAnweisung(d.sprache === "en", !!m), max: 900, json: true, ...(m ? { bild: { typ: m[1], daten: m[2] } } : {}), text: notiz ? "NOTIZ: " + notiz : "Schätze die Nährwerte dieser Mahlzeit." }, ende);
      const j = jsonAus(r.text); if (!j) throw new Fehler(502, "ausfall");
      const ganz = (x, max) => { const n = Math.round(Number(x)); return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0; };
      if (j.essen === false) return { essen: false, von: r.von, ms: r.ms, ...(rest != null ? { rest } : {}) };
      const z = ausZutaten(j);
      // ohne brauchbare Zutatenliste gelten die Gesamtzahlen, falls das Modell welche nennt
      const werte = z || { kcal: ganz(j.kcal, 4000), eiweiss: ganz(j.eiweiss, 300), kohlenhydrate: ganz(j.kohlenhydrate, 500), fett: ganz(j.fett, 300) };
      if (!z && !werte.kcal) throw new Fehler(502, "ausfall");
      return { essen: true, name: satzKurz(j.name, 80), ...werte,
        sicher: ["hoch", "mittel", "niedrig"].includes(j.sicher) ? j.sicher : "mittel", hinweis: satzKurz(j.hinweis, 160), von: r.von, ms: r.ms, ...(rest != null ? { rest } : {}) };
    },
    async studienfrage(d, nutzer, ende) {
      const f = typeof d.frage === "string" ? d.frage.replace(/\s+/g, " ").trim().slice(0, 600) : "";
      if (f.length < 3) throw new Fehler(400, "eingabe");
      const studien = await studienLaden(), rest = zaehle(nutzer);
      const vorher = (Array.isArray(d.verlauf) ? d.verlauf : []).filter((x) => x && typeof x.frage === "string" && typeof x.antwort === "string").slice(-3)
        .map((x) => "Frühere Frage: " + x.frage.slice(0, 300) + "\nFrühere Antwort: " + x.antwort.slice(0, 600)).join("\n");
      const system = d.sprache === "en" ? STUDIENFRAGE.replace("6. Deutsch, du-Form,", "6. " + ENGLISCH + " Du-Form,").replace("„Fortschritt“, Reiter „Muskeln“", "Progress, Muscles").replace("unter „Zuletzt“", "under Last") : STUDIENFRAGE;
      const platz = Math.max(8000, ZEICHEN - system.length - vorher.length - f.length), wahl = passende(studien, f + " " + vorher, { voll: 12, zeichen: platz, mitPraxis: true });
      let auswahl = wahl.liste, netz = false;
      let r = await frage({ system, max: 900, text: "STUDIEN:\n" + studienBlock(wahl) + (vorher ? "\n\nGESPRÄCH BISHER:\n" + vorher : "") + "\n\nFRAGE:\n" + f }, ende);
      let j = jsonAus(r.text);
      if (j && j.abgedeckt === false && typeof j.suche === "string" && j.suche.trim() && ende - jetzt() > 12000) {
        const extra = await pubmed(j.suche, 4, ende).catch(() => []);
        if (extra.length) {
          // ab 3.222: für die zweite Runde weniger eigene Studien, die neuen brauchen den Platz
          const wahl2 = passende(studien, f + " " + vorher, { voll: 8, zeichen: platz - 6000, mitPraxis: true }), liste2 = wahl2.liste.concat(extra);
          try {
            const r2 = await frage({ system: system.replace("\nGib NUR JSON zurück", STUDIENFRAGE_NETZ.replace("{AB}", wahl2.liste.length + 1) + "\nGib NUR JSON zurück"), max: 900,
              text: "STUDIEN:\n" + studienBlock({ texte: wahl2.texte.concat(extra.map((e) => studieText(e, true, true))) }) + (vorher ? "\n\nGESPRÄCH BISHER:\n" + vorher : "") + "\n\nFRAGE:\n" + f }, ende);
            const j2 = jsonAus(r2.text); if (j2 && typeof j2.antwort === "string" && j2.antwort.trim()) { r = r2; j = j2; auswahl = liste2; netz = true; }
          } catch (e) { /* bei Ausfall bleibt die erste Antwort */ }
        }
      }
      const en = d.sprache === "en";
      let antwort = absatzKurz(j && typeof j.antwort === "string" ? j.antwort : feldAus(r.text, "antwort"), 1500);
      if (!antwort) throw new Fehler(502, "ausfall");
      const belege = belegeVon([antwort], j, auswahl);
      antwort = mitNamen(ohneErfundenes(antwort), auswahl, en); // erst säubern, dann die echten Namen einsetzen
      if (BESCHWERDEN.test(f) && !ARZT.test(antwort)) antwort += en ? " If it hurts, get it checked by a doctor." : " Bei Schmerzen lass das bitte ärztlich abklären.";
      // „wissen“: Antwort (auch) aus allgemeinem Trainingswissen, die App schreibt das darunter. Ohne Beleg ist es das immer.
      const wissen = !(j && j.thema === false) && (!belege.length || !!(j && j.wissen === true));
      const nichts = INTERNET.test(f) && !belege.some((b) => b.web);
      return { antwort, studien: belege.map((b) => ({ ...b, name: kurzName(auswahl[b.nr - 1], en) })), wissen, nichts, netz, von: r.von, ms: r.ms, ...(rest != null ? { rest } : {}) };
    },
  };

  async function bearbeite({ token, daten }) {
    const start = jetzt(), ende = start + 25000;
    try {
      if (!daten || typeof daten !== "object" || typeof daten.was !== "string") throw new Fehler(400, "eingabe");
      if (daten.was === "status") return { status: 200, body: { ok: true, version: VERSION, schritte: Object.keys(SCHRITTE), modelle: MODELLE.filter(bereit).map((m) => m.id) } };
      if (!Object.prototype.hasOwnProperty.call(SCHRITTE, daten.was)) throw new Fehler(400, "was");
      const nutzer = await pruefeToken(token);
      const body = await SCHRITTE[daten.was](daten, nutzer, ende);
      return { status: 200, body: { ok: true, ...body }, log: { was: daten.was, ms: jetzt() - start, von: body.von } };
    } catch (e) {
      const code = e instanceof Fehler ? e.code : "ausfall";
      return { status: e instanceof Fehler ? e.status : 500, body: { ok: false, fehler: code, meldung: MELDUNG[e.stunde ? "stunde" : code] || MELDUNG.ausfall }, log: { was: daten && daten.was, fehler: code, versucht: e.versucht } };
    }
  }
  return { bearbeite };
}
