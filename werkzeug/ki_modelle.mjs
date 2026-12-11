// Kostenlose KI-Modelle für die Kraftbuch-Werkzeuge (studien, namen, uebersetzen).
// Ab der Trennung vom Klausurtrainer (11.12.2026) eine eigene Kopie aus werkzeug/vorlesung/neu.mjs des Klausurtrainers.

export function jsonAus(text) {
  const t = String(text || "").replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
}

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";

/* ---------- Modelle ---------- */
async function gemini(K, modelle, { system, teile, maxTokens = 32000, denken = "low" }) {
  const key = K.env.GEMINI_API_KEY; if (!key) throw new Error("GEMINI_API_KEY fehlt");
  const alle = []; // ab 5.37.2: Grund für jedes Modell, nicht nur das letzte
  for (const modell of modelle) {
    let mitDenken = !!denken, letzter = "";
    for (let versuch = 0; versuch < 3; versuch++) {
      const body = { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: teile }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: maxTokens, ...(mitDenken ? { thinkingConfig: { thinkingLevel: denken } } : {}) } };
      let r, t;
      try { r = await K.holen(`${K.env.GEMINI_BASIS || GEMINI}/models/${modell}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body), signal: AbortSignal.timeout(300000) }); t = await r.text(); }
      catch (e) { letzter = modell + ": " + e.name; await K.warte(10000); continue; }
      if (r.status === 400 && mitDenken && /thinking/i.test(t)) { mitDenken = false; versuch--; continue; }
      if (r.status === 404 || (r.status === 400 && /model|not found|not supported/i.test(t))) { letzter = modell + ": nicht verfügbar"; break; }
      // Tageskontingent leer: Warten hilft nicht (sparte bis zu 9 Minuten pro Lauf)
      if (r.status === 429 && /PerDay|per.?day|daily/i.test(t)) { letzter = modell + ": HTTP 429 Tageskontingent aufgebraucht"; break; }
      if (r.status === 429 || r.status >= 500) { letzter = modell + ": HTTP " + r.status; await K.warte(versuch ? 60000 : 20000); continue; }
      if (!r.ok) { letzter = modell + ": HTTP " + r.status + " " + t.slice(0, 160); break; }
      const k = (JSON.parse(t).candidates || [])[0];
      if (k && k.finishReason === "MAX_TOKENS") { letzter = modell + ": Antwort zu lang"; break; }
      const daten = jsonAus(((k && k.content && k.content.parts) || []).filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join(""));
      if (daten) return { daten, modell };
      letzter = modell + ": kein JSON";
    }
    alle.push(letzter);
  }
  throw new Error("Gemini: " + alle.filter(Boolean).join("; "));
}
async function groq(K, { system, text: inhalt, maxTokens = 16000 }) {
  const key = K.env.GROQ_API_KEY; if (!key) throw new Error("GROQ_API_KEY fehlt");
  for (let versuch = 0; versuch < 3; versuch++) {
    const r = await K.holen((K.env.GROQ_BASIS || "https://api.groq.com/openai/v1") + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key },
      body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: [{ role: "system", content: system }, { role: "user", content: inhalt }], response_format: { type: "json_object" }, max_completion_tokens: maxTokens, temperature: 0.3, reasoning_effort: "medium" }),
      signal: AbortSignal.timeout(300000) });
    const t = await r.text();
    if (r.status === 429 || r.status >= 500) { await K.warte(60000); continue; }
    if (!r.ok) throw new Error("Groq: HTTP " + r.status + " " + t.slice(0, 160));
    const daten = jsonAus(((JSON.parse(t).choices || [])[0] || {}).message?.content);
    if (daten) return { daten, modell: "groq/gpt-oss-120b" };
  }
  throw new Error("Groq: keine Antwort");
}
// Cloudflare Workers AI (ab 5.37, für die Zweitprüfung): GPT-OSS 120B, kostenlos 10.000 Neuronen am Tag
async function cloudflare(K, { system, text: inhalt, maxTokens = 6000 }) {
  const key = K.env.CLOUDFLARE_API_TOKEN, konto = String(K.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  if (!key || !/^[A-Za-z0-9_-]{6,64}$/.test(konto)) throw new Error("Cloudflare nicht eingerichtet");
  const r = await K.holen((K.env.CLOUDFLARE_BASIS || "https://api.cloudflare.com/client/v4/accounts/" + konto + "/ai/v1") + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key },
    body: JSON.stringify({ model: "@cf/openai/gpt-oss-120b", messages: [{ role: "system", content: system }, { role: "user", content: inhalt }], max_tokens: maxTokens }), signal: AbortSignal.timeout(420000) });
  const t = await r.text();
  if (!r.ok) throw new Error("Cloudflare: HTTP " + r.status + " " + t.slice(0, 160));
  const daten = jsonAus(((JSON.parse(t).choices || [])[0] || {}).message?.content);
  if (!daten) throw new Error("Cloudflare: kein JSON");
  return { daten, modell: "cloudflare/gpt-oss-120b" };
}
// OpenRouter (nur kostenlose Modelle, Kennung endet auf :free), nur wenn der Schlüssel OPENROUTER_API_KEY gesetzt ist.
// Große Kontexte, dadurch der Ersatz, wenn Gemini ausgelastet ist und Groq den langen Folientext ablehnt (HTTP 413).
const OPENROUTER_FREI = ["openai/gpt-oss-120b:free", "deepseek/deepseek-chat-v3.1:free", "meta-llama/llama-3.3-70b-instruct:free"];
async function openrouter(K, { system, text: inhalt, maxTokens = 16000 }) {
  const key = K.env.OPENROUTER_API_KEY; if (!key) throw new Error("OPENROUTER_API_KEY fehlt");
  let letzter = "";
  for (const modell of (K.env.OPENROUTER_MODELLE ? K.env.OPENROUTER_MODELLE.split(",") : OPENROUTER_FREI).filter((m) => /:free$/.test(m.trim()))) {
    const r = await K.holen((K.env.OPENROUTER_BASIS || "https://openrouter.ai/api/v1") + "/chat/completions", { method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + key, "x-title": "Klausurtrainer Lernpfad" },
      body: JSON.stringify({ model: modell.trim(), messages: [{ role: "system", content: system }, { role: "user", content: inhalt }], response_format: { type: "json_object" }, max_tokens: maxTokens, temperature: 0.3 }),
      signal: AbortSignal.timeout(300000) }).catch((e) => ({ ok: false, status: 0, text: async () => e.name }));
    const t = await r.text();
    if (!r.ok) { letzter = modell + ": HTTP " + r.status; continue; }
    let daten = null; try { daten = jsonAus(((JSON.parse(t).choices || [])[0] || {}).message?.content); } catch (e) {}
    if (daten) return { daten, modell: "openrouter/" + modell.trim() };
    letzter = modell + ": kein JSON";
  }
  throw new Error("OpenRouter: " + (letzter || "kein Modell"));
}
// Erst Gemini (mit PDF, wenn vorhanden), dann Cloudflare (ab 5.37.2, nur Text, große Vorlesungen passen, falls eingerichtet),
// dann Groq (nur Text, nur kleine Anfragen), dann OpenRouter (nur Text, falls eingerichtet). Liefert {daten, modell}.
export async function frage(K, { modelle, system, text: inhalt, pdf, maxTokens }) {
  const teile = [...(pdf && pdf.length <= 14 * 1024 * 1024 ? [{ inline_data: { mime_type: "application/pdf", data: pdf.toString("base64") } }] : []), { text: inhalt }];
  try { return await gemini(K, modelle, { system, teile, maxTokens }); }
  catch (e) {
    const m = Math.min(maxTokens || 16000, 30000), wege = [
      ...(K.env.CLOUDFLARE_API_TOKEN ? [["Cloudflare", () => cloudflare(K, { system, text: inhalt, maxTokens: m })]] : []),
      ["Groq", () => groq(K, { system, text: inhalt, maxTokens: m })],
      ...(K.env.OPENROUTER_API_KEY ? [["OpenRouter", () => openrouter(K, { system, text: inhalt, maxTokens: m })]] : [])];
    let grund = "Gemini fiel aus (" + e.message + ")", letzter = e;
    for (const [name, weg] of wege) {
      K.log(grund + ", versuche " + name);
      try { return await weg(); } catch (e2) { letzter = e2; grund = name + " fiel aus (" + e2.message + ")"; }
    }
    throw letzter;
  }
}

