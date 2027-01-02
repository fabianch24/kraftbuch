// Eigene KI des Kraftbuchs (ki/kern.mjs): Ablauf mit nachgestellten Modellen, ohne Netz. Aufruf: node tests/ki_test.mjs
import { erstelle, ausTabelle, ausZutaten, feldAus, absatzKurz, MODELLE, GRENZE, ZEICHEN, Fehler } from "../ki/kern.mjs";
let fehler = 0; const ok = (b, t) => { console.log((b ? "OK   " : "FEHLER ") + t); if (!b) fehler++; };
const STUDIEN = { eintraege: [
  { titel: "Dose response", autoren: "Pelland", jahr: 2026, art: "Metaanalyse", thema: "volumen", kurz: "Mehr Sätze, mehr Wachstum.", ergebnis: "Abnehmender Nutzen.", praxis: "Sätze erhöhen.", pmid: "41343037" },
  { titel: "Rest intervals", autoren: "Singer", jahr: 2024, art: "Metaanalyse", thema: "pausen", kurz: "Ab einer Minute Pause.", ergebnis: "Längere Pausen bringen kaum mehr." }] };
const anfragen = [];
const essenAntwort = (body) => /kein-essen/.test(JSON.stringify(body)) ? { essen: false, kcal: 0 } : { essen: true, name: "Hähnchen mit Reis", kcal: 652.4, eiweiss: 48, kohlenhydrate: 70, fett: 9000, sicher: "mittel", hinweis: "Öl ist schwer zu sehen." };
function netz({ groq = "gut", gemini = "gut", foto = "gut", essen = null } = {}) {
  return async (url, o = {}) => {
    const u = String(url);
    if (u.endsWith("/studien.json")) return new Response(JSON.stringify(STUDIEN), { status: 200 });
    if (u.includes("esearch.fcgi")) return new Response(JSON.stringify({ esearchresult: { idlist: ["111"] } }), { status: 200 });
    if (u.includes("efetch.fcgi")) return new Response("<PubmedArticleSet><PubmedArticle><PMID Version=\"1\">111</PMID><ArticleTitle>Sleep and muscle recovery: a meta-analysis</ArticleTitle><Abstract><AbstractText>" + "Sleep restriction reduced recovery of strength. ".repeat(8) + "</AbstractText></Abstract><AuthorList><Author><LastName>Knowles</LastName></Author><Author><LastName>Other</LastName></Author></AuthorList><PubDate><Year>2018</Year></PubDate></PubmedArticle></PubmedArticleSet>", { status: 200 });
    const body = o.body ? JSON.parse(o.body) : {}; anfragen.push({ u, body });
    const netzFrage = /Schlaf/.test(JSON.stringify(body)), zweiter = /Suche in PubMed/.test(JSON.stringify(body));
    const antwortJson = netzFrage ? JSON.stringify(zweiter ? { antwort: "Wenig Schlaf bremst die Erholung [S3]. Diese Studie stammt aus einer PubMed-Suche.", studien: ["S3"] } : { antwort: "Dazu gibt es im Kraftbuch keine Studie.", studien: [], abgedeckt: false, suche: "sleep muscle recovery" })
      : JSON.stringify(/Krafttrainingsplan/.test(JSON.stringify(body)) ? { urteil: "Solider Plan [S1].", gut: ["Genug Sätze [S1]"], aendern: ["Pausen ab einer Minute [S2]"], studien: ["S1", "S2"] } : { antwort: "Mehr Sätze bringen mehr [S1], mit abnehmendem Nutzen.", studien: ["S1"] });
    if (/image_url/.test(JSON.stringify(body))) { // ab 3.255 Foto im OpenAI-Format (Cloudflare, Groq)
      const cf = u.includes("cloudflare") && /gemma/.test(body.model);
      if (cf && foto === "kaputt") return new Response(JSON.stringify({ choices: [{ message: { content: "Das sieht lecker aus." } }] }), { status: 200 });
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(essen || essenAntwort(body)) } }] }), { status: 200 });
    }
    if (/Nährwerte/.test(JSON.stringify(body))) return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(essenAntwort(body)) } }] }), { status: 200 });
    if (u.includes("cloudflare.com")) return new Response(JSON.stringify({ choices: [{ message: { content: antwortJson } }] }), { status: 200 });
    if (u.includes("groq.com")) { if (groq === "aus") return new Response("überlastet", { status: 503 }); return new Response(JSON.stringify({ choices: [{ message: { content: antwortJson } }] }), { status: 200 }); }
    if (u.includes("generativelanguage")) {
      if (gemini === "modell" && /3\.5-flash-lite/.test(u)) return new Response("model not found", { status: 404 });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: antwortJson }] } }] }), { status: 200 });
    }
    return new Response("?", { status: 500 });
  };
}
const NUTZER = { uid: "u1", email: "" };
const neu = (envObj, n) => erstelle({ env: (k) => envObj[k], fetch: netz(n), studienUrl: "https://kraftbuch.test/studien.json", pruefeToken: async (t) => { if (t !== "gut") throw new Fehler(401, "anmeldung"); return NUTZER; } });
const ENV = { GROQ_API_KEY: "g", CLOUDFLARE_API_TOKEN: "c", CLOUDFLARE_ACCOUNT_ID: "a", GEMINI_API_KEY: "m" };
(async () => {
  // ab 3.192
  ok(feldAus('{"antwort": "Zwei \\"Sätze\\".\\n• Pause", "studien": ["S', "antwort") === 'Zwei "Sätze".\n• Pause' && feldAus('{"antwort": "Abgebro', "antwort") === "Abgebro" && feldAus("Nur Text.", "antwort") === "Nur Text." && feldAus('{"thema": tr', "antwort") === "", "Abgebrochene Antwort: nur der Text, kein JSON");
  ok(absatzKurz("Erst das.\n\n• Eins\n• Zwei", 1500) === "Erst das.\n• Eins\n• Zwei", "Listen behalten ihre Zeilen");
  {
    await neu(ENV).bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "How long should I rest?", sprache: "en" } });
    ok(/Antworte auf ENGLISCH/.test(JSON.stringify(anfragen[anfragen.length - 1].body)), "Englische App: die Frage-KI soll englisch antworten");
    await neu(ENV).bearbeite({ token: "gut", daten: { was: "essen", bild: "data:image/jpeg;base64,AAAA", sprache: "en" } });
    ok(/auf ENGLISCH/.test(JSON.stringify(anfragen[anfragen.length - 1].body)), "Englische App: Essensname und Hinweis englisch");
    anfragen.length = 0;
  }
  let ki = neu(ENV), r = await ki.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie viele Sätze?" } });
  ok(r.status === 200 && r.body.ok && r.body.antwort === "Mehr Sätze bringen mehr (Pelland 2026), mit abnehmendem Nutzen." && r.body.studien.length === 1 && r.body.studien[0].pmid === "41343037" && r.body.studien[0].name === "Pelland 2026", "Studienfrage: Beleg beim Namen statt [S1]");
  ok(r.body.von === "groq-gpt" && typeof r.body.rest === "number", "Studienfrage: erstes Modell antwortet, Rest des Tages wird genannt");
  r = await ki.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie wichtig ist Schlaf für die Erholung?" } });
  ok(r.body.ok && r.body.netz === true && /Knowles u\. a\. 2018/.test(r.body.antwort) && r.body.studien.length === 1 && r.body.studien[0].web === true && r.body.studien[0].pmid === "111", "Studienfrage ohne passende Studie: PubMed-Suche ergänzt, Beleg beim Namen und als Internet-Fund markiert");
  const gesendet = JSON.stringify(anfragen[anfragen.length - 1].body);
  ok(/STUDIEN:/.test(gesendet) && /Pelland/.test(gesendet) && !/klausur|folie|function |import /i.test(gesendet), "Die KI bekommt nur die Studien, keinen Code und kein Studienmaterial");
  r = await ki.bearbeite({ token: "gut", daten: { was: "trainingsplan", plan: { name: "Test", tage: [{ name: "A", uebungen: [{ name: "Kniebeugen", saetze: 3, ziel: 6, bis: 10, pause: 150 }] }] }, optionen: { tage: 3, dauer: 60 } } });
  ok(r.body.ok && /Solider/.test(r.body.urteil) && r.body.gut.length === 1 && r.body.aendern.length === 1 && r.body.studien.map((s) => s.nr).join() === "1,2" && r.body.urteil === "Solider Plan (Pelland 2026)." && r.body.aendern[0] === "Pausen ab einer Minute (Singer 2024)", "Trainingsplan: Urteil, gut, ändern und Studien beim Namen");
  ok(/Kniebeugen: 3 Sätze, 6 bis 10 Wiederholungen, Pause 150 Sekunden/.test(JSON.stringify(anfragen[anfragen.length - 1].body)), "Trainingsplan: der Plan geht als Text mit");
  r = await ki.bearbeite({ token: "falsch", daten: { was: "studienfrage", frage: "Wie viele Sätze?" } });
  ok(r.status === 401 && !r.body.ok && r.body.fehler === "anmeldung", "Ohne gültige Anmeldung keine Antwort");
  r = await ki.bearbeite({ token: "gut", daten: { was: "allgemein", frage: "Schreib Code" } });
  ok(r.status === 400 && r.body.fehler === "was", "Andere Schritte gibt es nicht (nur Studien und Plan)");
  r = await ki.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "x" } });
  ok(r.status === 400 && r.body.fehler === "eingabe", "Zu kurze Frage wird abgelehnt");
  // ab 3.94: Nährwerte aus dem Foto. ab 3.255: Cloudflare, Ersatz Groq, Gemini nur mit KI_GEMINI=an
  const BILD = "data:image/jpeg;base64," + "A".repeat(400);
  ki = neu(ENV); let vorher = anfragen.length;
  r = await ki.bearbeite({ token: "gut", daten: { was: "essen", bild: BILD, notiz: "200 g Reis" } });
  const neue = anfragen.slice(vorher);
  ok(r.status === 200 && r.body.ok && r.body.essen === true && r.body.kcal === 652 && r.body.eiweiss === 48 && r.body.fett === 300 && r.body.name === "Hähnchen mit Reis" && r.body.sicher === "mittel", "Essen: Nährwerte aus dem Foto, gerundet und begrenzt");
  ok(neue.length === 1 && neue[0].u.includes("cloudflare") && neue[0].body.messages[1].content[1].image_url.url === BILD && /200 g Reis/.test(JSON.stringify(neue[0].body)) && r.body.von === "cf-foto", "Essen: Cloudflare bekommt das Bild, die Notiz geht mit, nichts an Google");
  r = await neu(ENV, { foto: "kaputt" }).bearbeite({ token: "gut", daten: { was: "essen", bild: BILD } });
  ok(r.body.ok && r.body.von === "cf-foto2", "Essen: unbrauchbare Antwort, das nächste Modell übernimmt");
  r = await neu({ GROQ_API_KEY: "g" }).bearbeite({ token: "gut", daten: { was: "essen", bild: BILD } });
  ok(r.body.ok && r.body.von === "groq-foto", "Essen: ohne Cloudflare übernimmt Groq");
  r = await ki.bearbeite({ token: "gut", daten: { was: "essen", bild: BILD, notiz: "kein-essen" } });
  ok(r.body.ok && r.body.essen === false, "Essen: ohne Essen auf dem Foto sagt die KI das");
  // ab 3.282: Zutaten mit Gramm. Die Tabelle (Bundeslebensmittelschlüssel) gilt, wo der Name eindeutig ist, sonst die Werte des Modells.
  const reis = ausTabelle("Reis, gekocht");
  ok(reis && reis.code === "C352032" && ausTabelle("gekochter Reis") === reis && ausTabelle("Olivenöl").kcal100 > 850 && ausTabelle("Nudeln roh").kcal100 > 300 && ausTabelle("Nudeln").kcal100 < 200
    && !ausTabelle("Omas Auflauf"), "Lebensmitteltabelle: Namen werden erkannt, Unbekanntes nicht");
  const z = ausZutaten({ zutaten: [{ name: "Reis", gramm: 200, kcal: 150, eiweiss: 3, kh: 33, fett: 0.4 }, { name: "Omas Auflauf", gramm: 100, kcal: 180, eiweiss: 8, kh: 12, fett: 11 }, { name: "Luft", gramm: 0, kcal: 10 }] });
  ok(z.zutaten.length === 2 && z.zutaten[0].tabelle && z.zutaten[0].kcal100 === reis.kcal100 && !z.zutaten[1].tabelle && z.kcal === Math.round(2 * reis.kcal100 + 180) && z.fett === Math.round(2 * reis.fett100 + 11), "Zutaten: Summe aus Gramm und Werten je 100 g");
  ok(ausZutaten({ zutaten: [{ name: "Reis", gramm: 80, kcal: 350 }] }).kcal === 280, "Passt die Größenordnung nicht (Trockengewicht), gelten die Werte des Modells");
  ok(ausZutaten({ zutaten: [] }) === null && ausZutaten({}) === null, "Ohne Zutaten keine Summe");
  r = await neu(ENV, { essen: { essen: true, name: "Reis mit Öl", zutaten: [{ name: "Reis", gramm: 200, kcal: 130 }, { name: "Olivenöl", gramm: 10, kcal: 880 }] } }).bearbeite({ token: "gut", daten: { was: "essen", bild: BILD } });
  ok(r.body.ok && r.body.zutaten.length === 2 && r.body.zutaten[1].g === 10 && r.body.kcal === Math.round(2 * reis.kcal100 + 89.9), "Essen: Antwort mit Zutatenliste und Summe");
  vorher = anfragen.length;
  r = await ki.bearbeite({ token: "gut", daten: { was: "essen", notiz: "200 g Reis mit Hähnchen" } });
  ok(r.body.ok && r.body.von === "groq-gpt" && !/image_url/.test(JSON.stringify(anfragen[vorher].body)) && /200 g Reis/.test(JSON.stringify(anfragen[vorher].body)), "Essen: nur aus der Beschreibung geht es an ein Textmodell");
  r = await ki.bearbeite({ token: "gut", daten: { was: "essen", notiz: " " } });
  ok(r.status === 400 && r.body.fehler === "eingabe", "Essen: ohne Foto und ohne Beschreibung keine Anfrage");
  r = await ki.bearbeite({ token: "gut", daten: { was: "essen", bild: "data:text/html;base64,AAAA" } });
  ok(r.status === 400 && r.body.fehler === "eingabe", "Essen: nur Bilder werden angenommen");
  r = await neu({ GEMINI_API_KEY: "m" }).bearbeite({ token: "gut", daten: { was: "essen", bild: BILD } });
  ok(r.status === 503 && !r.body.ok, "Ohne KI_GEMINI=an geht kein Foto an Google");
  r = await neu({ ...ENV, KI_GEMINI: "an" }, { groq: "aus", gemini: "modell" }).bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie lange Pause?" } });
  ok(r.body.ok && r.body.von === "cf-gpt", "Fällt ein Anbieter aus, antwortet der nächste");
  r = await neu({ GROQ_API_KEY: "g", GEMINI_API_KEY: "m" }, { groq: "aus" }).bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie lange Pause?" } });
  ok(r.status === 503, "Ohne KI_GEMINI=an springt Gemini auch nicht als Ersatz ein");
  r = await neu({ GEMINI_API_KEY: "m", KI_GEMINI: "an" }, { gemini: "modell" }).bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie lange Pause?" } });
  ok(r.body.ok && r.body.von === "gemini-lite", "Mit KI_GEMINI=an läuft Gemini wieder, der nächste Modellname wird genommen");
  // Grenze pro Stunde
  ki = neu(ENV); let letzte;
  for (let i = 0; i <= GRENZE.proStunde; i++) letzte = await ki.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Frage " + i } });
  ok(letzte.status === 429 && letzte.body.fehler === "menge" && /In einer Stunde/.test(letzte.body.meldung), "Nach " + GRENZE.proStunde + " Fragen in einer Stunde ist Pause");
  const frei = neu({ GROQ_API_KEY: "g", KI_NUTZER: "u1" });
  for (let i = 0; i <= GRENZE.proStunde; i++) letzte = await frei.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Frage " + i } });
  ok(letzte.body.ok && letzte.body.rest == null, "Wer in KI_NUTZER steht, hat keine Grenze");
  // ohne Schlüssel: verständliche Meldung
  r = await neu({}).bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie viele Sätze?" } });
  ok(r.status === 503 && /kein Modell/.test(r.body.meldung), "Ohne Schlüssel: verständliche Meldung statt Absturz");
  r = await neu(ENV).bearbeite({ token: "", daten: { was: "status" } });
  ok(r.body.ok && r.body.schritte.join() === "trainingsplan,essen,studienfrage" && r.body.modelle.includes("groq-gpt") && MODELLE.length >= 3, "Status: Schritte und verfügbare Modelle");
  // ab 3.174: ohne Studie trotzdem eine Antwort, als Trainingswissen gekennzeichnet, ohne erfundene Quellen
  const fest = (obj) => erstelle({ env: (k) => ENV[k], studienUrl: "https://kraftbuch.test/studien.json", pruefeToken: async () => NUTZER, fetch: async (u) => String(u).endsWith("/studien.json") ? new Response(JSON.stringify(STUDIEN))
    : String(u).includes("eutils") ? new Response(JSON.stringify({ esearchresult: { idlist: [] } })) : new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(obj) } }] })) });
  const fr = async (obj, frage) => (await fest(obj).bearbeite({ token: "gut", daten: { was: "studienfrage", frage } })).body;
  let b = await fr({ antwort: "Dropsätze sparen Zeit (Meier et al. 2019), mehr unter https://erfunden.test/x.", studien: [], wissen: true, abgedeckt: false, suche: "drop sets" }, "Und im Internet?");
  ok(b.antwort === "Dropsätze sparen Zeit, mehr unter." && b.wissen === true && b.nichts === true && !b.studien.length, "Ohne Studie: Antwort bleibt, erfundene Quelle und Link fallen weg, als Trainingswissen gekennzeichnet");
  b = await fr({ antwort: "Mehr Sätze bringen mehr [S1].", studien: ["S1"], wissen: false }, "Wie viele Sätze?");
  ok(b.wissen === false && b.nichts === false, "Mit Studie: kein Hinweis auf allgemeines Wissen");
  b = await fr({ antwort: "Mach eine Pause und nimm weniger Gewicht.", wissen: true }, "Meine Schulter tut beim Bankdrücken weh");
  ok(/ärztlich abklären/.test(b.antwort), "Bei Schmerzen steht immer der Hinweis zum Arzt dabei");
  b = await fr({ antwort: "Dabei helfe ich nicht.", thema: false }, "Wer wird Kanzler?");
  ok(b.wissen === false, "Fachfremde Frage: kein Kennzeichen");
  // ab 3.222: die Anfrage bleibt klein genug für Groq (8000 Tokens je Minute), auch mit vielen Studien und langem Gespräch
  {
    const viele = { eintraege: Array.from({ length: 200 }, (_, i) => ({ titel: "Study " + i, autoren: "A", jahr: 2020, thema: "volumen", kurz: "k".repeat(300), ergebnis: "e".repeat(600), praxis: "p".repeat(300) })) };
    let gesendet = null;
    const gross = erstelle({ env: (k) => ENV[k], studienUrl: "https://kraftbuch.test/studien.json", pruefeToken: async () => NUTZER, fetch: async (u, o) => { if (String(u).endsWith("/studien.json")) return new Response(JSON.stringify(viele)); gesendet = JSON.parse(o.body).messages; return new Response(JSON.stringify({ choices: [{ message: { content: '{"antwort":"Ja [S1].","urteil":"Gut."}' } }] })); } });
    const laenge = () => gesendet[0].content.length + gesendet[1].content.length;
    const alt = { frage: "f".repeat(300), antwort: "a".repeat(600) };
    await gross.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie viele Sätze? ".repeat(30), verlauf: [alt, alt, alt] } });
    ok(laenge() <= ZEICHEN + 200 && /\[S12\][^\n]*Ergebnis: /.test(gesendet[1].content) && /\[S14\]/.test(gesendet[1].content), "Studienfrage bleibt in der Größe (" + laenge() + " Zeichen), die ersten Studien mit Ergebnis");
  }
  console.log(fehler ? fehler + " Fehler" : "Eigene KI: alles ok");
  process.exit(fehler ? 1 : 0);
})();
