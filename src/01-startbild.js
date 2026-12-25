/* ---------- Startanimation (ab 3.176, Fabian: „sowas will ich jetzt für kraftbuch noch haben“) ----------
   Reißen von der Seite, die Langhantel wird zur Hantel im Logo, dahinter schlägt das Buch auf. Rund 2,5 Sekunden.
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
  // Weiche Kurve durch [Zeit, Wert, Wert, …]; an Umkehrpunkten steht sie kurz still, damit nichts überschwingt
  const kurve = (K) => (t) => {
    const n = K.length; if (t <= K[0][0]) return K[0].slice(1); if (t >= K[n - 1][0]) return K[n - 1].slice(1);
    let i = 0; while (t > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], d = b[0] - a[0], u = (t - a[0]) / d, u2 = u * u, u3 = u2 * u;
    return a.slice(1).map((wert, j) => {
      const m = (k) => { if (k <= 0 || k >= n - 1) return 0; const l = K[k][j + 1] - K[k - 1][j + 1], r = K[k + 1][j + 1] - K[k][j + 1]; return l * r <= 0 ? 0 : (l + r) / (K[k + 1][0] - K[k - 1][0]); };
      return (2 * u3 - 3 * u2 + 1) * wert + (u3 - 2 * u2 + u) * d * m(i) + (3 * u2 - 2 * u3) * b[j + 1] + (u3 - u2) * d * m(i + 1);
    });
  };
  // ---- Figur in der Machart von Sideout (Fabian: „genauso, in derselben Art“): schlichte einfarbige Silhouette, die Haltung macht die Wirkung.
  // Reißen: Hantel vom Boden in einem Zug über den Kopf. Festes Skelett im Raum (x = Blickrichtung, y = nach unten, z = zum Betrachter),
  // Knie und Ellbogen werden aus festen Knochenlängen berechnet. Boden bei y = 0.
  // [Zeit, Hüfte x, Hüfte y, Rumpfneigung in Grad, Hantel x, Hantel y]
  const HALTUNG = kurve([[0, -40, -70, 55, 3, -28], [0.07, -40, -70, 55, 3, -28], [0.36, -36, -91, 49, 3, -56], [0.52, -18, -105, 28, 7, -87], [0.66, 1, -126, -5, 11, -128], [0.78, -6, -112, 2, 10, -184], [0.9, -20, -88, 13, 0, -231], [1, -24, -80, 16, -2, -225], [1.13, -14, -98, 9, -1, -243], [1.3, -3, -115, 2, 0, -263], [1.6, -3, -115, 2, 0, -263]]);
  // [Zeit, Knöchel x, Knöchel y, Fußwinkel, Fußabstand zur Mitte]
  const FUSS = kurve([[0, -8, -7, 92, 15], [0.52, -8, -7, 92, 15], [0.66, -4, -19, 56, 15], [0.77, -7, -14, 80, 19], [0.86, -9, -7, 92, 23], [1.6, -9, -7, 92, 23]]);
  const RAD = Math.PI / 180, plus = (p, q, f = 1) => p.map((v, i) => v + q[i] * f), laenge = (p) => Math.hypot(...p);
  // Gelenk zwischen a und b mit festen Knochen; „hin“ ist die Richtung, in die es sich beugt
  const gelenk = (a, b, l1, l2, hin) => {
    const v = plus(b, a, -1), d = laenge(v), e = v.map((x) => x / d), m = Math.min(d, l1 + l2 - 0.3), lang = (l1 * l1 + m * m - l2 * l2) / (2 * m);
    const s = hin[0] * e[0] + hin[1] * e[1] + hin[2] * e[2], q = plus(hin, e, -s), n = laenge(q) || 1;
    return plus(plus(a, e, lang), q, Math.sqrt(Math.max(0, l1 * l1 - lang * lang)) / n);
  };
  // Glied als sich verjüngende Form zwischen zwei Kreisen
  const glied = (p, r, q, s) => { r *= 0.93; s *= 0.93; const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, a = Math.atan2(q[1] - p[1], q[0] - p[0]), w = Math.PI / 2 - Math.asin(Math.max(-1, Math.min(1, (r - s) / d))); c.moveTo(p[0] + Math.cos(a + w) * r, p[1] + Math.sin(a + w) * r); c.arc(p[0], p[1], r, a + w, a - w + 2 * Math.PI); c.arc(q[0], q[1], s, a - w, a + w); c.closePath(); };
  const teil = (farbe, zeichne, rand) => { c.beginPath(); zeichne(); if (rand) { c.strokeStyle = GRUND; c.lineWidth = 3.4; c.lineJoin = "round"; c.stroke(); } c.fillStyle = farbe; c.fill(); };
  const HELL = "#27B8E6", MATT = "#14506F", GRIFF = 42;
  // Zeichnet die Figur; blick = Drehung der Kamera (0 = genau von der Seite, 90° = von vorn). Die Hantel liegt zwischen hinten und vorn.
  const figur = (t, blick, hinten, vorne) => {
    const [hx, hy, neig, bx, by] = HALTUNG(t), [fx, fy, fw, fz] = FUSS(t), C = Math.cos(blick), Z = Math.sin(blick), w = neig * RAD;
    const sicht = ([x, y, z]) => [x * C + z * Z, y], auf = (a, q = 0, z = 0) => [hx + Math.sin(w) * a + Math.cos(w) * q, hy - Math.cos(w) * a + Math.sin(w) * q, z];
    const hoch = weich((-by - 130) / 90); // Schultern gehen über Kopf mit nach oben
    const arm = (v, farbe, rand) => {
      const s = auf(64 + 5 * hoch, 0, v * 17), hand = [bx, by, v * GRIFF], e = gelenk(s, hand, 43, 41, [-1, 0, v]), g = plus(e, plus(hand, e, -1), 0.86);
      const [S, E, G, B] = [s, e, g, hand].map(sicht); teil(farbe, () => { glied(S, 10, E, 6.5); glied(E, 7, G, 4); glied(G, 4.5, B, 5); }, rand);
    };
    const bein = (v, farbe, rand) => {
      const h = [hx, hy + 2, v * 8], a = [fx, fy, v * fz], k = gelenk(h, a, 56, 54, [1, -0.2, v * 0.45]), wade = plus(plus(k, plus(a, k, -1), 0.3), [-2, 0, 0]);
      const zeh = [a[0] + Math.sin(fw * RAD) * 15, a[1] + Math.cos(fw * RAD) * 15, a[2] + v * 4], [Hf, Kn, Wa, An, Ze] = [h, k, wade, a, zeh].map(sicht);
      teil(farbe, () => { glied(Hf, 15, Kn, 8.5); glied(Kn, 8.5, Wa, 10); glied(Wa, 10, An, 4.5); glied(An, 7, Ze, 5); }, rand);
    };
    hinten(); arm(-1, MATT); bein(-1, MATT);
    const [H, taille, brust, schulter, hals] = [auf(0), auf(24, -neig * 0.05), auf(50, neig * 0.04), auf(64), auf(75, 1)].map(sicht), kw = (184 - neig * 0.45 - 24 * hoch) * RAD, kopf = [hals[0] + Math.sin(kw) * 19 * C, hals[1] + Math.cos(kw) * 19];
    teil(HELL, () => { glied(H, 14.5, taille, 12.5); glied(taille, 12.5, brust, 16.5); glied(brust, 16.5, schulter, 12.5); glied(schulter, 8, hals, 6.5); c.moveTo(kopf[0] + 15.5, kopf[1]); c.arc(kopf[0], kopf[1], 15.5, 0, 7); });
    bein(1, HELL, true); arm(1, HELL, true); vorne();
  };

  const form = (farbe, d) => { c.fillStyle = farbe; c.fill(new Path2D(d)); };
  const streifen = (x, y, w, h, farbe) => { c.fillStyle = farbe; c.fillRect(x, y, w, h); };
  const mischfarbe = (a, b, u) => "#" + [1, 3, 5].map((i) => Math.round(misch(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), u)).toString(16).padStart(2, "0")).join("");
  // Hantel wie im Logo. weit = zusätzlicher Abstand der Scheiben (als Langhantel), blick = Drehung: 0 = genau von der Seite (runde Scheiben),
  // 90° = wie im Logo. Teil: -1 = hintere Hälfte samt Stange, 1 = vordere Hälfte
  const hantel = (x, y, groesse, weit, blick, welche) => {
    const C = Math.max(0, Math.cos(blick)), Z = Math.sin(blick);
    c.save(); c.translate(x, y); c.scale(groesse, groesse);
    // Von der Seite einfarbig wie die Figur (hintere Hälfte gedämpft), von vorn mit dem Glanz des Logos
    const flach = weich(C * 1.25), ton = (f, v) => mischfarbe(f, v < 0 ? "#0F3D58" : "#27B8E6", flach), rand = mischfarbe(RAND, GRUND, flach);
    const verlauf = (h, v) => { const g = c.createLinearGradient(0, -h, 0, h); [[0, "#00C8F5"], [0.22, "#8BE8FE"], [0.45, "#0CA3D2"], [0.75, "#1A75AC"], [1, "#165080"]].forEach(([p, f]) => g.addColorStop(p, ton(f, v))); return g; };
    // Scheibe von m - d/2 bis m + d/2 auf der Stange, Halbmesser h, Kantenrundung r
    const scheibe = (m, d, h, r, farbe) => {
      const rx = h * C + r * Z, ry = h - (h - r) * (1 - Math.sqrt(C)), b = h * C + d / 2 * Z, mx = m * Z;
      c.fillStyle = farbe; c.beginPath();
      [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].forEach(([sx, sy, a]) => c.ellipse(mx + sx * (b - Math.min(rx, b)), sy * (h - ry), Math.min(rx, b), ry, 0, a * RAD, (a + 90) * RAD));
      c.closePath(); c.fill();
    };
    const stange = (von, bis) => {
      const a = von * Z, b = (bis - von) * Z; if (b < 1) return;
      const g = c.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, ton("#1A8ABF", 1)); g.addColorStop(1, ton("#165080", 1));
      c.save(); c.scale(1, 1 - 0.5 * klemm(weit / 380)); streifen(a, -26, b, 52, rand); streifen(a, -20, b, 39, g); streifen(a, -15, b, 9, ton("#8BE8FE", 1)); c.restore();
    };
    const seite = (v) => {
      // [Mitte, Dicke, halbe Höhe, Rundung] erst der dunkle Rand, dann die Fläche; außen nach innen
      const teile = [[212, 50, 36, 18, 211, 20, 21, 5, 30], [170, 78, 93, 34, 180, 36, 78, 18, 78], [114, 94, 126, 44, 131, 48, 108, 22, 108]];
      if (v > 0 && C > 0.001) teile.reverse(); // vorn liegt außen oben
      for (const [m, d, h, r, m2, d2, h2, r2, l] of teile) { scheibe(v * (m + weit), d, h, r, rand); scheibe(v * (m2 + weit), d2, h2, r2, verlauf(l, v)); }
    };
    if (welche < 0) { seite(-1); stange(-92 - weit, 92 + weit); } else { stange(GRIFF / 0.224 + 12, 92 + weit); seite(1); }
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
  const MASS = 2.5, BODEN = 886; // Figur in Bühnenmaßen
  const male = (t) => {
    const u = weich((t - 1.24) / 0.66), blick = (18 + 72 * u) * RAD; // u: 0 = Übung, 1 = Logo
    c.fillStyle = GRUND; c.fillRect(0, 0, W, H); c.save();
    // Am Ende liegt die Mitte von Zeichen samt Schriftzug (y 228 bis 930) genau in der Bildschirmmitte
    c.translate(W / 2 - 512 * K, H / 2 - misch(560, 579, u) * K); c.scale(K, K);
    const [, , , bx, by] = HALTUNG(t), da = 1 - weich((t - 1.27) / 0.34);
    // Die Kamera beginnt nah an der Figur und fährt mit dem Zug zurück; am Ende fährt sie auf die Hantel zu, bis sie im Logo liegt
    const nah = misch(1.34, 1, weich((t - 0.3) / 0.75)), mass = MASS * nah, boden = misch(BODEN - 60, BODEN, (1.34 - nah) / 0.34);
    const x = misch(512 + bx * mass * Math.cos(blick), 512, u), y = misch(boden + by * mass, 476, u), g = misch(0.224 * mass, 1, u);
    buch(weich((t - 1.46) / 0.5), weich((t - 1.64) / 0.4), weich((t - 1.74) / 0.4));
    const teilHantel = (w) => hantel(x, y, g, 380 * (1 - u), blick, w);
    // Figur erst deckend auf eine eigene Fläche, damit beim Ausblenden nichts durchscheint. Sie bleibt dabei fest an der Hantel.
    if (da > 0) {
      e.setTransform(1, 0, 0, 1, 0, 0); e.clearRect(0, 0, ebene.width, ebene.height); e.setTransform(c.getTransform()); c = e;
      const m = g / 0.224, stand = c.getTransform(), drin = (w) => () => { c.save(); c.setTransform(stand); teilHantel(w); c.restore(); };
      c.translate(x - bx * m * Math.cos(blick), y - by * m); c.scale(m, m);
      c.fillStyle = "#1B2C4C"; c.fillRect(-1500, 0, 3000, 2);
      figur(t, blick, drin(-1), drin(1)); c = haupt;
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = da; c.drawImage(ebene, 0, 0); c.restore();
    }
    if (da < 1) { teilHantel(-1); teilHantel(1); }
    const n = weich((t - 1.76) / 0.42);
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
  const takt = (z) => { if (weg) return; if (davor !== null) t += Math.min(0.034, (z - davor) / 1000); davor = z; male(t); t < 2.5 ? requestAnimationFrame(takt) : ende(); };
  o.addEventListener("click", (e) => { e.stopPropagation(); ende(); }); addEventListener("keydown", ende); addEventListener("resize", neu);
  neu();
  if (test && window.__kb_intro === "halt") { window.__kb_bild = (x) => { t = x; male(x); }; return; } // Einzelbilder prüfen
  requestAnimationFrame(takt); setTimeout(ende, 5000);
})();
