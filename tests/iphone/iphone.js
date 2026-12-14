// iPhone-Prüfstrecke: öffnet eine App in der Safari-Engine (Playwright WebKit) so, wie sie auf Fabians iPhone aussieht,
// klickt die Hauptseiten durch, legt Bildschirmfotos für Claude ab und prüft das Layout automatisch.
// Einrichten (einmal pro Container): bash tests/iphone/einrichten.sh. Benutzt wird die Datei von den Rundgängen der Apps.
//
// Was „wie auf dem iPhone“ heißt:
//  - WebKit (Safari-Engine) mit iPhone-Kennung, Touch, 3-fach-Bildschirm (Fotos mit 2-fach, damit sie klein bleiben)
//  - App-Modus wie vom Home-Bildschirm (navigator.standalone, display-mode: standalone), 393 × 852 Punkte
//  - Safe-Area: env(safe-area-inset-*) wird durch die echten Werte ersetzt (oben 59 Dynamic Island, unten 34 Home-Leiste),
//    die Fotos zeigen Uhrzeit, Dynamic Island und Home-Leiste darüber
//  - Schrift: SF Pro gibt es unter Linux nicht, Inter ist ähnlich (eher etwas breiter, also strenger)
//  - Hell und dunkel, iPhone SE und Pro Max als weitere Größen
const fs = require('fs'), path = require('path');
const { webkit, chromium, devices } = require('playwright');

