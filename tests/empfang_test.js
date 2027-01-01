// Im Gym ohne oder mit totem Netz (ab 3.228): kalt öffnen, Video und Bild ohne Netz, Update bei schwachem Netz und mitten im Training.
// Mit echtem Service Worker und eigenem Server; nichts geht nach außen. Aufruf: node tests/empfang_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.mp4': 'video/mp4' };
let modus = 'ok', ersatz = {}; // ok | tot (Verbindung bricht ab) | haengt (verbunden, liefert nichts) | nurVersion (Netz fällt nach der Update-Suche weg)
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  if (modus === 'tot' || (modus === 'nurVersion' && f !== '/version.json')) return q.socket.destroy(); if (modus === 'haengt') return;
  const p = path.join(WURZEL, f), kopf = { 'content-type': TYP[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' };
  if (ersatz[f] != null) { r.writeHead(200, kopf); return r.end(ersatz[f]); }
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, kopf); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; };
const warte = async (p, f, ms = 8000) => { try { await p.waitForFunction(f, null, { timeout: ms }); return true; } catch (e) { return false; } };
(async () => {
  await new Promise((r) => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/';
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost', '--no-proxy-server'] });
  const neu = async () => { modus = 'ok'; ersatz = {}; const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'de-DE' });
    await ctx.addInitScript(() => { window.__kb_intro = true; }); const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.fehler = []; p.on('pageerror', (e) => p.fehler.push(e.message));
    await p.goto(URL_); await p.evaluate(() => navigator.serviceWorker.ready); await warte(p, () => !!navigator.serviceWorker.controller && !!window.__kb.FB.auth); return [ctx, p]; };
  const kalt = async (p, m) => { modus = m; await p.context().setOffline(m === 'tot'); await p.reload({ waitUntil: 'commit' }); await p.waitForSelector('[data-k=tab-training], main.im-training'); };
  const training = (p) => p.evaluate(() => { const K = window.__kb; K.starteTraining(null); K.S.aktiv.uebungen.push({ u: 'latziehen', ziel: 8, saetze: [{ kg: 50, wdh: 8, art: 'n', ok: true }] }); K.sichern(); K.zeige('training'); });
  const neueVersion = () => { const html = fs.readFileSync(path.join(WURZEL, 'index.html'), 'utf8').replace(/const VERSION = "[^"]+"/, 'const VERSION = "99.0.0"');
    ersatz = { '/index.html': html, '/version.json': '{"version":"99.0.0"}', '/sw.js': fs.readFileSync(path.join(WURZEL, 'sw.js'), 'utf8').replace(/"kraftbuch-[0-9a-f]{10}"/, '"kraftbuch-neu"') }; };

  // 1. Kalt öffnen: ohne Netz und mit totem WLAN stehen App und Anmeldung aus dem Speicher da
  for (const [m, name] of [['tot', 'ohne Netz'], ['haengt', 'totes WLAN']]) {
    const [ctx, p] = await neu(); await training(p); await kalt(p, m);
    ok(await warte(p, () => !!window.__kb.S.aktiv && window.__kb.S.aktiv.uebungen.length === 1), name + ': App offen, laufendes Training da');
    ok(await warte(p, () => !!window.__kb.FB.auth), name + ': Anmeldung lädt aus dem Speicher');
    ok(!p.fehler.length, name + ': kein Programmfehler ' + p.fehler[0]); await ctx.close();
  }
  // 2. Video und großes Bild, die nie geladen waren
  { const [ctx, p] = await neu(); for (let i = 0; i < 120 && !(await p.evaluate(() => Promise.all(['beinpresse', 'dips'].map((n) => caches.match('abb/' + n + '-k.webp', { ignoreSearch: true }))).then((x) => x.every(Boolean)))); i++) await p.waitForTimeout(500); await kalt(p, 'tot');
    await p.evaluate(() => window.__kb.zeige('uebung', { id: 'latziehen' }));
    ok(await warte(p, () => { const v = document.querySelector('[data-k=clip] video'); return v && v.poster && /Netz/.test(v.closest("figure").textContent); }), 'Video ohne Netz: Standbild und Hinweis statt leerer Fläche');
    const id = await p.evaluate(() => window.__kb.zeige && ['butterfly-maschine', 'seitheben', 'beinpresse', 'kniebeuge-lh', 'rudern-kabel', 'dips'].find((i) => { window.__kb.zeige('uebung', { id: i }); return !!document.querySelector('[data-k=clip] img'); }));
    const da = !!id && await warte(p, () => { const i = document.querySelectorAll('[data-k=clip] img'); return i.length === 1 && i[0].naturalWidth > 0; });
    ok(da, 'Großes Bild ohne Netz: kleines Bild statt kaputter Bilder (' + id + ')'); await ctx.close(); }
  // 3. Neue Version, aber das Netz bricht nach der Update-Suche weg: nichts wird geleert, die App öffnet weiter
  { const [ctx, p] = await neu(); await training(p); neueVersion(); modus = 'nurVersion';
    await p.evaluate(() => window.__kb.updatePruefen('knopf'));
    ok(await warte(p, () => /Netz reicht gerade nicht/.test(document.querySelector('#app').innerText), 35000), 'Update bei weggebrochenem Netz: Meldung statt Neuladen');
    await kalt(p, 'tot');
    ok(await warte(p, () => !!window.__kb.S.aktiv && !!window.__kb.FB.auth), 'danach ohne Netz: App, Training und Anmeldung noch da'); await ctx.close(); }
  // 4. Neue Version mitten im Training: Herunterziehen lädt nicht neu, der Knopf holt sie
  { const [ctx, p] = await neu(); await training(p); neueVersion();
    await p.evaluate(async () => { window.__alt = 1; await window.__kb.updatePruefen(true); });
    ok(await p.evaluate(() => window.__alt === 1 && window.__kb.S.neueVersion === '99.0.0' && !!window.__kb.S.aktiv), 'Herunterziehen im Training: kein Neuladen, neue Version gemerkt');
    await p.evaluate(() => { window.__kb.updateLaden(); });
    ok(await warte(p, () => !window.__alt && !!window.__kb && window.__kb.VERSION === '99.0.0', 30000), 'Knopf „Version laden“ bringt die neue Version');
    ok(await warte(p, () => !!window.__kb.S.aktiv && window.__kb.S.aktiv.uebungen[0].saetze[0].ok), 'Training und Haken sind noch da');
    await kalt(p, 'tot'); ok(await warte(p, () => window.__kb.VERSION === '99.0.0' && !!window.__kb.FB.auth), 'die neue Version geht auch ohne Netz auf'); await ctx.close(); }
  // 5. Update aus einer Version vor 3.228: die leerte beim Update den ganzen Seitenspeicher (ab 3.233 wird nachgeholt)
  { const [ctx, p] = await neu(); await training(p); neueVersion();
    await p.evaluate(async () => { window.__alt = 1; const r = await navigator.serviceWorker.getRegistration(); await r.update(); for (const k of await caches.keys()) if (k.startsWith('kraftbuch-') && k !== 'kraftbuch-bilder-1') await caches.delete(k); location.reload(); });
    await warte(p, () => !window.__alt && !!window.__kb, 30000);
    let da = false; for (let i = 0; i < 40 && !da; i++) { await p.waitForTimeout(250); da = await p.evaluate(async () => !!(await caches.match('./')) && (await caches.keys()).includes('kraftbuch-neu')); }
    ok(da, 'nach geleertem Speicher: die Seite liegt wieder darin');
    await p.waitForTimeout(1000); await kalt(p, 'tot'); ok(await warte(p, () => !!window.__kb.S.aktiv && !!window.__kb.FB.auth), 'danach ohne Netz: App, Training und Anmeldung da'); await ctx.close(); }
  // 6. Netz wieder da: sofort abgleichen
  { const [ctx, p] = await neu();
    const stand = await p.evaluate(() => { const K = window.__kb; K.S.nutzer = { uid: 'x', getIdToken: async () => '' }; K.S.sync = 'fehler'; window.dispatchEvent(new Event('online')); return K.S.sync; });
    ok(stand === 'laeuft', 'Netz wieder da: gleicht sofort ab (' + stand + ')'); await ctx.close(); }
  console.log(schlecht ? schlecht + ' FEHLER' : 'alles gut'); await b.close(); server.closeAllConnections(); server.close(); process.exit(schlecht ? 1 : 0);
})();
