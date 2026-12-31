// Wird vom Prüfserver (server.py) in die Seite gehängt: baut die gewünschte Szene ohne Konto auf und meldet jedes Bild, was die Tastatur macht.
(() => {
  window.__kb_test = true;
  const melde = (was, daten) => fetch("/melden", { method: "POST", body: JSON.stringify({ was, ...daten }) }).catch(() => {});
  const wahl = { komm: "textarea.komm-feld", ki: "[data-k=studien-frage]", wahl: "[data-k=wahl-suche]", satz: ".satz input.zahl-eingabe", essen: "[data-k=essen-notiz]" };
  // ab 3.268: weiße Streifen auf der Seite dahinter. Auf dunklem, leerem Grund sah man am 30.12. nicht, dass iOS die Fenster an der Tastatur abschneidet (Seite und Fenster haben dieselbe Farbe).
  const hell = () => { const s = document.createElement("style"); s.textContent = "#app::after { content: ''; display: block; height: 3000px; background: repeating-linear-gradient(#fff 0 40px, #f0f 40px 60px); } #app > main { max-height: 300px; overflow: hidden; }"; document.head.append(s); setTimeout(() => window.scrollTo(0, 1500), 300); };
  window.__szene = (szene) => {
    const K = window.__kb, S = K.S; S.nutzer = { uid: "ichUid12345", displayName: "Fabian" }; S.freunde = { t: Date.now() + 1e12, liste: [] }; S.db.einst.kiOk = S.db.einst.regelnOk = Date.now(); S.db.einst.einheit = "kg";
    if (szene === "komm") { const t = Date.now() - 4 * 3600e3; S.feed = { t: Date.now(), posts: [{ id: "p1", uid: "ichUid12345", name: "Fabian", t, text: "Oberkörper" }] };
      S.komm = { p1: { t: Date.now(), liste: ["Stark, das sind schon wieder mehr Kilos als letzte Woche!", "Nächstes Mal komme ich mit.", "Wie viele Sätze waren das?", "Respekt", "Welche Bank nimmst du?", "Bin morgen auch da.", "Sauber!", "Und das nach dem Laufen?"].map((text, i) => ({ id: "k" + i, uid: "u" + i, name: ["Jonas", "Mia", "Ben", "Lena"][i % 4], t: t + i * 6e5, text })) } }; K.zeige("feed"); S.dialog = { art: "komm", id: "p1" }; K.render(); hell(); }
    if (szene === "ki") { S.dialog = { art: "ki" }; K.render(); hell(); }
    if (szene === "satz" || szene === "wahl") { S.aktiv = null; K.zeige("training"); const b = document.querySelector("[data-k=start-leer]"); if (b) b.click(); setTimeout(() => { document.querySelector("[data-k=uebung-dazu]").click();
      if (szene === "satz") setTimeout(() => { const f = document.querySelector("[data-k=wahl-suche]"); f.value = "Bankdrücken"; f.dispatchEvent(new Event("input", { bubbles: true })); setTimeout(() => { document.querySelector(".dialog [data-k^=wahl-bank]").click(); setTimeout(() => { const x = [...document.querySelectorAll(".dialog button")].find((y) => /Hinzufügen/.test(y.textContent)); if (x) x.click(); }, 300); }, 300); }, 300); }, 300); }
    if (szene === "essen") { K.zeige("essen"); }
  };
  const los = async () => {
    const { szene, nr, modus } = await (await fetch("/stand")).json();
    for (let i = 0; i < 100 && !(window.__kb && document.querySelector("nav.tabs, main")); i++) await new Promise((f) => setTimeout(f, 100));
    await new Promise((f) => setTimeout(f, 1200));
    const intro = document.querySelector("#intro"); if (intro) intro.remove();
    try { window.__szene(szene); } catch (e) { melde("fehler", { text: String(e && e.stack || e) }); }
    const feld = () => document.querySelector(wahl[szene]);
    for (let i = 0; i < 100 && !(feld() && (szene !== "satz" || !document.querySelector(".dialog"))); i++) await new Promise((f) => setTimeout(f, 100));
    await new Promise((f) => setTimeout(f, 1500));
    const zahlen = () => { const f = feld(), r = f && f.getBoundingClientRect(), d = document.querySelector(".dialog"), q = d && d.getBoundingClientRect(), vv = visualViewport;
      return { ih: innerHeight, vh: +vv.height.toFixed(1), vt: +vv.offsetTop.toFixed(1), sy: Math.round(scrollY), fo: r && +(r.top - vv.offsetTop).toFixed(1), fu: r && +(r.bottom - vv.offsetTop).toFixed(1), do: q && +(q.top - vv.offsetTop).toFixed(1), du: q && +(q.bottom - vv.offsetTop).toFixed(1), k: document.documentElement.className }; };
    let bis = 0, t0 = 0, liste = [];
    const lauf = () => { const t = performance.now(); liste.push({ t: Math.round(t - t0), ...zahlen() }); if (t < bis) requestAnimationFrame(lauf); else { melde("reihe", { nr, szene, liste }); liste = []; bis = 0; } };
    const an = (was) => { if (bis) { liste.push({ t: Math.round(performance.now() - t0), was }); bis = performance.now() + 1500; return; } t0 = performance.now(); bis = t0 + 1500; liste.push({ t: 0, was }); lauf(); };
    for (const n of ["touchend", "focusin", "focusout"]) document.addEventListener(n, () => an(n), true);
    for (const n of ["resize", "scroll"]) visualViewport.addEventListener(n, () => { if (bis) liste.push({ t: Math.round(performance.now() - t0), was: "vv-" + n }); });
    // Versuche: "vor" = Fenster fährt schon beim Antippen los (gemerkte Höhe), "still" = iOS am eigenen Hochschieben hindern (Feld beim Fokus kurz oben)
    if (modus === "vor") document.addEventListener("focusin", () => { const w = document.documentElement; w.style.setProperty("--tast", (localStorage.getItem("t-hoch") || 336) + "px"); w.classList.add("tastatur", "tast-geht"); }, true);
    // "null" = Seite steht beim Tippen auf 0 und ist per Rand verschoben (so sperrt react-aria die Seite): dann hat iOS nichts zu scrollen
    if (modus === "null") document.addEventListener("touchstart", (e) => { if (!e.target.closest("textarea, input") || !scrollY) return; document.querySelector("#app").style.marginTop = -scrollY + "px"; window.scrollTo(0, 0); }, { capture: true, passive: true });
    if (modus === "still") document.addEventListener("touchend", (e) => { const f = e.target.closest("textarea, input"); if (!f || f === document.activeElement) return; e.preventDefault(); f.style.transform = "translateY(-2000px)"; f.focus(); requestAnimationFrame(() => { f.style.transform = ""; }); }, { capture: true, passive: false });
    visualViewport.addEventListener("resize", () => { const h = innerHeight - visualViewport.height; if (h > 120) localStorage.setItem("t-hoch", Math.round(h)); });
    const f = feld(), r = f && f.getBoundingClientRect();
    melde("bereit", { nr, szene, allein: !!navigator.standalone, breite: innerWidth, hoehe: innerHeight, schirm: [screen.width, screen.height], x: r && r.left + r.width / 2, y: r && r.top + r.height / 2, zahlen: zahlen(), unten: (() => { const e = document.createElement("i"); e.style.cssText = "position:fixed;height:env(safe-area-inset-bottom)"; document.body.append(e); const h = e.offsetHeight; e.remove(); return h; })() });
    setInterval(async () => { const s = await (await fetch("/stand")).json().catch(() => ({})); if (s.nr && s.nr !== nr) location.reload(); }, 700);
  };
  addEventListener("load", los);
})();
