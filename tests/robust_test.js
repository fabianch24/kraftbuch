// Störungen (ab 3.208): beschädigte Daten, Programmfehler, Abbruch mitten im Satz, zwei Fenster, falsche Uhr, „Problem melden“.
// Nur erfundene Daten. Aufruf: node tests/robust_test.js (nach python3 bauen.py)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let schlecht = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + t); if (!b) schlecht++; }, k = (x) => `[data-k="${x}"]`;
(async () => {
  await new Promise((r) => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/', b = await chromium.launch();
  const kontext = async (o) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block', acceptDownloads: true, ...o });
    await ctx.addInitScript(() => { window.__kb_test = window.__kb_intro = true; }); return ctx; };
  const seite = async (ctx) => { const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.fehler = []; p.on('pageerror', (e) => p.fehler.push(e.message)); await p.goto(URL_); return p; };
  const t = Date.now() - 864e5, gut = { id: 'g', name: 'Gutes Training', t, start: t, ende: t + 36e5, uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }] }] };
  const stand = (x) => JSON.stringify({ v: 1, uebungen: {}, vorlagen: {}, trainings: { g: gut }, koerper: {}, essen: {}, notizen: {}, plan: null, einst: { t: 1 }, ...x });
  const lesen = (p, x) => p.evaluate((x) => localStorage.getItem(x), x);
  const start = async (db, aktiv, o) => { const ctx = await kontext(o), p = await seite(ctx);
    await p.evaluate(([d, a]) => { if (d != null) localStorage.setItem('kb-db', d); if (a != null) localStorage.setItem('kb-aktiv', a); }, [db, aktiv]); p.fehler.length = 0; await p.reload(); await p.waitForTimeout(150); return [ctx, p]; };
  const alleAnsichten = async (p) => { const weg = []; for (const v of ['training', 'fortschritt', 'uebungen', 'profil', 'mehr']) { const gutA = await p.evaluate((v) => { try { window.__kb.zeige(v); return !document.querySelector('[data-k=fehler-karte],[data-k=notfall]') && document.querySelector('#app').innerText.length > 100; } catch (e) { return false; } }, v); if (!gutA) weg.push(v); } return weg; };

  // 1. Beschädigte Einträge: alle Ansichten gehen, das Gute bleibt, das Kaputte ist aufgehoben
  const faelle = [
    ['Training ohne Übungen', { trainings: { g: gut, x: { id: 'x', t, start: t } } }, 'trainings', 'x'],
    ['Satz ist leer', { trainings: { g: gut, x: { id: 'x', t, start: t, uebungen: [{ u: 'bankdruecken', saetze: [null] }] } } }, 'trainings', 'x'],
    ['Vorlage ohne Übungen', { vorlagen: { x: { id: 'x', name: 'V', t: 1 } } }, 'vorlagen', 'x'],
    ['Vorlage ohne Namen', { vorlagen: { x: { id: 'x', t: 1, uebungen: [] } } }, 'vorlagen', 'x'],
    ['eigene Übung ohne Namen', { uebungen: { x: { id: 'x', t: 1 } } }, 'uebungen', 'x'],
    ['Mahlzeit ohne Zeit', { essen: { x: { id: 'x', t: 1 } } }, 'essen', 'x'],
    ['Plan kaputt', { plan: { id: 'p', t: 1, tage: 5 } }, 'plan', 'plan'],
  ];
  for (const [name, x, feld, id] of faelle) {
    const [ctx, p] = await start(stand(x)); const weg = await alleAnsichten(p);
    const d = JSON.parse(await lesen(p, 'kb-defekt') || '[]');
    ok(!weg.length && !p.fehler.length && d.some((e) => e.feld === feld && e.id === id) && await p.evaluate(() => !!window.__kb.S.db.trainings.g), name + ': alle Ansichten gehen, Eintrag aufgehoben ' + weg.join(',') + p.fehler.slice(0, 1).join(''));
    await ctx.close();
  }
  { const [ctx, p] = await start(stand({ trainings: { g: gut, x: { id: 'x', t, start: t } } }));
    ok(await p.locator(k('defekt-karte')).count() === 1, 'Startseite sagt, dass etwas beschädigt war');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click(k('defekt-sicherung'))]); const datei = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    ok(datei.defekt && datei.defekt[0].wert.id === 'x' && datei.trainings.g, 'Sicherungsdatei enthält auch den beschädigten Eintrag');
    await p.click(k('defekt-ok')); await p.reload(); await p.waitForTimeout(150);
    ok(await p.locator(k('defekt-karte')).count() === 0, '„Verstanden“: die Karte kommt nicht wieder'); await ctx.close(); }

  // 2. Ganzer Stand unlesbar: Text wird aufgehoben, bevor etwas darüber geschrieben wird
  for (const [name, roh] of [['abgeschnitten', stand({}).slice(0, 150)], ['kein Objekt', '"x"']]) {
    const [ctx, p] = await start(roh); await p.evaluate(() => { const K = window.__kb; K.starteTraining(null); });
    const d = JSON.parse(await lesen(p, 'kb-defekt') || '[]');
    ok(d.some((e) => e.feld === 'kb-db' && e.wert === roh) && await p.locator(k('defekt-karte')).count() <= 1 && !p.fehler.length, 'Stand ' + name + ': Kopie liegt in kb-defekt'); await ctx.close();
  }
  { const [ctx, p] = await start(stand({}), '{"id":"a","st');
    ok(JSON.parse(await lesen(p, 'kb-defekt') || '[]').some((e) => e.feld === 'kb-aktiv' && e.wert === '{"id":"a","st'), 'Abgeschnittenes laufendes Training wird aufgehoben'); await ctx.close(); }
  { const roh = stand({}).slice(0, 150), ctx = await kontext(), p = await seite(ctx); // Speicher voll: keine Kopie möglich, dann nicht überschreiben
    await ctx.addInitScript(() => { const alt = Storage.prototype.setItem; Storage.prototype.setItem = function (a, v) { if (a === 'kb-defekt') throw new Error('voll'); return alt.call(this, a, v); }; });
    await p.evaluate((d) => localStorage.setItem('kb-db', d), roh); await p.reload(); await p.evaluate(() => window.__kb.starteTraining(null));
    ok(await lesen(p, 'kb-db') === roh, 'Ohne Platz für die Kopie bleibt der alte Stand unberührt'); await ctx.close(); }

  // 3. Programmfehler: nur die Ansicht fällt aus, nichts wird geschrieben; geht gar nichts, kommt die Notfall-Seite
  { const [ctx, p] = await start(stand({})); const vorher = await lesen(p, 'kb-db');
    await p.evaluate(() => { const K = window.__kb; K.S.db.trainings.x = { id: 'x', t: 1, start: Date.now() }; K.zeige('fortschritt'); });
    ok(await p.locator(k('fehler-karte')).count() === 1 && await p.locator(k('tab-training')).count() === 1, 'Fehler in einer Ansicht: verständliche Meldung, Reiter bleiben');
    ok(await lesen(p, 'kb-db') === vorher, 'Dabei wurde nichts überschrieben');
    await p.click(k('fehler-melden')); const text = await p.innerText(k('problem-text'));
    ok(/Version: 3\./.test(text) && /Mozilla/.test(text) && /Letzter Fehler: TypeError/.test(text), '„Problem melden“ aus der Meldung: Version, Gerät, Fehler');
    ok((await p.getAttribute(k('problem-mail'), 'href')).startsWith('mailto:kraftbuch.app@gmail.com?subject='), 'Mail an die Kontaktadresse, vom Nutzer selbst abzuschicken');
    await p.click(k('problem-zu')); await p.evaluate(() => { delete window.__kb.S.db.trainings.x; }); await p.click(k('fehler-start'));
    ok(await p.locator(k('fehler-karte')).count() === 0, '„Zum Start“ führt zurück'); await ctx.close(); }
  { const ctx = await kontext(); await ctx.addInitScript(() => { const alt = document.addEventListener.bind(document); document.addEventListener = (a, f, o) => { if (a === 'touchstart' && o && o.passive) throw new TypeError('Startfehler "Geheimer Name"'); return alt(a, f, o); }; });
    const p = await seite(ctx); await p.evaluate((d) => localStorage.setItem('kb-db', d), stand({})); await p.reload(); await p.waitForTimeout(200);
    ok(await p.locator(k('notfall')).count() === 1, 'Fehler beim Start: Notfall-Seite statt weißem Bildschirm');
    const text = await p.locator(k('notfall-text')).textContent();
    ok(/Version: 3\./.test(text) && /Startfehler/.test(text) && !/Geheimer|Gutes Training/.test(text), 'Bericht ohne Inhalte in Anführungszeichen und ohne Trainings');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click(k('notfall-sicherung'))]); ok(!!JSON.parse(fs.readFileSync(await dl.path(), 'utf8')).trainings.g, 'Notfall-Sicherung enthält die Trainings'); await ctx.close(); }
  { const [ctx, p] = await start(stand({})); await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'recht' }));
    ok(await p.locator(k('problem-melden')).count() === 1 && await p.locator(k('kontakt')).count() === 0, 'Einstellungen: ein Eintrag „Problem melden“');
    await p.click(k('problem-melden')); const text = await p.innerText(k('problem-text'));
    ok(/Letzter Fehler: keiner/.test(text) && !/Gutes Training|Bankdr|60/.test(text.replace(/Mozilla.*\n/, '').replace(/Version.*\n/, '')), 'Text enthält keine Trainings'); await ctx.close(); }

  // 4. Mitten im Satz beendet: die getippte Zahl ist noch da, die Pause läuft weiter
  { const [ctx, p] = await start(stand({})); await p.evaluate(() => window.__kb.starteTraining(window.__kb.S.db.vorlagen.v || null));
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv.uebungen.push({ u: 'bankdruecken', ziel: 8, saetze: [{ kg: null, wdh: null, art: 'n', ok: false }, { kg: null, wdh: null, art: 'n', ok: false }] }); K.zeige('training'); });
    await p.fill(k('kg-0-0'), '62,5'); await p.fill(k('wdh-0-0'), '8'); await p.click(k('ok-0-0')); await p.fill(k('kg-0-1'), '65');
    await p.close(); const q = await seite(ctx);
    ok(await q.inputValue(k('kg-0-1')) === '65' && await q.locator(k('timer')).count() === 1, 'Nach dem Beenden der App: Zahl und Pause noch da');

    // 5. Zwei Fenster: Eingaben und das Beenden kommen beim anderen an, nichts geht verloren
    const r = await seite(ctx); await q.fill(k('wdh-0-1'), '6'); await r.waitForTimeout(200);
    ok(await r.inputValue(k('wdh-0-1')) === '6', 'Zweites Fenster sieht die Eingabe');
    await r.click(k('ok-0-1')); await r.waitForTimeout(200); await r.evaluate(() => window.__kb.trainingBeenden()); await q.waitForTimeout(400);
    await q.evaluate(() => { const K = window.__kb; K.S.dialog = null; K.zeige('fortschritt'); K.starteTraining(null); }); await r.waitForTimeout(400);
    const db = JSON.parse(await lesen(r, 'kb-db')), neu = Object.values(db.trainings).find((x) => x.id !== 'g');
    ok(neu && neu.uebungen[0].saetze.length === 2 && db.trainings.g, 'Beendetes Training bleibt, auch wenn das erste Fenster weiterspeichert');
    ok(!q.fehler.length && !r.fehler.length, 'Keine Fehler ' + [...q.fehler, ...r.fehler].slice(0, 2).join(' | ')); await ctx.close(); }

  // 6. Uhr zurückgestellt: Pause nicht stundenlang, keine negative Dauer; andere Zeitzone ändert nichts
  { const [ctx, p] = await start(stand({}));
    await p.evaluate(() => { const K = window.__kb; K.starteTraining(null); K.S.aktiv.uebungen.push({ u: 'bankdruecken', ziel: 8, saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }] }); K.S.aktiv.start = Date.now() + 36e5;
      localStorage.setItem('kb-aktiv', JSON.stringify(K.S.aktiv)); localStorage.setItem('kb-timer', JSON.stringify({ ende: Date.now() + 36e5, dauer: 90000, fertig: false })); }); await p.reload(); await p.waitForTimeout(400);
    ok(/^1:[23]\d$/.test(await p.innerText(k('timer-zeit'))), 'Pause nach zurückgestellter Uhr höchstens so lang wie eingestellt');
    await p.evaluate(() => window.__kb.trainingBeenden(true));
    ok(await p.evaluate(() => Object.values(window.__kb.S.db.trainings).every((x) => x.ende >= x.start)), 'Trainingsdauer nie negativ'); await ctx.close(); }
  { const [ctx, p] = await start(stand({}), null, { timezoneId: 'Pacific/Auckland' }); ok(!(await alleAnsichten(p)).length && !p.fehler.length, 'Andere Zeitzone: alles da'); await ctx.close(); }

  await b.close(); server.close(); console.log(schlecht ? schlecht + ' Fehler' : 'Störungen: alles ok'); process.exit(schlecht ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
