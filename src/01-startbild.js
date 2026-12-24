/* ---------- Startanimation (ab 3.175, Fabian: „sowas will ich jetzt für kraftbuch noch haben“) ----------
   Überkopfdrücken von vorn, die Langhantel wird zur Hantel im Logo, dahinter schlägt das Buch auf. Rund 2,5 Sekunden.
   Nur beim echten Öffnen: nicht beim Neuladen, über einen Link, mitten im Training, bei „Bewegung reduzieren“ oder in Tests
   (dort mit window.__kb_intro). Antippen überspringt. Die App wird dahinter normal aufgebaut. */
(() => {
  const test = !!window.__kb_intro;
  try {
    if (navigator.webdriver && !test) return;
    if (sessionStorage.kbIntro) return; sessionStorage.kbIntro = "1";
    if (localStorage.getItem("kb-aktiv") && localStorage.getItem("kb-aktiv") !== "null") return;
  } catch (e) { return; }
  if (location.hash || matchMedia("(prefers-reduced-motion: reduce)").matches || ((performance.getEntriesByType("navigation")[0] || {}).type || "navigate") !== "navigate") return;
  const o = document.createElement("div"); o.id = "intro"; o.setAttribute("aria-hidden", "true"); o.innerHTML = "<canvas></canvas>"; document.body.appendChild(o);
  const cv = o.firstChild, c = cv.getContext("2d"), leisten = [...document.querySelectorAll('meta[name="theme-color"]')], vorher = leisten.map((m) => m.content);
  const GRUND = "#070D1C", RAND = "#0B1731", HAUT = "#E9EEF8", HINTEN = "#B9C6DE", HEMD = "#1A8ABF", HOSE = "#24527F";
  leisten.forEach((m) => { m.content = GRUND; });

  const klemm = (x) => Math.max(0, Math.min(1, x)), weich = (x) => { x = klemm(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  const misch = (a, b, u) => a + (b - a) * u;
  // Weiche Kurve durch [Zeit, Wert]; an Umkehrpunkten steht sie kurz still, damit nichts überschwingt
  const kurve = (K) => (t) => {
    const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1];
    let i = 0; while (t > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], d = b[0] - a[0], u = (t - a[0]) / d, u2 = u * u, u3 = u2 * u;
    const m = (k) => { if (k <= 0 || k >= n - 1) return 0; const l = K[k][1] - K[k - 1][1], r = K[k + 1][1] - K[k][1]; return l * r <= 0 ? 0 : (K[k + 1][1] - K[k - 1][1]) / (K[k + 1][0] - K[k - 1][0]); };
    return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * d * m(i) + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * d * m(i + 1);
  };
  // Bühne in den Maßen von symbol.png (1024er Quadrat), Mitte x = 512
  const HUEFTE = kurve([[0, 618], [0.12, 618], [0.42, 650], [0.66, 611], [0.86, 618]]);           // kurz in die Knie, dann strecken
  const HEBEN = kurve([[0, -6], [0.42, -4], [0.56, -34], [0.74, -132], [0.98, -186], [1.12, -184]]); // Hantel über den Schultern

  // Zwei Knochen fester Länge zwischen a und b: liefert das Gelenk auf der Seite "nach außen"
  const gelenk = (a, b, l1, l2, seite) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(1, Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5)), w = Math.atan2(dy, dx);
    const v = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    return [a[0] + Math.cos(w - seite * v) * l1, a[1] + Math.sin(w - seite * v) * l1];
  };
  // Glied als sich verjüngende Form zwischen zwei Kreisen
  const glied = (p, r, q, s, farbe) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, a = Math.atan2(q[1] - p[1], q[0] - p[0]), w = Math.PI / 2 - Math.asin(Math.max(-1, Math.min(1, (r - s) / d)));
    c.fillStyle = farbe; c.beginPath(); c.arc(p[0], p[1], r, a + w, a - w + 2 * Math.PI); c.arc(q[0], q[1], s, a - w, a + w); c.closePath(); c.fill();
  };
  const punkt = (x, y, r, farbe) => { c.fillStyle = farbe; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const form = (farbe, d) => { c.fillStyle = farbe; c.fill(new Path2D(d)); };
  const rund = (x, y, w, h, r, farbe) => { c.fillStyle = farbe; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };

  const figur = (t, stange) => {
    const h = HUEFTE(t), s = h - 165;
    for (const v of [-1, 1]) {
      const hf = [512 + v * 34, h], fuss = [512 + v * 88, 872], knie = gelenk(hf, fuss, 135, 134, v);
      glied(fuss, 16, [fuss[0] + v * 30, 878], 13, HINTEN);
      glied(knie, 23, fuss, 16, HAUT); glied(hf, 32, knie, 22, HOSE);
    }
    glied([512, h - 4], 46, [512, h - 40], 42, HOSE);
    form(HEMD, `M${512 - 82} ${s + 2}Q${512 - 70} ${s - 22} ${512 - 30} ${s - 22}L${512 + 30} ${s - 22}Q${512 + 70} ${s - 22} ${512 + 82} ${s + 2}C${512 + 70} ${s + 50} ${512 + 46} ${s + 80} ${512 + 46} ${h - 36}Q${512} ${h - 20} ${512 - 46} ${h - 36}C${512 - 46} ${s + 80} ${512 - 70} ${s + 50} ${512 - 82} ${s + 2}Z`);
    glied([512, s - 18], 19, [512, s - 50], 18, HINTEN); punkt(512, s - 78, 43, HAUT);
    for (const v of [-1, 1]) {
      const sch = [512 + v * 76, s + 4], hand = [512 + v * 148, stange], ell = gelenk(sch, hand, 104, 98, -v);
      glied(sch, 25, ell, 18, HAUT); glied(ell, 18, hand, 12, HAUT);
    }
  };

  // Hantel wie im Logo; weit = zusätzlicher Abstand der Scheiben (als Langhantel), 0 = genau wie im Logo
  const hantel = (y, groesse, weit) => {
    c.save(); c.translate(512, y); c.scale(groesse, groesse);
    const lauf = (x0, x1) => { const g = c.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, "#1A8ABF"); g.addColorStop(1, "#165080"); rund(x0 - 4, -26, x1 - x0 + 8, 52, 8, RAND); rund(x0, -20, x1 - x0, 39, 3, g); rund(x0 + 4, -15, x1 - x0 - 8, 9, 3, "#8BE8FE"); };
    lauf(-92 - weit, 92 + weit);
    const hell = (hh) => { const g = c.createLinearGradient(0, -hh, 0, hh); g.addColorStop(0, "#00C8F5"); g.addColorStop(0.22, "#8BE8FE"); g.addColorStop(0.45, "#0CA3D2"); g.addColorStop(0.75, "#1A75AC"); g.addColorStop(1, "#165080"); return g; };
    for (const v of [-1, 1]) {
      c.save(); c.scale(v, 1); c.translate(-weit, 0); // links gezeichnet, rechts gespiegelt
      rund(-237, -36, 50, 72, 18, RAND); rund(-221, -21, 20, 42, 5, hell(30));
      rund(-209, -93, 78, 186, 34, RAND); rund(-198, -78, 36, 156, 18, hell(78));
      rund(-161, -126, 94, 252, 44, RAND); rund(-155, -108, 48, 217, 22, hell(108));
      c.restore();
    }
    c.restore();
  };

  // Aufgeschlagenes Buch wie im Logo: erst die Seiten aus der Mitte, dann die beiden Einbände
  const buch = (seiten, hell, dunkel) => {
    const halb = (v, zeichne) => { c.save(); c.translate(512, 0); c.scale(v, 1); c.translate(-512, 0); zeichne(); c.restore(); };
    for (const v of [1, -1]) halb(v, () => {
      if (dunkel > 0) { c.save(); c.globalAlpha *= dunkel; c.translate((1 - dunkel) * 60, 0);
        form("#1A5C90", "M160 314H189V690L430 742C462 750 468 770 484 779C494 784 504 783 513 783V798C490 798 474 794 464 782C452 768 450 760 428 756L160 710Z");
        form("#144776", "M175 330H189V690L430 742C462 750 468 770 484 779L464 776C452 762 446 757 428 753L175 704Z"); c.restore(); }
      if (hell > 0) { c.save(); c.globalAlpha *= hell; c.translate((1 - hell) * 45, 0);
        form("#0CA3D2", "M207 272L235 276V650C340 660 420 690 470 740C400 705 320 682 207 671Z");
        form("#00C8F5", "M207 272L219 274V662C320 670 400 694 470 740C400 705 320 682 207 671Z"); c.restore(); }
      if (seiten > 0) { c.save(); c.globalAlpha *= klemm(seiten * 1.8); c.translate(512, 0); c.scale(seiten, 1); c.translate(-512, 0);
        const g = c.createLinearGradient(400, 0, 503, 0); g.addColorStop(0, "#FFFFFF"); g.addColorStop(1, "#D6E0EA");
        form(g, "M254 228C350 232 436 268 503 336V737C438 668 350 634 254 626Z"); c.restore(); }
    });
    if (dunkel > 0) { c.save(); c.globalAlpha *= dunkel; form("#1A5C90", "M464 776C478 802 546 802 560 776L548 770C536 788 488 788 476 770Z"); c.restore(); }
  };

  let W = 0, H = 0, K = 1;
  const groesse = () => { const d = Math.min(devicePixelRatio || 1, 3); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); c.setTransform(d, 0, 0, d, 0, 0); K = Math.min(W, H, 560) / 1000; };
  const male = (t) => {
    const u = weich((t - 1.14) / 0.66); // 0 = Übung, 1 = Logo
    c.fillStyle = GRUND; c.fillRect(0, 0, W, H); c.save();
    // Am Ende liegt die Mitte von Zeichen samt Schriftzug (y 228 bis 930) genau in der Bildschirmmitte
    c.translate(W / 2 - 512 * K, H / 2 - misch(530, 579, u) * K); c.scale(K, K);
    const h = HUEFTE(t), stange = h - 165 + HEBEN(t);
    const da = 1 - weich((t - 1.08) / 0.32);
    if (da > 0) { c.save(); c.globalAlpha = da; c.translate(0, (1 - da) * 60); c.strokeStyle = "#1C2D4F"; c.lineWidth = 7; c.lineCap = "round"; c.beginPath(); c.moveTo(272, 892); c.lineTo(752, 892); c.stroke(); figur(t, stange); c.restore(); }
    buch(weich((t - 1.34) / 0.5), weich((t - 1.54) / 0.4), weich((t - 1.64) / 0.4));
    hantel(misch(stange, 476, u), misch(0.74, 1, u), 250 * (1 - u));
    // Hände liegen vor der Stange
    if (da > 0) { c.globalAlpha = da; for (const v of [-1, 1]) punkt(512 + v * 148, stange + (1 - da) * 60, 19, HAUT); c.globalAlpha = 1; }
    const n = weich((t - 1.66) / 0.42);
    if (n > 0) { c.globalAlpha = n; c.fillStyle = "#FFFFFF"; c.font = "800 104px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText("Kraftbuch", 512, 930 + (1 - n) * 22); }
    c.restore();
  };

  // Die Uhr springt höchstens ein Bild weiter: hakt das Gerät beim Laden, wartet die Figur, statt zu springen
  let t = 0, davor = null, weg = false;
  const ende = () => {
    if (weg) return; weg = true; o.classList.add("aus"); leisten.forEach((m, i) => { m.content = vorher[i]; });
    removeEventListener("keydown", ende); removeEventListener("resize", neu); setTimeout(() => o.remove(), 380);
  };
  const neu = () => { groesse(); male(t); };
  const takt = (z) => { if (weg) return; if (davor !== null) t += Math.min(0.034, (z - davor) / 1000); davor = z; male(t); t < 2.4 ? requestAnimationFrame(takt) : ende(); };
  o.addEventListener("click", (e) => { e.stopPropagation(); ende(); }); addEventListener("keydown", ende); addEventListener("resize", neu);
  neu();
  if (test && window.__kb_intro === "halt") { window.__kb_bild = (x) => { t = x; male(x); }; return; } // Einzelbilder prüfen
  requestAnimationFrame(takt); setTimeout(ende, 5000);
})();