const GERAETE = {
  iphone15: { name: 'iPhone 15', breite: 393, hoehe: 852, oben: 59, unten: 34, ua: devices['iPhone 15'].userAgent },
  se: { name: 'iPhone SE', breite: 375, hoehe: 667, oben: 20, unten: 0, ua: devices['iPhone SE'].userAgent },
  promax: { name: 'iPhone 15 Pro Max', breite: 430, hoehe: 932, oben: 59, unten: 34, ua: devices['iPhone 15 Pro Max'].userAgent },
};
const SCHRIFT_DIR = '/usr/share/fonts/opentype/inter/';
const GEWICHTE = [[100, 'Thin'], [200, 'ExtraLight'], [300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold'], [800, 'ExtraBold'], [900, 'Black']];
function schriftCss() {
  if (!fs.existsSync(SCHRIFT_DIR + 'Inter-Regular.otf')) return '';
  const r = [];
  for (const [fam, datei] of [['SF Pro Text', 'Inter'], ['SF Pro', 'Inter'], ['BlinkMacSystemFont', 'Inter'], ['system-ui', 'Inter'], ['Helvetica Neue', 'Inter'], ['SF Pro Display', 'InterDisplay']])
    for (const [w, n] of GEWICHTE) r.push(`@font-face{font-family:"${fam}";font-weight:${w};src:url(https://iphone-schrift.test/${datei}-${n}.otf)}`);
  return r.join('');
}
function safeAreaErsetzen(text, g) {
  const w = { top: g.oben, bottom: g.unten, left: 0, right: 0 };
  return text.replace(/env\(\s*safe-area-inset-(top|bottom|left|right)\s*(?:,(?:[^()]|\([^()]*\))*)?\)/g, (_, s) => w[s] + 'px');
}

// Öffnet ein iPhone. o: { geraet: 'iphone15', schema: 'dark'|'light', modus: 'app'|'safari', dpr: 2, engine: 'webkit'|'chromium' }
async function iphoneOeffnen(o = {}) {
  const g = GERAETE[o.geraet || 'iphone15'], app = (o.modus || 'app') === 'app';
  const engine = o.engine === 'chromium' ? chromium : webkit;
  const browser = o.browser || await engine.launch();
  const hoehe = app ? g.hoehe : g.hoehe - 193; // Safari mit Adressleiste unten: ~ 659 Punkte sichtbar
  const ctx = await browser.newContext({
    viewport: { width: g.breite, height: hoehe }, screen: { width: g.breite, height: g.hoehe }, deviceScaleFactor: o.dpr || 2,
    isMobile: true, hasTouch: true, userAgent: g.ua, colorScheme: o.schema || 'dark',
    locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  const s = app ? g : { ...g, oben: 0, unten: 0 };
  const css = schriftCss();
  await ctx.route('https://iphone-schrift.test/*', (r) => {
    const f = SCHRIFT_DIR + path.basename(new URL(r.request().url()).pathname);
    return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: 'font/otf' }) : r.fulfill({ status: 404 });
  });
  // HTML, CSS und Skripte: Safe-Area-Werte einsetzen, Schrift ergänzen
  // Nur die getestete Seite selbst; fremde Dienste (Firebase, Google) bleiben aus, damit der Rundgang offline gleich läuft
  if (o.nurLokal !== false) await ctx.route((u) => !/^(localhost|127\.0\.0\.1)$/.test(u.hostname) && !u.hostname.endsWith('.test') && /^https?:$/.test(u.protocol), (r) => r.abort());
  await ctx.route((u) => /^(localhost|127\.0\.0\.1)$/.test(u.hostname), async (r) => {
    const typ = r.request().resourceType();
    if (!['document', 'stylesheet', 'script'].includes(typ)) return r.fallback();
    let antw; try { antw = await r.fetch(); } catch { return r.fallback(); }
    const ct = antw.headers()['content-type'] || '';
    if (!/html|css|javascript/.test(ct)) return r.fulfill({ response: antw });
    let body = safeAreaErsetzen(await antw.text(), s);
    if (typ === 'document' && css) body = body.replace(/<head[^>]*>/i, (m) => m + '<style id="iphone-schrift">' + css + '</style>');
    return r.fulfill({ response: antw, body });
  });
  await ctx.addInitScript(([app, s]) => {
    window.__iphone = { oben: s.oben, unten: s.unten, app };
    if (app) {
      try { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true }); } catch {}
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } } : mm(q));
    }
    // Safe-Area auch für Stile, die das Skript selbst setzt (style="…env(…)")
    const echt = CSSStyleDeclaration.prototype.setProperty;
    const ers = (v) => (typeof v === 'string' ? v.replace(/env\(\s*safe-area-inset-(top|bottom|left|right)\s*(?:,[^)]*)?\)/g, (_, x) => ({ top: s.oben, bottom: s.unten }[x] || 0) + 'px') : v);
    CSSStyleDeclaration.prototype.setProperty = function (k, v, p) { return echt.call(this, k, ers(v), p); };
  }, [app, s]);
  const page = await ctx.newPage();
  const fehler = [];
  page.on('pageerror', (e) => fehler.push('Skriptfehler: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource|access control|cancelled|WebKitBlobResource/i.test(m.text())) fehler.push('Konsole: ' + m.text().slice(0, 200)); });
  page.on('response', (r) => { if (r.status() >= 500) fehler.push('Server ' + r.status() + ': ' + r.url()); });
  return { browser, ctx, page, geraet: s, fehler, schliessen: async () => { await ctx.close(); if (!o.browser) await browser.close(); } };
}

// ---------- Prüfungen (laufen im Browser) ----------
// o: { oben, unten, akzent: ['#2A62D8', …] erlaubte Akzentfarben (zusätzlich zu Grau), farbeErlaubt: CSS-Selektor für Ausnahmen,
//      ignorieren: CSS-Selektor, minAbstand: 8, tipp: 44 }
function pruefenImBrowser(o) {
  const V = { w: innerWidth, h: innerHeight }, funde = [], TOL = 1.5;
  const ign = (el) => o.ignorieren && el.closest(o.ignorieren);
  const st = (el) => getComputedStyle(el);
  const sichtbar = (el) => {
    if (!el.getClientRects().length) return false;
    if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
    const s = st(el); return s.visibility !== 'hidden' && s.display !== 'none';
  };
  const name = (el) => {
    const k = el.closest('[data-k]'), t = (el.innerText || el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return (k ? '[' + k.dataset.k + '] ' : '') + el.tagName.toLowerCase() + cls + (t ? ' „' + t + '“' : '');
  };
  const box = (r) => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  const fund = (art, schwere, text, el, r) => funde.push({ art, schwere, text, wo: el ? name(el) : '', box: r ? box(r) : el ? box(el.getBoundingClientRect()) : null });
  const farbe = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) { const n = String(c).match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?/); return n ? [n[1] * 255, n[2] * 255, n[3] * 255, n[4] == null ? 1 : +n[4]] : null; } const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] == null ? 1 : p[3]]; };
  const hex = (c) => '#' + c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase();
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const kontrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const mische = (oben, unten) => { const a = oben[3]; return [oben[0] * a + unten[0] * (1 - a), oben[1] * a + unten[1] * (1 - a), oben[2] * a + unten[2] * (1 - a), 1]; };
  const hsl = (c) => { const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; return [h, s, l]; };
  const istFest = (el) => { for (let p = el; p && p !== document.documentElement; p = p.parentElement) { const s = st(p).position; if (s === 'fixed' || s === 'sticky') return p; } return null; };
  const istKasten = (s) => (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none' && farbe(s.borderTopColor)?.[3] > 0.05) || (farbe(s.backgroundColor)?.[3] > 0.05) || s.backgroundImage !== 'none';
  const interaktiv = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=checkbox], [role=switch], summary, label[for]';
  const texte = [];
  const gang = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? 1 : 2) });
  for (let n = gang.nextNode(); n; n = gang.nextNode()) {
    const el = n.parentElement;
    if (!el || el.closest('script, style, noscript, template, option, svg, #iphone-rahmen') || ign(el) || !sichtbar(el)) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    const rs = [...rg.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (rs.length) texte.push({ n, el, rs });
  }
  const modal = [...document.querySelectorAll('body *')].find((el) => { const s = st(el); if (s.position !== 'fixed' || !sichtbar(el)) return false; const r = el.getBoundingClientRect(); const c = farbe(s.backgroundColor); return r.width * r.height > V.w * V.h * 0.6 && c && c[3] > 0.25 && +s.zIndex > 0 && s.pointerEvents !== 'none'; });

  // 1) Seite breiter als der Bildschirm (seitliches Wackeln in Safari)
  if (document.documentElement.scrollWidth > V.w + 1) fund('breite', 'fehler', 'Seite ist ' + document.documentElement.scrollWidth + ' statt ' + V.w + ' Punkte breit (wackelt seitlich)');

  // 2) Text ragt aus dem Bildschirm oder aus seinem Kasten, wird abgeschnitten
  const scrollt = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(st(p).overflowX) && p.scrollWidth > p.clientWidth + 1) return true; return false; };
  const kastenVon = (el) => { if (scrollt(el)) return { p: null, scroll: true }; for (let p = el; p && p !== document.body; p = p.parentElement) { const s = st(p); if (istKasten(s) || /hidden|clip/.test(s.overflowX)) return { p, scroll: false }; } return null; };
  // Kasten, den man auch sieht: Rand oder Hintergrund, der sich vom Untergrund abhebt
  const grundFarbe = (el) => { let g = matchMedia('(prefers-color-scheme: dark)').matches ? [0, 0, 0, 1] : [255, 255, 255, 1]; const eb = []; for (let p = el; p; p = p.parentElement) { const c = farbe(st(p).backgroundColor); if (c && c[3] > 0) { eb.push(c); if (c[3] >= 0.99) break; } } for (const c of eb.reverse()) g = mische(c, g); return g; };
  const sichtbarerKasten = (el) => { const s = st(el); if (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none' && (farbe(s.borderTopColor) || [0, 0, 0, 0])[3] > 0.1) return true; if (s.backgroundImage !== 'none') return true; if (!el.parentElement) return false; const a = grundFarbe(el), b = grundFarbe(el.parentElement); return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 12; };
  for (const { el, rs } of texte) {
    const L = Math.min(...rs.map((r) => r.left)), R = Math.max(...rs.map((r) => r.right)), O = Math.min(...rs.map((r) => r.top)), U = Math.max(...rs.map((r) => r.bottom));
    const k = kastenVon(el); if (k && k.scroll) continue;
    if (L < -TOL || R > V.w + TOL) { fund('ueberlauf', 'fehler', 'Text ragt aus dem Bildschirm', el); continue; }
    if (k) { const b = k.p.getBoundingClientRect(); if (L < b.left - TOL || R > b.right + TOL || O < b.top - TOL || U > b.bottom + TOL) fund('ueberlauf', 'fehler', 'Text ragt aus seinem Kasten ' + name(k.p).split(' „')[0], el); }
    const s = st(el);
    if (s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) fund('ueberlauf', 'warnung', 'Text mit … gekürzt', el);
    else if (/hidden|clip/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 2 && s.webkitLineClamp === 'none') fund('ueberlauf', 'warnung', 'Text unten abgeschnitten', el);
  }

  // 3) Zahl und Einheit auf zwei Zeilen („1 h“ / „04 min“, „80“ / „kg“)
  const EINHEIT = /\d+(?:[.,]\d+)?\s(?:h\s\d+\s?min|h|min|Min\.?|Std\.?|s|Sek\.?|kg|g|kcal|Wdh\.?|%|km|m|cm|×\s?\d+|Tage?|Wochen?|Sätze?|Uhr)(?![\wäöüß])/g;
  for (const { n, el, rs } of texte) {
    if (rs.length < 2) continue;
    let m; EINHEIT.lastIndex = 0;
    while ((m = EINHEIT.exec(n.nodeValue))) {
      const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
      const zr = [...rg.getClientRects()].filter((r) => r.width > 0.5);
      if (zr.length > 1 && new Set(zr.map((r) => Math.round(r.top / 4))).size > 1) fund('umbruch', 'warnung', 'Zeilenumbruch mitten in „' + m[0] + '“ (geschütztes Leerzeichen nehmen)', el, zr[0]);
    }
  }

  // 4) Feste Leisten (Reiter, KI-Knopf, Kopf) verdecken Inhalt, den man auch durch Scrollen nicht freibekommt
  const fest = [...document.querySelectorAll('body *')].filter((el) => {
    const s = st(el); if (!(s.position === 'fixed' || s.position === 'sticky') || !sichtbar(el) || s.pointerEvents === 'none' && !istKasten(s) || el === modal || el.id === 'iphone-rahmen') return false;
    if (modal && !modal.contains(el) && !(+s.zIndex > +st(modal).zIndex)) return false;
    const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.width * r.height < V.w * V.h * 0.5 && (istKasten(s) || el.querySelector('svg, img') || el.innerText.trim());
  }).filter((el, i, a) => !a.some((b) => b !== el && b.contains(el)));
  const maxScroll = Math.max(0, document.scrollingElement.scrollHeight - V.h), sy = scrollY;
  const kandidaten = [...document.querySelectorAll(interaktiv)].filter((el) => sichtbar(el) && !istFest(el) && !ign(el) && (!modal || modal.contains(el)));
  for (const el of kandidaten) {
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const docY = r.top + sy, hoch = Math.min(r.height, 44);
    // freie Bereiche im Bildschirm (ohne feste Leisten, die das Element seitlich überdecken)
    const bloecke = fest.map((f) => f.getBoundingClientRect()).filter((b) => b.right > r.left + 4 && b.left < r.right - 4).map((b) => [Math.max(0, b.top), Math.min(V.h, b.bottom)]).sort((a, b) => a[0] - b[0]);
    const frei = []; let ab = o.oben || 0;
    for (const [t, u] of bloecke) { if (t > ab) frei.push([ab, t]); ab = Math.max(ab, u); }
    if (ab < V.h - (o.unten || 0)) frei.push([ab, V.h - (o.unten || 0)]);
    const erreichbar = frei.some(([a, b]) => b - a >= hoch && Math.max(0, docY + hoch - b) <= Math.min(maxScroll, docY - a));
    if (!erreichbar) { const ueber = fest.find((f) => { const b = f.getBoundingClientRect(); return b.right > r.left && b.left < r.right; }); fund('verdeckt', 'fehler', 'Bedienelement ist nie ganz frei (verdeckt von ' + (ueber ? name(ueber).split(' „')[0] : 'Statusleiste/Home-Leiste') + ')', el); }
  }
  // 4b) in genau diesem Bildschirm: Bedienelemente teils unter einem schwebenden Knopf (Hinweis fürs Foto)
  //     Leisten am oberen/unteren Rand (Reiter, Kopf) sind normal; gemeldet werden schwebende Knöpfe und Tafeln mitten im Bild (Pause, Hinweise)
  for (const f of fest) {
    const b = f.getBoundingClientRect(); if (b.top <= 1 || b.bottom >= V.h - 1) continue;
    const tafel = b.width > V.w * 0.5;
    for (const el of kandidaten) { const r = el.getBoundingClientRect(); const x = Math.min(r.right, b.right) - Math.max(r.left, b.left), y = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
      if (x > 4 && y > 4 && r.bottom > 0 && r.top < V.h) fund('verdeckt', tafel ? 'warnung' : 'hinweis', 'liegt in diesem Bild teils unter ' + name(f).split(' „')[0] + (tafel ? ' (man muss erst scrollen, um es zu erreichen)' : ' (scrollbar)'), el); }
  }

  // 5) Safe-Area: feste Leisten mit Inhalt unter Uhrzeit/Dynamic Island oder auf der Home-Leiste
  if (o.oben || o.unten) {
    for (const f of fest) for (const el of [f, ...f.querySelectorAll('*')]) {
      if (!sichtbar(el) || (el.children.length && !el.matches(interaktiv + ', svg, img'))) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= V.h) continue;
      if (r.top < o.oben - 1) fund('safearea', 'fehler', 'liegt unter Uhrzeit/Dynamic Island (oben ' + o.oben + ' pt frei lassen)', el);
      else if (o.unten && r.bottom > V.h - o.unten + 1) fund('safearea', 'fehler', 'liegt auf der Home-Leiste (unten ' + o.unten + ' pt frei lassen)', el);
    }
    if (sy < 2) for (const { el, rs } of texte) { if (istFest(el)) continue; if (rs.some((r) => r.top < o.oben - 1 && r.bottom > 0)) fund('safearea', 'fehler', 'Text beginnt unter Uhrzeit/Dynamic Island', el); }
  }

  // 6) Abstände: Kästen (Karten, Knöpfe, Felder) übereinander mit zu wenig Luft oder überlappend; Text zu nah am Kastenrand
  const MIN = o.minAbstand || 8;
  const kaesten = [...document.querySelectorAll('body *')].filter((el) => { if (ign(el) || !sichtbar(el) || istFest(el) || el.closest('svg')) return false; const s = st(el); if (!istKasten(s) || s.position === 'absolute' || !sichtbarerKasten(el)) return false; const r = el.getBoundingClientRect(); return r.width >= 24 && r.height >= 16 && r.width < V.w * 1.01; });
  const gesehen = new Set();
  for (const el of kaesten) {
    const par = el.parentElement; if (!par || gesehen.has(par)) continue; gesehen.add(par);
    const kinder = [...par.children].filter((c) => kaesten.includes(c));
    for (let i = 0; i < kinder.length; i++) {
      const a = kinder[i].getBoundingClientRect(); let unten = null, rechts = null;
      for (let j = 0; j < kinder.length; j++) {
        if (i === j) continue; const b = kinder[j].getBoundingClientRect();
        const xUeber = Math.min(a.right, b.right) - Math.max(a.left, b.left), yUeber = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (j > i && xUeber > 2 && yUeber > 2) { fund('ueberlappung', 'fehler', 'überlappt mit ' + name(kinder[j]), kinder[i]); continue; }
        if (xUeber > 8 && b.top >= a.bottom - 1 && (!unten || b.top - a.bottom < unten.gap)) unten = { gap: Math.max(0, b.top - a.bottom), el: kinder[j] };
        if (yUeber > 8 && b.left >= a.right - 1 && (!rechts || b.left - a.right < rechts.gap)) rechts = { gap: Math.max(0, b.left - a.right), el: kinder[j] };
      }
      const gross = a.height >= 32 && a.width >= 120, min = gross ? MIN : 4; // Karten und breite Knöpfe 8 pt, Chips und Kalendertage 4 pt
      if (unten && unten.gap < min - 0.5) fund('abstand', 'warnung', 'nur ' + Math.round(unten.gap) + ' pt Abstand nach unten (mind. ' + min + ') zu ' + name(unten.el), kinder[i]);
      if (rechts && rechts.gap < 4 - 0.5) fund('abstand', 'warnung', 'nur ' + Math.round(rechts.gap) + ' pt Abstand seitlich (mind. 4) zu ' + name(rechts.el), kinder[i]);
    }
  }
  for (const { el, rs } of texte) {
    let k = null; for (let p = el; p && p !== document.body; p = p.parentElement) { if (p === el && !el.matches(interaktiv)) continue; const s = st(p); if (istKasten(s) && sichtbarerKasten(p)) { k = { p }; break; } }
    if (!k) continue;
    const s = st(k.p), b = k.p.getBoundingClientRect(); if (b.height > V.h || b.width < 30 || parseFloat(s.borderRadius) === 0 && !el.closest(interaktiv)) continue;
    const L = Math.min(...rs.map((r) => r.left)) - b.left, R = b.right - Math.max(...rs.map((r) => r.right)), O = Math.min(...rs.map((r) => r.top)) - b.top, U = b.bottom - Math.max(...rs.map((r) => r.bottom));
    const minInnen = Math.min(L, R), knapp = b.height < 30 ? 4 : 6;
    if (minInnen < knapp && minInnen > -1 && b.width > 40) fund('abstand', 'warnung', 'Text nur ' + Math.max(0, Math.round(minInnen)) + ' pt vom Rand von ' + name(k.p).split(' „')[0], el);
    else if (Math.min(O, U) < 2 && Math.min(O, U) > -1 && b.height >= 30) fund('abstand', 'hinweis', 'Text klebt oben/unten am Rand von ' + name(k.p).split(' „')[0], el);
  }

  // 7) Kontrast (WCAG AA: 4,5 : 1, große Schrift 3 : 1); Hintergrund aus allen halbdurchsichtigen Ebenen gemischt
  const grundVon = (el) => {
    const ebenen = [];
    for (let p = el; p; p = p.parentElement) { const s = st(p); if (s.backgroundImage !== 'none' && !/^url/.test(s.backgroundImage) && p !== document.documentElement && p !== document.body) return null; const c = farbe(s.backgroundColor); if (c && c[3] > 0) { ebenen.push(c); if (c[3] >= 0.99) break; } }
    let g = matchMedia('(prefers-color-scheme: dark)').matches ? [0, 0, 0, 1] : [255, 255, 255, 1];
    for (const c of ebenen.reverse()) g = mische(c, g); return g;
  };
  const kGesehen = new Set();
  for (const { el } of texte) {
    if (kGesehen.has(el) || el.closest(':disabled, [aria-disabled=true]')) continue; kGesehen.add(el);
    const s = st(el), c = farbe(s.color); if (!c || c[3] < 0.05) continue;
    let deck = 1; for (let p = el; p; p = p.parentElement) deck *= +st(p).opacity; if (deck < 0.2) continue;
    const g = grundVon(el); if (!g) continue;
    const vorne = mische([c[0], c[1], c[2], c[3] * deck], g), k = kontrast(vorne, g);
    const gross = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
    if (k < (gross ? 3 : 4.5)) fund('kontrast', k < (gross ? 2 : 3) ? 'fehler' : 'warnung', 'Kontrast ' + k.toFixed(2).replace('.', ',') + ' : 1 (mind. ' + (gross ? '3' : '4,5') + ') ' + hex(vorne) + ' auf ' + hex(g), el);
  }

  // 8) Farben: alle kräftigen Farben sammeln; nicht erlaubte Akzentfarben melden
  const erlaubt = (o.akzent || []).map((x) => { const c = x.replace('#', ''); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16), 1]; });
  const palette = {};
  const merk = (c, el, wofuer) => {
    if (!c || c[3] < 0.3) return; const [h, s, l] = hsl(c); if (s < 0.35 || l < 0.18 || l > 0.88) return;
    const key = hex(c); (palette[key] = palette[key] || { farbe: key, zahl: 0, wo: [], hsl: [Math.round(h), Math.round(s * 100), Math.round(l * 100)] }).zahl++;
    if (palette[key].wo.length < 3) palette[key].wo.push(wofuer + ' ' + name(el).slice(0, 60));
    const ok = !erlaubt.length || erlaubt.some((e) => { const d = Math.abs(hsl(e)[0] - h); return Math.min(d, 360 - d) <= (o.farbToleranz || 18); }) || (o.farbeErlaubt && el.closest(o.farbeErlaubt));
    if (!ok) palette[key].fremd = true;
  };
  for (const el of document.querySelectorAll('body *')) {
    if (ign(el) || el.closest('#iphone-rahmen, img, video, canvas') || !sichtbar(el)) continue; const s = st(el), r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > V.h * 3) continue;
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) merk(farbe(s.color), el, 'Text');
    if (r.width * r.height > 30) merk(farbe(s.backgroundColor), el, 'Fläche');
    for (const seite of ['Top', 'Left']) if (parseFloat(s['border' + seite + 'Width']) >= 2 && s['border' + seite + 'Style'] !== 'none') merk(farbe(s['border' + seite + 'Color']), el, 'Rand');
    if (el instanceof SVGElement && el.tagName !== 'svg') { merk(farbe(s.fill), el, 'Symbol'); merk(farbe(s.stroke), el, 'Symbol'); }
  }
  const pal = Object.values(palette).sort((a, b) => b.zahl - a.zahl);
  for (const p of pal.filter((p) => p.fremd)) funde.push({ art: 'farbe', schwere: 'warnung', text: 'Farbe ' + p.farbe + ' (Ton ' + p.hsl[0] + '°) weicht vom Akzent ab, ' + p.zahl + '× benutzt', wo: p.wo.join(' · '), box: null });

  // 9) Tippflächen (Apple: mind. 44 × 44 pt); Links mitten im Fließtext zählen nicht
  const klein = {};
  for (const el of document.querySelectorAll(interaktiv)) {
    if (ign(el) || !sichtbar(el) || (modal && !modal.contains(el))) continue;
    if (el.matches('a') && el.parentElement && /^(P|LI|SPAN|SMALL)$/.test(el.parentElement.tagName) && el.parentElement.textContent.trim().length > el.textContent.trim().length + 10) continue;
    if (el.matches('input[type=checkbox], input[type=radio]') && el.closest('label')) continue;
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const m = Math.min(r.width, r.height); if (m >= (o.tipp || 44) - 0.5) continue;
    const key = name(el).replace(/ „.*$/, '').replace(/-\d+/g, '-n');
    (klein[key] = klein[key] || { el, r, zahl: 0, min: m }).zahl++; klein[key].min = Math.min(klein[key].min, m);
  }
  for (const [key, k] of Object.entries(klein)) fund('tippflaeche', k.min < 30 ? 'warnung' : 'hinweis', 'Tippfläche ' + Math.round(k.r.width) + ' × ' + Math.round(k.r.height) + ' pt (mind. 44)' + (k.zahl > 1 ? ', ' + k.zahl + ' gleiche' : ''), k.el, k.r);

  // 10) Safari zoomt beim Antippen in Felder mit Schrift unter 16 px
  const vp = (document.querySelector('meta[name=viewport]') || {}).content || '';
  if (!/maximum-scale\s*=\s*1(\.0)?\b|user-scalable\s*=\s*(no|0)/.test(vp))
    for (const el of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]):not([type=button]):not([type=submit]):not([type=file]), textarea, select'))
      if (sichtbar(el) && !ign(el) && parseFloat(st(el).fontSize) < 16) fund('zoom', 'fehler', 'Feld mit ' + parseFloat(st(el).fontSize) + ' px Schrift: Safari zoomt beim Antippen hinein (mind. 16 px)', el);

  // 11) sehr kleine Schrift
  for (const { el } of texte) if (parseFloat(st(el).fontSize) < 11) fund('schrift', 'hinweis', 'Schrift nur ' + parseFloat(st(el).fontSize) + ' px', el);

  // doppelte Meldungen zusammenfassen
  const seen = new Set();
  return { funde: funde.filter((f) => { const k = f.art + f.text + f.wo; if (seen.has(k)) return false; seen.add(k); return true; }), palette: pal.slice(0, 12), scrollHoehe: document.scrollingElement.scrollHeight };
}

