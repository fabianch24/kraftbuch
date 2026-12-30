// Wird vom Prüfserver (server.py) in die Seite gehängt: baut die gewünschte Szene ohne Konto auf und meldet jedes Bild, was die Tastatur macht.
(() => {
  window.__kb_test = true;
  const melde = (was, daten) => fetch("/melden", { method: "POST", body: JSON.stringify({ was, ...daten }) }).catch(() => {});
  const wahl = { komm: "textarea.komm-feld", ki: "[data-k=studien-frage]", wahl: "[data-k=wahl-suche]", satz: ".satz input.zahl-eingabe", essen: "[data-k=essen-notiz]" };
  window.__szene = (szene) => {
    const K = window.__kb, S = K.S; S.nutzer = { uid: "ichUid12345", displayName: "Fabian" }; S.freunde = { t: Date.now() + 1e12, liste: [] }; S.db.einst.kiOk = S.db.einst.regelnOk = Date.now(); S.db.einst.einheit = "kg";
    if (szene === "komm") { const t = Date.now() - 4 * 3600e3; S.feed = { t: Date.now(), posts: [{ id: "p1", uid: "ichUid12345", name: "Fabian", t, text: "Oberkörper" }] };
      S.komm = { p1: { t: Date.now(), liste: ["Stark, das sind schon wieder mehr Kilos als letzte Woche!", "Nächstes Mal komme ich mit.", "Wie viele Sätze waren das?", "Respekt", "Welche Bank nimmst du?", "Bin morgen auch da.", "Sauber!", "Und das nach dem Laufen?"].map((text, i) => ({ id: "k" + i, uid: "u" + i, name: ["Jonas", "Mia", "Ben", "Lena"][i % 4], t: t + i * 6e5, text })) } }; S.dialog = { art: "komm", id: "p1" }; K.render(); }
    if (szene === "ki") { S.dialog = { art: "ki" }; K.render(); }
    if (szene === "satz" || szene === "wahl") { S.aktiv = null; K.zeige("training"); const b = document.querySelector("[data-k=start-leer]"); if (b) b.click(); setTimeout(() => { document.querySelector("[data-k=uebung-dazu]").click();
      if (szene === "satz") setTimeout(() => { const f = document.querySelector("[data-k=wahl-suche]"); f.value = "Bankdrücken"; f.dispatchEvent(new Event("input", { bubbles: true })); setTimeout(() => { document.querySelector(".dialog [data-k^=wahl-bank]").click(); setTimeout(() => { const x = [...document.querySelectorAll(".dialog button")].find((y) => /Hinzufügen/.test(y.textContent)); if (x) x.click(); }, 300); }, 300); }, 300); }, 300); }
    if (szene === "liste") { K.zeige("uebungen"); }
    if (szene === "essen") { K.zeige("essen"); }
  };
  const los = async () => {
    const { szene, nr, modus } = await (await fetch("/stand")).json();
    for (let i = 0; i < 100 && !(window.__kb && document.querySelector("nav.tabs, main")); i++) await new Promise((f) => setTimeout(f, 100));
    await new Promise((f) => setTimeout(f, 1200));
    const intro = document.querySelector("#intro"); if (intro) intro.remove();
    try { window.__szene(szene); } catch (e) { melde("fehler", { text: String(e && e.stack || e) }); }
    const y = +((await (await fetch("/stand")).json()).bau) || 0;
    await new Promise((f) => setTimeout(f, 2500));
    const css = (t) => { const e = document.createElement("style"); e.textContent = t; document.head.append(e); };
    const streifen = (mehr) => { const e = document.createElement("div"); e.className = "rand-probe"; e.style.cssText = "position:fixed;left:0;right:0;top:0;height:max(12px,env(safe-area-inset-top,0px));background-color:" + getComputedStyle(document.body).backgroundColor + ";z-index:31;" + (mehr || ""); document.body.append(e); return e; };
    if (modus !== "jetzt" && modus !== "pseudo") css("body::before{display:none!important}");
    if (modus === "fest") streifen("pointer-events:none");
    if (modus === "festp") streifen();
    if (modus === "klein") streifen("height:12px");
    if (modus === "pseudo") css("body::before{background:none!important;background-color:var(--papier)!important;height:env(safe-area-inset-top)!important}");
    scrollTo(0, y); await new Promise((f) => setTimeout(f, 800));
    if (modus === "wechsel" || modus === "neu") { const e = streifen(); await new Promise((f) => setTimeout(f, 1500)); if (modus === "neu") { e.remove(); streifen("background-color:#2257F5"); } else e.style.backgroundColor = "#2257F5"; await new Promise((f) => setTimeout(f, 1200)); }
    const mass = document.createElement("i"); mass.style.cssText = "position:fixed;height:env(safe-area-inset-top)"; document.body.append(mass); const oben = mass.offsetHeight; mass.remove();
    melde("bereit", { nr, szene, modus, allein: !!navigator.standalone, breite: innerWidth, hoehe: innerHeight, schirm: [screen.width, screen.height], oben, sy: scrollY, ua: navigator.userAgent });
    setInterval(async () => { const s = await (await fetch("/stand")).json().catch(() => ({})); if (s.nr && s.nr !== nr) location.reload(); }, 700);
  };
  addEventListener("load", los);
})();
