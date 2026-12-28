// Kleine Bewegungen (3.246): Die Auswahl gleitet (Vorderkante zuerst), der Schalterknopf staucht sich beim Umlegen.
const gleitKanten = (el, a, b) => { // a, b: {left,right,top,bottom} als Abstände im Behälter, von -> nach
  const vor = 200, nach = 340, weich = "cubic-bezier(.3,.7,.2,1)";
  for (const [k, gegen] of [["left", "right"], ["right", "left"]]) if (a[k] !== b[k])
    el.animate([{ [k]: a[k] + "px" }, { [k]: b[k] + "px" }], { duration: a[k] - b[k] > a[gegen] - b[gegen] ? vor : nach, easing: weich });
};
const zeichenWechsel = (kn, alt) => { // neues Zeichen im selben Knopf: weich überblenden, mit kurzem Puls
  const wahl = ["data-k", "data-act", "data-id", "data-i"].filter((a) => kn.hasAttribute(a)).map((a) => `[${a}="${CSS.escape(kn.getAttribute(a))}"]`).join("");
  if (!/data-(k|act)=/.test(wahl)) return;
  requestAnimationFrame(() => {
    const da = document.querySelectorAll("button" + wahl), s = da.length === 1 && da[0].querySelector("svg");
    if (s && s.innerHTML !== alt) s.animate([{ opacity: 0, filter: "blur(4px)", transform: "scale(.6)" }, { opacity: 1, filter: "blur(0)", transform: "scale(1.18)", offset: .65 }, { opacity: 1, filter: "blur(0)", transform: "none" }], { duration: 340, easing: "ease-out" });
  });
};
const schalterStauchen = (i, an) => { // nach dem Neuzeichnen: derselbe Schalter, jetzt umgelegt
  const s = document.querySelectorAll('[role="switch"]')[i];
  if (!s || s.getAttribute("aria-checked") === an) return;
  const auf = an === "false", weg = [0, 20];
  const [von, bis] = auf ? weg : [20, 0];
  (s.querySelector(":scope > i") || s).animate([{ transform: `translateX(${von}px)`, width: "24px" }, { transform: "translateX(6px)", width: "32px", offset: .45 }, { transform: `translateX(${bis}px)`, width: "24px" }],
    { duration: 300, easing: "ease-in-out", pseudoElement: "::after" });
};
document.addEventListener("click", (ev) => {
  if (!(document.documentElement.classList.contains("bewegt")) || !ev.target.closest) return;
  const kn = ev.target.closest("button"), sym = kn && kn.querySelector("svg");
  if (sym) zeichenWechsel(kn, sym.innerHTML);
  const s = ev.target.closest('[role="switch"]');
  if (s) { const i = [...document.querySelectorAll('[role="switch"]')].indexOf(s), an = s.getAttribute("aria-checked"); requestAnimationFrame(() => schalterStauchen(i, an)); return; }
  const g = ev.target.closest(".segment");
  if (!g) return;
  const lage = (x) => { const k = x.querySelector(':scope > [aria-pressed="true"]'); return k && { left: k.offsetLeft, right: x.clientWidth - k.offsetLeft - k.offsetWidth, top: k.offsetTop, hoch: k.offsetHeight, k }; };
  const i = [...document.querySelectorAll(".segment")].indexOf(g), n = g.children.length, a = lage(g);
  if (!a) return;
  requestAnimationFrame(() => {
    const neu = document.querySelectorAll(".segment")[i];
    if (!neu) return;
    neu.querySelectorAll(":scope > .gleit").forEach((x) => x.remove()); neu.querySelectorAll(":scope > .gleitet").forEach((x) => x.classList.remove("gleitet"));
    const b = neu.children.length === n && lage(neu);
    if (!b || b.left === a.left || b.top !== a.top) return;
    const p = document.createElement("i"); p.className = "gleit"; p.setAttribute("aria-hidden", "true");
    Object.assign(p.style, { left: b.left + "px", right: b.right + "px", top: b.top + "px", height: b.hoch + "px" });
    neu.append(p); b.k.style.transition = "none"; b.k.classList.add("gleitet"); gleitKanten(p, a, b);
    setTimeout(() => { p.remove(); b.k.style.transition = "none"; b.k.classList.remove("gleitet"); void b.k.offsetWidth; b.k.style.transition = ""; }, 340);
  });
}, true);