// ---------- Fotos mit iPhone-Rahmen ----------
function rahmenEinbauen([oben, unten, dunkel, markierungen]) {
  document.getElementById('iphone-rahmen')?.remove();
  const d = document.createElement('div'); d.id = 'iphone-rahmen';
  d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;font:600 17px Inter,system-ui,sans-serif;color:' + (dunkel ? '#fff' : '#000');
  if (oben >= 40) d.innerHTML = '<div style="position:absolute;top:18px;left:0;width:33%;text-align:center">9:41</div>'
    + '<div style="position:absolute;top:11px;left:50%;transform:translateX(-50%);width:126px;height:37px;border-radius:20px;background:#000"></div>'
    + '<div style="position:absolute;top:21px;right:22px;display:flex;gap:6px;align-items:center"><span style="font-size:13px">5G</span><span style="width:25px;height:12px;border:1.5px solid currentColor;border-radius:4px;opacity:.9;position:relative"><span style="position:absolute;inset:1.5px;background:currentColor;border-radius:1.5px"></span></span></div>';
  else if (oben > 0) d.innerHTML = '<div style="position:absolute;top:2px;left:0;right:0;text-align:center;font-size:13px">9:41</div>';
  if (unten) d.innerHTML += '<div style="position:absolute;bottom:8px;left:50%;transform:translateX(-50%);width:134px;height:5px;border-radius:3px;background:currentColor"></div>';
  (markierungen || []).forEach((m, i) => { d.innerHTML += '<div style="position:absolute;left:' + (m.x - 2) + 'px;top:' + (m.y - 2) + 'px;width:' + (m.w + 4) + 'px;height:' + (m.h + 4) + 'px;border:2px solid ' + (m.schwere === 'fehler' ? '#FF2D55' : m.schwere === 'warnung' ? '#FF9500' : '#AF52DE') + ';border-radius:4px"><span style="position:absolute;left:-2px;top:-16px;font:700 11px/14px system-ui;background:#FF2D55;color:#fff;padding:0 3px;border-radius:3px">' + (i + 1) + '</span></div>'; });
  document.documentElement.append(d);
}
async function foto(page, datei, g, schema, markierungen) {
  await page.evaluate(rahmenEinbauen, [g.oben, g.unten, schema === 'dark', markierungen]);
  await page.screenshot({ path: datei });
  await page.evaluate(() => document.getElementById('iphone-rahmen')?.remove());
}

