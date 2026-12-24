/* ---------- Startanimation (ab 3.176, Fabian: „sowas will ich jetzt für kraftbuch noch haben“) ----------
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
  const cv = o.firstChild, haupt = cv.getContext("2d"), ebene = document.createElement("canvas"), e = ebene.getContext("2d"), leisten = [...document.querySelectorAll('meta[name="theme-color"]')], vorher = leisten.map((m) => m.content);
  let c = haupt, dichte = 1;
  const GRUND = "#070D1C", RAND = "#0B1731";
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
  const punkt = (x, y, r, farbe) => { c.fillStyle = farbe; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const form = (farbe, d) => { c.fillStyle = farbe; c.fill(new Path2D(d)); };
  const rund = (x, y, w, h, r, farbe) => { c.fillStyle = farbe; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };
  const zug = (farbe, rand) => { c.fillStyle = farbe; c.fill(); c.strokeStyle = rand; c.lineWidth = 4; c.stroke(); };
  const pfad = (d, farbe, rand) => { const P = new Path2D(d); c.fillStyle = farbe; c.fill(P); if (rand) { c.strokeStyle = rand; c.lineWidth = 4; c.lineJoin = c.lineCap = "round"; c.stroke(P); } };
  const linie = (d, farbe, breite) => { c.strokeStyle = farbe; c.lineWidth = breite; c.lineCap = "round"; c.stroke(new Path2D(d)); };
  // Glied mit Muskelform: entlang p→q an jeder Stelle u eine Breite je Seite (innen/außen), weich verbunden
  const muskel = (p, q, aussen, profil, ueber = 5) => {
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, ex = dx / l, ey = dy / l;
    let nx = -ey, ny = ex; if (nx * aussen < 0) { nx = -nx; ny = -ny; }
    const hin = profil.map(([u, a]) => [p[0] + dx * u + nx * a, p[1] + dy * u + ny * a]), her = profil.map(([u, , i]) => [p[0] + dx * u - nx * i, p[1] + dy * u - ny * i]).reverse();
    const P = [...hin, [q[0] + ex * ueber, q[1] + ey * ueber], ...her, [p[0] - ex * ueber, p[1] - ey * ueber]], n = P.length, B = new Path2D();
    B.moveTo((P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2);
    for (let i = 0; i < n; i++) { const b = P[(i + 1) % n]; B.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + b[0]) / 2, (P[i][1] + b[1]) / 2); }
    B.closePath(); return B;
  };
  // Teile eines Glieds: erst alle Umrisse, dann alle Flächen, so bleibt an Gelenken keine Naht
  const verbunden = (teile, farbe, rand) => { c.strokeStyle = rand; c.lineWidth = 8; c.lineJoin = "round"; teile.forEach((B) => c.stroke(B)); c.fillStyle = farbe; teile.forEach((B) => c.fill(B)); };
  const HAUT = "#E5A877", SCHATTEN = "#C98A5C", HAUTRAND = "#7A4A2E", HEMD = "#1B93D0", HEMDRAND = "#0D5C87", HOSE = "#24436E", HOSERAND = "#142A49", SCHUH = "#F4F6FA", SCHUHRAND = "#8C97AC", HAAR = "#4A2E1F";

  // Hals, Nacken, Schultern, Brust und Arme als eine durchgehende Form (erst alle Umrisse, dann alle Flächen): keine Naht am Gelenk.
  // Beim Drücken hebt sich die Schulter mit.
  const oberkoerper = (t, stange) => {
    const s = HUEFTE(t) - 165, hoch = weich((s - stange) / 180), teile = [];
    teile.push(new Path2D(`M${512 - 19} ${s - 62}L${512 + 19} ${s - 62}L${512 + 22} ${s - 34}L${512 + 62} ${s - 6}L${512 + 62} ${s + 46}L${512 - 62} ${s + 46}L${512 - 62} ${s - 6}L${512 - 22} ${s - 34}Z`));
    for (const v of [-1, 1]) {
      const sch = [512 + v * (74 - 8 * hoch), s + 4 - 16 * hoch], hand = [512 + v * 148, stange], ell = gelenk(sch, hand, 104, 98, -v);
      const l = Math.hypot(ell[0] - sch[0], ell[1] - sch[1]) || 1, ex = (ell[0] - sch[0]) / l, ey = (ell[1] - sch[1]) / l, ox = v * ey, oy = -v * ex; // oben liegende Seite des Oberarms
      const an = (u, o) => `${sch[0] + ex * u + ox * o} ${sch[1] + ey * u + oy * o}`;
      // Nackenmuskel läuft vom Hals auf die Oberseite des Arms, darunter die Achsel zur Brust
      teile.push(new Path2D(`M${512 + v * 18} ${s - 46 - 6 * hoch}Q${512 + v * 28} ${s - 26 - 14 * hoch} ${an(0, 22)}Q${an(20, 26)} ${an(46, 17)}L${an(44, -15)}Q${512 + v * 64} ${s + 24} ${512 + v * 58} ${s + 46}L512 ${s + 46}L512 ${s - 46}Z`));
      teile.push(muskel(sch, ell, v, [[0, 20, 17], [0.22, 23, 17], [0.55, 19, 19], [1, 14, 14]], 9), muskel(ell, hand, v, [[0, 14, 14], [0.28, 18, 17], [0.65, 13, 12], [1, 10, 10]], 3));
    }
    verbunden(teile, HAUT, HAUTRAND);
  };

  const figur = (t, stange) => {
    const h = HUEFTE(t), s = h - 165, beine = [-1, 1].map((v) => { const hf = [512 + v * 33, h], fuss = [512 + v * 86, 866]; return { v, hf, fuss, knie: gelenk(hf, fuss, 128, 127, v) }; });
    for (const { v, hf, fuss, knie } of beine) {
      verbunden([muskel(hf, knie, v, [[0, 30, 27], [0.3, 30, 28], [0.65, 24, 22], [1, 17, 16]]),
        muskel(knie, fuss, v, [[0, 17, 16], [0.3, 22, 18], [0.62, 17, 13], [1, 11, 10]])], HAUT, HAUTRAND);
      linie(`M${knie[0] - 8} ${knie[1] + 3}q8 7 16 0`, SCHATTEN, 4);
      const x = fuss[0];
      pfad(`M${x - v * 15} 858C${x - v * 20} 872 ${x - v * 20} 884 ${x - v * 12} 886L${x + v * 34} 886C${x + v * 46} 885 ${x + v * 44} 872 ${x + v * 30} 869C${x + v * 20} 866 ${x + v * 16} 860 ${x + v * 14} 854Q${x} 862 ${x - v * 15} 858Z`, SCHUH, SCHUHRAND);
      linie(`M${x - v * 14} 879L${x + v * 40} 879`, "#C3CBDA", 4);
    }
    // Hose: erst die Beine bis zur Mitte der Oberschenkel, dann der Bund
    verbunden(beine.map(({ v, hf, knie }) => muskel(hf, [misch(hf[0], knie[0], 0.6), misch(hf[1], knie[1], 0.6)], v, [[0, 33, 31], [0.5, 34, 31], [1, 29, 26]])), HOSE, HOSERAND);
    pfad(`M${512 - 50} ${h - 42}L${512 + 50} ${h - 42}C${512 + 62} ${h - 18} ${512 + 66} ${h + 4} ${512 + 62} ${h + 20}Q${512 + 30} ${h + 24} 512 ${h + 16}Q${512 - 30} ${h + 24} ${512 - 62} ${h + 20}C${512 - 66} ${h + 4} ${512 - 62} ${h - 18} ${512 - 50} ${h - 42}Z`, HOSE);
    linie(`M512 ${h - 6}L512 ${h + 14}`, HOSERAND, 4);
    oberkoerper(t, stange);
    // Trägerhemd über Brust und Armansatz
    pfad(`M${512 - 46} ${s - 25}Q${512 - 36} ${s - 30} ${512 - 25} ${s - 30}Q512 ${s + 8} ${512 + 25} ${s - 30}Q${512 + 36} ${s - 30} ${512 + 46} ${s - 25}C${512 + 46} ${s + 4} ${512 + 56} ${s + 24} ${512 + 70} ${s + 36}C${512 + 66} ${s + 70} ${512 + 48} ${s + 92} ${512 + 47} ${h - 40}Q512 ${h - 30} ${512 - 47} ${h - 40}C${512 - 48} ${s + 92} ${512 - 66} ${s + 70} ${512 - 70} ${s + 36}C${512 - 56} ${s + 24} ${512 - 46} ${s + 4} ${512 - 46} ${s - 25}Z`, HEMD, HEMDRAND);
    linie(`M${512 - 48} ${s + 50}Q${512 - 26} ${s + 62} ${512 - 4} ${s + 52}M${512 + 4} ${s + 52}Q${512 + 26} ${s + 62} ${512 + 48} ${s + 50}`, HEMDRAND, 3.5);
    linie(`M${512 - 45} ${h - 41}L${512 + 45} ${h - 41}`, HOSERAND, 9);
    // Kopf ohne Gesicht, wie in den Übungsvideos
    const k = s - 82;
    for (const v of [-1, 1]) { c.beginPath(); c.ellipse(512 + v * 32, k + 4, 7, 11, 0, 0, 7); zug(HAUT, HAUTRAND); }
    pfad(`M${512 - 31} ${k - 8}C${512 - 33} ${k + 20} ${512 - 18} ${k + 39} 512 ${k + 39}C${512 + 18} ${k + 39} ${512 + 33} ${k + 20} ${512 + 31} ${k - 8}C${512 + 30} ${k - 46} ${512 - 30} ${k - 46} ${512 - 31} ${k - 8}Z`, HAUT, HAUTRAND);
    pfad(`M${512 - 32} ${k + 2}C${512 - 40} ${k - 26} ${512 - 24} ${k - 45} ${512 - 4} ${k - 43}C${512 + 8} ${k - 50} ${512 + 40} ${k - 40} ${512 + 32} ${k + 2}L${512 + 27} ${k - 12}C${512 + 16} ${k - 24} ${512 - 2} ${k - 18} ${512 - 18} ${k - 24}Q${512 - 28} ${k - 14} ${512 - 32} ${k + 2}Z`, HAAR);
  };

  // Fäuste um die Stange
  const haende = (stange) => {
    for (const v of [-1, 1]) {
      const x = 512 + v * 148;
      rund(x - 19, stange - 21, 38, 40, 13, HAUTRAND); rund(x - 16, stange - 18, 32, 34, 11, HAUT);
      linie(`M${x - 8} ${stange - 16}v17M${x} ${stange - 16}v18M${x + 8} ${stange - 16}v17`, SCHATTEN, 3);
      linie(`M${x - v * 14} ${stange + 6}q${v * 10} 7 ${v * 22} 4`, HAUTRAND, 3.5);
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
  const groesse = () => { const d = dichte = Math.min(devicePixelRatio || 1, 3); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); ebene.width = cv.width; ebene.height = cv.height; c.setTransform(d, 0, 0, d, 0, 0); K = Math.min(W, H, 560) / 1000; };
  const male = (t) => {
    const u = weich((t - 1.14) / 0.66); // 0 = Übung, 1 = Logo
    c.fillStyle = GRUND; c.fillRect(0, 0, W, H); c.save();
    // Am Ende liegt die Mitte von Zeichen samt Schriftzug (y 228 bis 930) genau in der Bildschirmmitte
    c.translate(W / 2 - 512 * K, H / 2 - misch(530, 579, u) * K); c.scale(K, K);
    const h = HUEFTE(t), stange = h - 165 + HEBEN(t);
    const da = 1 - weich((t - 1.08) / 0.32);
    // Figur erst deckend auf eine eigene Fläche, damit beim Ausblenden nichts durchscheint
    const blende = (zeichne) => { if (da >= 1) { zeichne(); return; } e.setTransform(1, 0, 0, 1, 0, 0); e.clearRect(0, 0, ebene.width, ebene.height); e.setTransform(c.getTransform()); const haupt = c; c = e; zeichne(); c = haupt;
      c.save(); c.setTransform(1, 0, 0, 1, 0, (1 - da) * 60 * K * dichte); c.globalAlpha = da; c.drawImage(ebene, 0, 0); c.restore(); };
    buch(weich((t - 1.34) / 0.5), weich((t - 1.54) / 0.4), weich((t - 1.64) / 0.4));
    // Die Fäuste liegen vor der Stange
    if (da > 0) blende(() => { c.fillStyle = "#16233F"; c.beginPath(); c.ellipse(512, 886, 190, 14, 0, 0, 7); c.fill(); figur(t, stange); });
    hantel(misch(stange, 476, u), misch(0.74, 1, u), 250 * (1 - u));
    if (da > 0) blende(() => haende(stange));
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
