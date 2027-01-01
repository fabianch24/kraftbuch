// Ankommen über einen Link (ab 3.225): Vorschau-Seiten für geteilte Links, Suchmaschinen-Dateien, Hinweis in App-Browsern, Anleitung zum Home-Bildschirm.
// Nur erfundene Daten. Aufruf: node tests/ankommen_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch(), basis = 'http://localhost:' + server.address().port + '/';
  const lies = (f) => fs.readFileSync(path.join(WURZEL, f), 'utf-8');
  const index = lies('index.html');
  for (const f of ['index.html', 'einladung.html', 'teilen.html']) { const s = lies(f); ok(['og:title', 'og:description', 'og:image'].every((x) => s.includes(x)), f + ': Vorschau-Angaben'); }
  ok(/name="robots" content="noindex"/.test(lies('einladung.html')) && /noindex/.test(lies('teilen.html')) && !/noindex/.test(index), 'Einladung und geteilter Plan nicht in Suchmaschinen, Startseite schon');
  ok(lies('robots.txt').includes('sitemap.xml') && lies('sitemap.xml').includes('ueber-en.html') && !/einladung|teilen/.test(lies('sitemap.xml')) && fs.statSync(path.join(WURZEL, 'vorschau.jpg')).size < 300000, 'robots, sitemap, Vorschaubild unter 300 KB');
  const oeffne = async (ua, ziel, o = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'de-DE', serviceWorkers: 'block', userAgent: ua });
    await ctx.addInitScript(() => { window.__kb_test = true; });
    const p = await ctx.newPage(), fehler = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(basis + ziel); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
    return { p, ctx, fehler };
  };
  let { p, ctx, fehler } = await oeffne(IOS, '');
  await p.tap(k('einstieg-handy')); ok(await p.isVisible(k('handy-karte')) && !(await p.$(k('fremd-browser'))), 'iPhone in Safari: Karte „aufs Handy“, kein Hinweis zum Browser');
  await p.tap(k('handy-zeigen')); ok(/Zum Home-Bildschirm/.test(await p.textContent(k('handy-seite'))), 'Anleitung für iPhone');
  await p.evaluate(() => { window.__kb.S.dialog = null; window.__kb.zeige('training'); }); await p.tap(k('einstieg-handy')); await p.tap(k('handy-weg')); ok(!(await p.$(k('handy-karte'))), '„Nicht jetzt“ blendet die Karte aus');
  const plan = await p.evaluate(async () => { const K = window.__kb; return K.teilenLink(K.teilPaket('v', 'Push', [K.S.db.vorlagen['start-push']])); });
  ok(plan.startsWith(basis + 'teilen.html#teilen='), 'geteilte Vorlage läuft über teilen.html');
  ok(!fehler.length, 'keine Programmfehler ' + fehler.join(' ')); await ctx.close();
  ({ p, ctx, fehler } = await oeffne(IOS + ' Instagram 350.0.0', plan.slice(basis.length)));
  await p.waitForSelector(k('geteilt-inhalt'));
  ok(new URL(p.url()).pathname === '/' && /Instagram/.test(await p.textContent('#app ' + k('fremd-browser'))), 'Link im Instagram-Browser: Plan erscheint, Hinweis auf Safari');
  ok(!(await p.$(k('handy-karte'))), 'dort keine Home-Bildschirm-Karte');
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__kopiert = t; } } }); });
  await p.tap('.dialog-hg ' + k('fremd-kopieren')); ok((await p.evaluate(() => window.__kopiert)) === plan, 'kopierter Link enthält den Plan'); await ctx.close();
  ({ p, ctx, fehler } = await oeffne(IOS + ' Instagram 350.0.0', 'einladung.html#freund-abcDEF1234567-abcdefgh23456789'));
  await p.waitForSelector(k('fremd-browser'));
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__kopiert = t; } } }); });
  await p.tap(k('fremd-kopieren')); ok(/#freund-abcDEF1234567-abcdefgh23456789$/.test(await p.evaluate(() => window.__kopiert)), 'Einladung im Instagram-Browser: Code bleibt im kopierten Link');
  ok(!fehler.length, 'keine Programmfehler ' + fehler.join(' ')); await ctx.close();
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Alle Prüfungen bestanden'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error('FEHLER', e.message); process.exit(1); });