// ---------- Rundgang ----------
// app: { name, url, vor(page, g) Daten laden, seiten: [{ name, gehe: async (page) => {...}, scroll: true }], akzent: { dark: [...], light: [...] }, farbeErlaubt, ignorieren }
// Kommandozeile: --hell --dunkel --geraet se|iphone15|promax|alle --seite name --aus ordner --safari --bilder N --streng (Warnungen zählen als Fehler) --chromium
async function rundgang(app) {
  const arg = process.argv.slice(2), hat = (x) => arg.includes(x), wert = (x, d) => { const i = arg.indexOf(x); return i >= 0 ? arg[i + 1] : d; };
  const aus = path.resolve(wert('--aus', path.join(process.cwd(), 'iphone-bilder')));
  fs.rmSync(aus, { recursive: true, force: true }); fs.mkdirSync(aus, { recursive: true });
  const schemata = hat('--hell') && !hat('--dunkel') ? ['light'] : hat('--dunkel') && !hat('--hell') ? ['dark'] : ['dark', 'light'];
  const g0 = wert('--geraet', 'iphone15'), geraete = g0 === 'alle' ? Object.keys(GERAETE) : g0.split(',');
  const nurSeite = wert('--seite', null), maxBilder = +wert('--bilder', 3), engine = hat('--chromium') ? 'chromium' : 'webkit';
  const browser = await (engine === 'chromium' ? chromium : webkit).launch();
  const alle = [], md = ['# iPhone-Prüfung ' + app.name, '', 'Stand ' + new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' }) + ' · Engine ' + engine + ' ' + browser.version() + ' · Modus ' + (hat('--safari') ? 'Safari-Tab' : 'Home-Bildschirm-App'), ''];
  let fehlerZahl = 0, warnZahl = 0;
  for (const ger of geraete) for (const schema of schemata) {
    const ip = await iphoneOeffnen({ browser, geraet: ger, schema, modus: hat('--safari') ? 'safari' : 'app', engine });
    const { page, geraet: g } = ip;
    await page.goto(app.url, { waitUntil: 'load' });
    if (app.vor) await app.vor(page, g);
    for (const seite of app.seiten) {
      if (nurSeite && !nurSeite.split(',').includes(seite.name)) continue;
      const kennung = seite.name + '-' + ger + '-' + (schema === 'dark' ? 'dunkel' : 'hell');
      const vorher = ip.fehler.length;
      try { await seite.gehe(page, g); } catch (e) { ip.fehler.push('Rundgang-Schritt fehlgeschlagen: ' + e.message.split('\n')[0]); }
      await page.waitForTimeout(seite.warten || 250);
      await page.evaluate(() => document.scrollingElement.scrollTo(0, 0)); await page.waitForTimeout(80);
      const opt = { oben: g.oben, unten: g.unten, akzent: (app.akzent || {})[schema], farbeErlaubt: app.farbeErlaubt, ignorieren: app.ignorieren, minAbstand: app.minAbstand };
      const erg = await page.evaluate(pruefenImBrowser, opt);
      const funde = erg.funde.concat(ip.fehler.slice(vorher).map((t) => ({ art: 'konsole', schwere: 'fehler', text: t, wo: '', box: null })));
      // Fotos: Bildschirm für Bildschirm wie beim Scrollen auf dem iPhone
      const bilder = [];
      const schritt = g.hoehe - g.oben - g.unten - 120; const n = seite.scroll === false ? 1 : Math.min(maxBilder, Math.ceil((erg.scrollHoehe - (await page.evaluate(() => innerHeight))) / schritt) + 1);
      for (let i = 0; i < n; i++) {
        await page.evaluate((y) => document.scrollingElement.scrollTo(0, y), i * schritt); await page.waitForTimeout(60);
        let mark = [];
        if (i > 0) { const e2 = await page.evaluate(pruefenImBrowser, opt); for (const f of e2.funde) if (!funde.some((x) => x.art === f.art && x.text === f.text && x.wo === f.wo)) funde.push(f); mark = e2.funde; }
        else mark = erg.funde;
        const datei = path.join(aus, kennung + (n > 1 ? '-' + (i + 1) : '') + '.png'); await foto(page, datei, g, schema); bilder.push(path.basename(datei));
        const vh = await page.evaluate(() => innerHeight), ms = mark.filter((f) => f.box && f.schwere !== 'hinweis' && f.box.y + f.box.h > 0 && f.box.y < vh);
        if (ms.length) { const dm = datei.replace(/\.png$/, '-markiert.png'); await foto(page, dm, g, schema, ms.slice(0, 30).map((f) => ({ ...f.box, schwere: f.schwere }))); bilder.push(path.basename(dm)); }
      }
      await page.evaluate(() => document.scrollingElement.scrollTo(0, 0));
      const f = funde.filter((x) => x.schwere === 'fehler').length, w = funde.filter((x) => x.schwere === 'warnung').length; fehlerZahl += f; warnZahl += w;
      alle.push({ seite: seite.name, geraet: ger, schema, bilder, funde, palette: erg.palette });
      console.log((f ? 'FEHLER ' : w ? 'warn   ' : 'ok     ') + kennung + ': ' + f + ' Fehler, ' + w + ' Warnungen, ' + (funde.length - f - w) + ' Hinweise');
      md.push('## ' + seite.name + ' · ' + GERAETE[ger].name + ' · ' + (schema === 'dark' ? 'dunkel' : 'hell'), '', 'Bilder: ' + bilder.map((b) => '`' + b + '`').join(', '), '');
      const sort = { fehler: 0, warnung: 1, hinweis: 2 };
      const wichtig = funde.filter((x) => x.schwere !== 'hinweis').sort((a, b) => sort[a.schwere] - sort[b.schwere]);
      for (const x of wichtig.slice(0, 40)) md.push('- **' + x.schwere + '** (' + x.art + ') ' + x.text + (x.wo ? ' — ' + x.wo : ''));
      if (wichtig.length > 40) md.push('- … und ' + (wichtig.length - 40) + ' weitere (siehe bericht.json)');
      const hw = {}; for (const x of funde.filter((x) => x.schwere === 'hinweis')) (hw[x.art] = hw[x.art] || []).push(x);
      for (const [art, l] of Object.entries(hw)) md.push('- Hinweise (' + art + '): ' + l.length + '×, z. B. ' + l.slice(0, 3).map((x) => x.text + ' — ' + x.wo.slice(0, 50)).join('; '));
      if (erg.palette.length) md.push('', 'Kräftige Farben: ' + erg.palette.map((p) => p.farbe + '×' + p.zahl + (p.fremd ? ' ⚠' : '')).join(', '));
      md.push('');
    }
    await ip.schliessen();
  }
  await browser.close();
  md.splice(3, 0, '**' + fehlerZahl + ' Fehler, ' + warnZahl + ' Warnungen.** Bilder mit `-markiert` zeigen die Funde (rot Fehler, orange Warnung, Nummer = Reihenfolge im Bild).', '');
  fs.writeFileSync(path.join(aus, 'bericht.md'), md.join('\n'));
  fs.writeFileSync(path.join(aus, 'bericht.json'), JSON.stringify(alle, null, 1));
  console.log('\n' + fehlerZahl + ' Fehler, ' + warnZahl + ' Warnungen. Bericht: ' + path.join(aus, 'bericht.md'));
  process.exitCode = fehlerZahl || (hat('--streng') && warnZahl) ? 1 : 0;
  return alle;
}

// kleiner Dateiserver für gebaute Websites
function server(wurzel, port) {
  const http = require('http');
  const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
  const s = http.createServer((q, r) => {
    let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
    const p = path.join(wurzel, f);
    if (!p.startsWith(wurzel) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
  });
  return new Promise((ok) => s.listen(port, () => ok(s)));
}

module.exports = { GERAETE, iphoneOeffnen, pruefenImBrowser, foto, rundgang, server, safeAreaErsetzen };
