// Designs zur Auswahl (ab 3.261): wählen, neu laden, Startseite und Training in jedem Design hell und dunkel, Farbe je Design, nichts zu breit.
// Nur erfundene Daten. Aufruf: node tests/design_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
const DESIGNS = ['klassisch', 'edel', 'kraft', 'stimmung'], SCHRIFT = { edel: 'Schibsted Grotesk', kraft: 'Sofia Sans', stimmung: 'Outfit' };
async function seite(b, breite, modus) {
  const ctx = await b.newContext({ viewport: { width: breite, height: 800 }, isMobile: breite < 1000, hasTouch: true, locale: 'de-DE', serviceWorkers: 'block', colorScheme: modus });
  await ctx.addInitScript(() => { window.__kb_test = true; });
  const p = await ctx.newPage(); p.fehler = []; p.fremd = []; p.schriften = []; p.setDefaultTimeout(8000); p.on('pageerror', (e) => p.fehler.push(e.message));
  p.on('request', (r) => { if (/fonts\.g/.test(r.url())) p.fremd.push(r.url()); if (/\.woff2/.test(r.url())) p.schriften.push(r.url()); });
  await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForFunction(() => window.__kb && window.__kb.zeige);
  await p.evaluate(() => { const K = window.__kb, S = K.S; Object.assign(S.db.einst, { kiOk: 1, regelnOk: 1, reserve: false, neuGesehen: '3.261' });
    const ue = ['bankdruecken', 'latziehen', 'kniebeugen'].map((u) => ({ u, saetze: 3, ziel: 8, bis: 12 }));
    S.db.vorlagen.a = { id: 'a', name: 'Ganzkörper A', t: 1, plan: 'p', uebungen: ue }; S.db.vorlagen.b = { id: 'b', name: 'Oberkörper mit einem langen Namen', t: 1, plan: 'p', uebungen: ue };
    S.db.plan = { id: 'p', name: 'Plan', t: 1, tage: ['a', 'b'], naechster: 0 };
    for (let i = 1; i < 5; i++) { const start = Date.now() - i * 2 * 864e5; S.db.trainings['t' + i] = { id: 't' + i, t: 1, name: 'Probe', start, ende: start + 36e5, uebungen: ue.map((x) => ({ u: x.u, saetze: [0, 1, 2].map(() => ({ kg: 40, wdh: 9, ok: true })) })) }; }
    for (let i = 0; i < 4; i++) S.db.trainings['h' + i] = { ...S.db.trainings.t1, id: 'h' + i, start: Date.now() - 6e4 - i * 1e3, ende: Date.now() - 3e4 }; // Wochenziel immer erreicht: bis 3.269 lag der Ring dann über der ganzen Startseite (Klasse „voll“ doppelt vergeben)
    K.zeige('mehr', { teil: 'aussehen' }); });
  return p;
}
const zuBreit = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
(async () => {
  await new Promise((r) => server.listen(0, r)); const b = await chromium.launch();
  await Promise.all([[320, 'dark'], [390, 'light'], [834, 'dark'], [1280, 'light']].map(async ([breite, modus]) => {
    const p = await seite(b, breite, modus), wo = breite + ' px ' + modus + ': ', titel = [];
    ok(await p.getAttribute(k('design-klassisch'), 'aria-pressed') === 'true' && !(await p.evaluate(() => document.documentElement.dataset.design)), wo + 'ohne Wahl gilt das klassische Design');
    for (const d of DESIGNS) {
      await p.evaluate(() => { window.__kb.S.aktiv = window.__kb.S.timer = window.__kb.S.dialog = null; window.__kb.zeige('mehr', { teil: 'aussehen' }); });
      await p.click(k('design-' + d)); const breit = [await zuBreit(p)];
      ok(await p.getAttribute(k('design-' + d), 'aria-pressed') === 'true' && await p.locator('.farb-wahl [aria-pressed="true"]').count() === 1, wo + d + ': gewählt, genau eine Farbe markiert');
      await p.waitForTimeout(150); await p.evaluate(() => window.__kb.zeige('training')); await p.waitForSelector(k('naechstes-start'));
      { const r = await p.evaluate(() => { const e = document.querySelector('.ziel-ring'), q = e && e.getBoundingClientRect(); return e ? [e.classList.contains('geschafft'), Math.round(q.width)] : null; }); if (d === 'klassisch' || r) ok(r && r[0] && r[1] < 120, wo + d + ': Wochenziel erreicht, der Ring bleibt klein ' + JSON.stringify(r)); }
      if (SCHRIFT[d]) { await p.evaluate(() => document.fonts.ready); ok((await p.evaluate(() => getComputedStyle(document.body).fontFamily)).includes(SCHRIFT[d]) && await p.evaluate((s) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === s && f.status === 'loaded'), SCHRIFT[d]), wo + d + ': eigene Schrift ist geladen'); }
      for (const x of ['naechstes', 'plan-ansehen', 'naechstes-wann', 'wochenziel', 'start-leer']) if (await p.locator(k(x)).count() !== 1) ok(false, wo + d + ': ' + x + ' fehlt oder ist doppelt');
      titel.push(await p.evaluate(() => getComputedStyle(document.querySelector('[data-k="naechstes-start"]')).borderRadius + getComputedStyle(document.body).fontFamily)); breit.push(await zuBreit(p));
      await p.click(k('naechstes-start')); await p.waitForSelector(k('ok-0-0')); await p.click(k('ok-0-0')); await p.waitForSelector(k('timer') + ',' + k('voll'));
      ok(await p.locator('.uebung.dran').count() === (d === 'klassisch' ? 0 : 1) && await p.locator('.satz.dran').count() === (d === 'klassisch' ? 0 : 1), wo + d + ': Training läuft, die nächste Übung ist hervorgehoben'); breit.push(await zuBreit(p));
      ok(breit.every((x) => x <= 0), wo + d + ': nichts ist zu breit ' + breit);
    }
    ok(new Set(titel).size === 4, wo + 'die vier unterscheiden sich in Schrift und Form'); ok(!p.fehler.length, wo + 'keine Programmfehler ' + p.fehler.join()); ok(!p.fremd.length, wo + 'keine Schrift von Google');
    await p.context().close();
  }));
  const p = await seite(b, 390, 'dark'); ok(!p.schriften.length || p.schriften.length <= 6, 'Vorschau lädt nur die eigenen Schriften');
  await p.click(k('design-edel')); await p.click(k('farbe-pink')); await p.click(k('design-klassisch')); const E = () => p.evaluate(() => ({ e: window.__kb.S.db.einst, f: document.documentElement.dataset.farbe || '' }));
  let x = await E(); ok(x.e.farbe_edel === 'pink' && !x.f, 'Farbe gilt nur für das Design, in dem sie gewählt wurde'); await p.click(k('design-edel')); x = await E(); ok(x.f === 'pink', 'und ist beim Zurückwechseln wieder da');
  await p.click(k('farbe-original')); x = await E(); ok(!x.f, '„Original“ bringt die Farbe des Entwurfs zurück');
  await p.click(k('modus-hell')); ok(await p.evaluate(() => !('dunkel' in document.documentElement.dataset) && getComputedStyle(document.documentElement).getPropertyValue('--papier').trim() === '#F6F2E9'), 'fest auf Hell gestellt ist das Design hell, auch wenn das Handy dunkel ist');
  await p.waitForTimeout(700); await p.reload(); await p.waitForFunction(() => window.__kb && document.documentElement.dataset.design); ok(await p.evaluate(() => document.documentElement.dataset.design) === 'edel', 'nach dem Neuladen bleibt das Design');
  // ab 3.266: iOS zeichnet bis 34 Punkte unter der Statusleiste (62) weich, dort darf am Seitenanfang nichts stehen
  const oben = () => p.evaluate(() => { let y = 999, was = ''; const w = document.createTreeWalker(document.querySelector('.dialog, .voll') || document.querySelector('#app'), NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const t = w.currentNode; if (!t.data.trim() || !t.parentElement.checkVisibility() || t.parentElement.closest('.nur-vorlesen, .ansage')) continue; const r = document.createRange(); r.selectNodeContents(t); const q = r.getBoundingClientRect(); if (q.width > 2 && q.height > 2 && q.bottom > 0 && q.top < y) { y = q.top; was = t.data.trim().slice(0, 30); } } return [Math.round(y), was]; });
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34 } });
  for (const d of DESIGNS) { const zuHoch = []; await p.evaluate((d) => { const S = window.__kb.S; S.db.einst.design = d; S.aktiv = S.timer = S.dialog = null; }, d);
    for (const [v, o] of [['training'], ['fortschritt'], ['fortschritt', { teil: 'verlauf' }], ['feed'], ['uebungen'], ['uebung', { id: 'bankdruecken' }], ['profil'], ['mehr'], ['mehr', { teil: 'anzeige' }], ['studien'], ['essen'], ['laufen'], ['mobility'], ['plan'], ['vorlage', { id: 'a' }]]) {
      await p.evaluate(([v, o]) => { window.__kb.zeige(v, o || {}); scrollTo(0, 0); }, [v, o]); await p.waitForTimeout(260); const [y, was] = await oben(); if (y < 96) zuHoch.push(v + (o ? JSON.stringify(o) : '') + ' ' + y + ' ' + was); }
    await p.evaluate(() => window.__kb.zeige('training')); await p.click(k('naechstes-start')); await p.waitForSelector(k('ok-0-0')); await p.evaluate(() => scrollTo(0, 400)); await p.waitForTimeout(150);
    const kopf = await p.evaluate(() => Math.round(document.querySelector('.training-kopf ' + '[data-k="beenden"]').getBoundingClientRect().top)); if (kopf < 96) zuHoch.push('Kopf im Training ' + kopf);
    await p.click(k('uebung-dazu')); await p.waitForTimeout(500); const [y, was] = await oben(); if (y < 96) zuHoch.push('Fenster ' + y + ' ' + was);
    ok(!zuHoch.length, d + ': oben steht nichts im verwischten Bereich ' + zuHoch.join(', ')); }
  // Schalter wie am iPhone: umlegen merkt sich die Wahl und bewegt sich
  await p.evaluate(() => { const S = window.__kb.S; S.aktiv = S.dialog = null; document.documentElement.classList.add('bewegt'); window.__kb.zeige('mehr', { teil: 'anzeige' }); }); await p.waitForTimeout(300); await p.click(k('karte-monat')); await p.waitForTimeout(60);
  ok(await p.evaluate(() => { const e = document.querySelector('[data-k="karte-monat"]'); return !e.checked && window.__kb.S.db.einst.aus.includes('monat') && document.getAnimations().some((a) => a.effect.target === e && a.effect.pseudoElement === '::after'); }), 'Schalter: umgelegt, gemerkt, Knopf gleitet');
  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Alles in Ordnung'); process.exit(schlecht ? 1 : 0);
})();
