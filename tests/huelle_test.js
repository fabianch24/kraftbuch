// App-Hülle (huelle/): prüft www/ im Browser mit nachgebautem Handy (Mitteilungen, Teilen, Dateien, Zurück, Links). Kein Ersatz für ein echtes Gerät.
// Aufruf: python3 bauen.py && node huelle/bauen.mjs && node tests/huelle_test.js    Bilder: BILDER=<Ordner>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'huelle', 'www'), PORT = 8793, BASIS = 'http://localhost:' + PORT + '/', WEB = 'https://fabians-kraftbuch.netlify.app';
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let fehlerZahl = 0; const k = (x) => `[data-k="${x}"]`;
const bild = async (p, name) => { if (process.env.BILDER) await p.screenshot({ path: path.join(process.env.BILDER, name + '.png') }); };

// Nachbau der nativen Seite, so wie Capacitor sie vor der Seite einsetzt: Liste der Zusatzmodule, nativePromise, nativeCallback
const handy = ({ plattform, rechte, kopie }) => {
  const H = window.__handy = { rechte, plan: {}, hc: { da: 'ja', gewicht: false, training: false }, waage: [], ablage2: {}, rufe: [], hoerer: {}, dateien: JSON.parse(sessionStorage.getItem('__dateien') || 'null') || (kopie ? { 'kraftbuch.json': kopie } : {}) };
  const merken = () => sessionStorage.setItem('__dateien', JSON.stringify(H.dateien));
  const M = {
    LocalNotifications: { checkPermissions: () => ({ display: H.rechte.m }), requestPermissions: () => { if (H.rechte.m === 'prompt') H.rechte.m = H.rechte.antwort || 'granted'; return { display: H.rechte.m }; }, checkExactNotificationSetting: () => ({ exact_alarm: H.rechte.e }),
      changeExactNotificationSetting: () => { H.rechte.e = 'granted'; return { exact_alarm: 'granted' }; }, createChannel: () => {}, schedule: (o) => { for (const n of o.notifications) H.plan[n.id] = n; return { notifications: o.notifications.map((n) => ({ id: n.id })) }; },
      cancel: (o) => { for (const n of o.notifications) delete H.plan[n.id]; }, removeAllDeliveredNotifications: () => { H.uhr = null; }, removeDeliveredNotificationsById: () => {} }, // „alle“ räumt auf Android auch die Pausenuhr weg
    HealthConnect: { // wie HealthConnect.kt; Einträge mit gleicher Kennung ersetzt nur eine höhere Version
      stand: () => ({ ...H.hc }), erlauben: ({ was }) => { if (!H.hcNein) H.hc[was] = true; return { ...H.hc }; }, oeffnen: () => {}, gewichte: ({ seit }) => { if (H.hcFehler) throw new Error('nicht erreichbar'); return { liste: H.waage.filter((m) => m.zeit >= seit) }; },
      trainings: ({ liste }) => { const fertig = []; for (const x of liste) { if (x.titel === 'Abgelehnt') continue; const alt = H.ablage2[x.id]; if (!alt || x.version > alt.version) H.ablage2[x.id] = x; fertig.push(x.id); } return { fertig }; } },
    Pausenuhr: { zeigen: (o) => { H.uhr = o; }, weg: () => { H.uhr = null; } },
    Filesystem: { writeFile: (o) => { H.dateien[o.path] = o.data; merken(); return { uri: 'file:///' + o.path }; }, readFile: (o) => { if (!(o.path in H.dateien)) throw new Error('File does not exist'); return { data: H.dateien[o.path] }; } },
    Share: { share: () => { if (H.teilenAbbruch) throw new Error('Share canceled'); return { activityType: '' }; } }, Clipboard: { write: (o) => { H.ablage = o.string; }, read: () => ({ type: 'text/plain', value: H.ablage || '' }) },
    Haptics: { impact: () => {}, vibrate: () => {} }, KeepAwake: { keepAwake: () => { H.wach = true; }, allowSleep: () => { H.wach = false; } }, SplashScreen: { hide: () => {} }, SystemBars: { setStyle: () => {} },
    FirebaseAuthentication: { signOut: () => {}, // Form der Antworten wie in @capacitor-firebase/authentication 9 mit skipNativeAuth
      signInWithGoogle: () => { if (H.abbruch) throw Object.assign(new Error('The user canceled the sign-in flow.'), { code: 'SIGN_IN_CANCELED' }); return { user: null, credential: { providerId: 'google.com', idToken: 'google-ausweis' }, additionalUserInfo: null }; },
      signInWithApple: () => ({ user: { displayName: 'Lea Muster' }, credential: { providerId: 'apple.com', idToken: 'apple-ausweis', nonce: 'zufall', authorizationCode: 'apple-code' }, additionalUserInfo: null }) },
    App: { minimizeApp: () => {}, getLaunchUrl: () => null }, CapacitorHttp: { request: (o) => { if (!o.url.startsWith('https://fabians-kraftbuch')) throw new Error('falsche Adresse'); return { status: 200, headers: {}, data: { ok: true, antwort: 'Zwei Minuten.' } }; } },
  };
  const kopf = Object.entries(M).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((n) => ({ name: n, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }, { name: 'removeListener' }] }));
  window.Capacitor = { PluginHeaders: kopf, nativePromise: async (modul, name, o) => { const klon = o === undefined ? undefined : JSON.parse(JSON.stringify(o)); H.rufe.push([modul + '.' + name, klon]); return M[modul][name](klon); }, // echte Brücke: alles geht als JSON hinüber
    nativeCallback: (modul, name, o, cb) => { if (name === 'addListener') (H.hoerer[modul + '.' + o.eventName] = H.hoerer[modul + '.' + o.eventName] || []).push(cb); return Promise.resolve('1'); } };
  if (plattform === 'android') window.androidBridge = {}; else window.webkit = { messageHandlers: { bridge: {} } };
  H.melde = (was, d) => (H.hoerer[was] || []).forEach((f) => f(d)); H.zahl = (n) => H.rufe.filter((r) => r[0] === n).length; H.letzter = (n) => (H.rufe.filter((r) => r[0] === n).pop() || [])[1];
  H.versteckt = (v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: v ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
  const Ton = window.AudioContext.prototype.createOscillator; H.toene = 0; window.AudioContext.prototype.createOscillator = function () { H.toene++; return Ton.call(this); };
};
async function seite(b, o) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.BILDER ? 2 : 1, isMobile: true, hasTouch: true, ...o.ctx });
  await ctx.addInitScript((intro) => { window.__kb_test = true; if (intro) window.__kb_intro = true; }, !!o.intro); await ctx.addInitScript(handy, { plattform: 'android', rechte: { m: 'granted', e: 'granted' }, ...o });
  const p = await ctx.newPage(), fehler = []; p.on('pageerror', (e) => fehler.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  await p.goto(BASIS + (o.anker || '')); await p.waitForSelector('.tabs'); await p.waitForFunction(() => window.__handy.zahl('SplashScreen.hide') > 0); return { ctx, p, fehler };
}
// Training mit zwei Sätzen beginnen und den ersten abhaken, dann läuft die Pause
async function pauseStarten(p) {
  await p.evaluate(() => { const K = window.__kb; K.S.db.einst.reserve = false; K.S.aktiv = { id: 'a1', name: 'Test', start: Date.now(), uebungen: [{ u: 'bankdruecken', pause: 90, saetze: [{ kg: 60, wdh: 8, art: 'n', ok: false }, { kg: 60, wdh: 8, art: 'n', ok: false }] }] }; K.zeige('training'); });
  await p.click(k('ok-0-0')); await p.waitForSelector(k('timer'));
}
const planDa = (p) => p.waitForFunction(() => window.__handy.plan[1], null, { timeout: 3000 }).then(() => p.evaluate(() => window.__handy.plan[1]));
const planWeg = (p) => p.waitForFunction(() => !window.__handy.plan[1], null, { timeout: 3000 });

const teile = {
  async pauseAndroid(b, ok) {
    const { p, fehler } = await seite(b, {}); await pauseStarten(p); let n = await planDa(p); const ende = await p.evaluate(() => window.__kb.S.timer.ende);
    ok(new Date(n.schedule.at).getTime() === ende + 1000 && n.schedule.allowWhileIdle && n.isExactNotification && n.channelId === 'pause', 'Pause plant eine pünktliche Mitteilung, eine Sekunde nach dem Ende');
    ok(/Pause vorbei/.test(n.title) && /Bankdrücken.*60/.test(n.body), 'Mitteilung nennt den nächsten Satz: ' + n.body); ok((await p.evaluate(() => window.__handy.letzter('LocalNotifications.createChannel'))).sound === 'pause.wav', 'Kanal mit eigenem Ton');
    await p.click(k('timer-plus')); await p.click(k('timer-plus')); await p.waitForFunction((e) => window.__handy.plan[1] && new Date(window.__handy.plan[1].schedule.at).getTime() === e + 31000, ende, { timeout: 3000 }); ok(true, 'Zweimal +15 schnell: es gilt die letzte Zeit');
    await p.evaluate(() => { window.__kb.S.timer.ende = Date.now() - 100; }); await planWeg(p); ok((await p.evaluate(() => window.__handy.toene)) > 0, 'App offen: sie klingelt selbst, die Mitteilung ist abbestellt');
    await p.waitForSelector(k('timer'), { state: 'detached', timeout: 7000 }); await p.click(k('ok-0-0')); await p.click(k('ok-0-0')); await planDa(p); await p.click(k('timer-weg')); await planWeg(p); ok(true, '„Weiter“ bestellt die Mitteilung ab'); ok(!fehler.length, 'keine Fehler ' + fehler.slice(0, 3));
  },
  async gesperrt(b, ok) { // echte kurze Pause, Handy sofort gesperrt
    const { p } = await seite(b, {}); await p.evaluate(() => { window.__kb.S.db.einst.pauseAuto = false; }); await pauseStarten(p); await planDa(p); const t0 = await p.evaluate(() => { const H = window.__handy; H.versteckt(true); return H.toene; });
    await p.evaluate(() => { const D = Date.now; const weiter = window.__kb.S.timer.ende - D() + 50; Date.now = () => D() + weiter; }); await p.waitForTimeout(5000);
    const r = await p.evaluate(() => [window.__handy.toene, !!window.__handy.plan[1], window.__kb.S.timer]); ok(r[0] === t0, 'gesperrt: die App klingelt nicht zusätzlich'); ok(r[1], 'gesperrt: Mitteilung bleibt stehen'); ok(r[2] === null, 'gesperrt: Pause ist zu Ende');
    ok(!(await p.evaluate(() => window.__handy.zahl('LocalNotifications.removeDeliveredNotificationsById'))), 'gesperrt: nichts wird weggeräumt'); await p.evaluate(() => window.__handy.versteckt(false)); await p.waitForTimeout(100);
    ok((await p.evaluate(() => window.__handy.zahl('LocalNotifications.removeDeliveredNotificationsById'))) > 0, 'Zurück in der App: Mitteilung wird weggeräumt');
  },
  async pausenuhr(b, ok) { // laufende Uhr auf dem Android-Sperrbildschirm (Pausenuhr.java)
    const { p, fehler } = await seite(b, {}); await p.evaluate(() => { window.__kb.S.db.einst.pauseAuto = false; }); const uhr = (f, a) => p.waitForFunction(f, a, { timeout: 3000 }), jetzt = () => p.evaluate(() => [window.__handy.uhr, window.__kb.S.timer]);
    await pauseStarten(p); await uhr(() => window.__handy.uhr); let [u, t] = await jetzt(); const beginn = u.pause;
    ok(u.ende === t.ende && u.titel === 'Pause läuft' && /Als Nächstes: .*Bankdrücken.*60/.test(u.text), 'Pausenuhr: läuft bis zum Pausenende und nennt den nächsten Satz: ' + u.text);
    await p.click(k('timer-plus')); await p.click(k('timer-plus')); await uhr((e) => window.__handy.uhr && window.__handy.uhr.ende === e + 30000, t.ende); ok((await jetzt())[0].pause === beginn, 'Verlängert: Uhr stimmt sofort, es bleibt dieselbe Pause');
    await p.click(k('timer-minus')); await uhr((e) => window.__handy.uhr && window.__handy.uhr.ende === e + 15000, t.ende); ok(true, 'Verkürzt: Uhr stimmt sofort');
    await p.evaluate(() => { window.__kb.S.aktiv.uebungen[0].u = 'kniebeugen'; window.__handy.versteckt(true); }); await uhr(() => /Kniebeuge/i.test((window.__handy.uhr || {}).text)); ok(true, 'Beim Sperren wird der nächste Satz aufgefrischt');
    await p.evaluate(() => window.__handy.versteckt(false)); await p.waitForTimeout(150); ok((await jetzt())[0], 'Zurück in der App: die laufende Uhr bleibt stehen');
    await p.click(k('timer-weg')); await uhr(() => !window.__handy.uhr); ok(true, 'Übersprungen: Uhr ist weg');
    const wieder = async () => { await p.evaluate(() => { const S = window.__kb.S; S.aktiv.uebungen[0].saetze.push({ kg: 60, wdh: 8, art: 'n', ok: false }); window.__kb.render(); }); const n = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.length - 2); await p.click(k('ok-0-' + n)); await uhr(() => window.__handy.uhr); };
    await wieder(); ok((await jetzt())[0].pause !== beginn, 'Neue Pause: neue Uhr'); await p.evaluate(() => { window.__kb.S.timer.ende = Date.now() - 100; }); await uhr(() => !window.__handy.uhr); ok(true, 'Pause vorbei bei offener App: Uhr ist weg');
    await p.waitForSelector(k('timer'), { state: 'detached', timeout: 7000 }); await wieder(); await p.evaluate(() => window.__kb.trainingBeenden()); await uhr(() => !window.__handy.uhr && !window.__handy.plan[1]); ok(true, 'Training beendet: Uhr und Mitteilung sind weg');
    ok(!fehler.length, 'keine Fehler ' + fehler.slice(0, 3)); const i = (await seite(b, { plattform: 'ios' })).p; await pauseStarten(i); await planDa(i); ok(!(await i.evaluate(() => window.__handy.zahl('Pausenuhr.zeigen'))), 'iPhone: keine Pausenuhr');
    const o = (await seite(b, { rechte: { m: 'denied', e: 'granted' } })).p; await pauseStarten(o); await o.waitForTimeout(300); ok(!(await o.evaluate(() => window.__handy.uhr)), 'Ohne Erlaubnis keine Uhr');
  },
  async sonderfaelle(b, ok) { // Dropsatz, Supersatz und Stoppuhr (3.217) auf Sperrbildschirm und in der Mitteilung
    const { p, fehler } = await seite(b, {}); const ev = (f, a) => p.evaluate(f, a), warte = (f, a) => p.waitForFunction(f, a, { timeout: 3000 }), ruhe = () => p.waitForTimeout(250), da = () => ev(() => [window.__handy.uhr, window.__handy.plan[1]]);
    const neu = (uebungen) => ev((uebungen) => { const K = window.__kb; Object.assign(K.S.db.einst, { reserve: false, pauseAuto: false }); K.S.aktiv = { id: 'a1', name: 'Test', start: Date.now(), uebungen: uebungen.map(([u, ss, ...arten]) => ({ u, pause: 90, ...(ss ? { ss } : {}), saetze: arten.map((art) => ({ kg: u === 'plank' ? 0 : art === 'd' ? 40 : 60, wdh: 8, art, ok: false })) })) }; K.zeige('training'); }, uebungen);
    await neu([['bankdruecken', 'a', 'n', 'n'], ['latziehen', 'a', 'n', 'n']]); await p.click(k('ok-0-0')); await ruhe(); let [u, m] = await da(); ok(!u && !m, 'Supersatz: beim Wechsel zum Partner keine Uhr und keine Mitteilung');
    await p.click(k('ok-1-0')); await warte(() => window.__handy.uhr && window.__handy.plan[1]); [u, m] = await da(); ok(/Bankdrücken/.test(u.text) && /Bankdrücken/.test(m.body), 'Supersatz: nach der Runde nennen Uhr und Mitteilung sofort die erste Übung: ' + u.text);
    await p.click(k('ok-0-1')); await warte(() => !window.__handy.uhr && !window.__handy.plan[1]); await p.click(k('ok-1-1')); await warte(() => window.__handy.uhr); [u] = await da(); ok(!/Als Nächstes/.test(u.text), 'Alles abgehakt: kein falscher nächster Satz');
    await neu([['bankdruecken', '', 'n', 'n', 'd', 'n']]); await p.click(k('ok-0-0')); await warte(() => window.__handy.uhr && window.__handy.plan[1]); await p.click(k('ok-0-1')); await warte(() => !window.__handy.uhr && !window.__handy.plan[1]); await ruhe(); [u, m] = await da(); ok(!u && !m, 'Dropsatz: keine Pause davor, laufende Uhr und Mitteilung sind weg');
    await p.click(k('ok-0-2')); await warte(() => window.__handy.uhr); [u] = await da(); ok(/60/.test(u.text) && !/40/.test(u.text), 'Nach dem Dropsatz: Pause mit dem normalen Gewicht: ' + u.text);
    await neu([['bankdruecken', '', 'n', 'n']]); await p.click(k('ok-0-0')); await warte(() => window.__handy.uhr); await p.click(k('art-0-1')); await p.click(k('satzart-d')); await warte(() => !window.__handy.uhr && !window.__handy.plan[1]); ok(true, 'In der Pause doch Dropsatz gewählt: Uhr und Mitteilung enden');
    await neu([['plank', '', 'n', 'n']]); await ev(() => { window.__kb.S.aktiv.uebungen[0].saetze[0].wdh = 1; }); await p.click(k('stoppuhr-0-0')); await ruhe(); [u, m] = await da(); ok(!u && !m && (await ev(() => window.__handy.wach)), 'Stoppuhr: keine Pausenuhr, Bildschirm bleibt an'); await p.waitForTimeout(900);
    await ev(() => window.__handy.versteckt(true)); await p.waitForTimeout(400); await ev(() => window.__handy.versteckt(false)); ok(!!(await p.$(k('stoppuhr-zeit'))), 'Stoppuhr läuft nach dem Sperren weiter'); await p.click(k('ok-0-0')); await warte(() => window.__handy.uhr && window.__handy.plan[1]); [u] = await da(); ok((await ev(() => window.__kb.S.aktiv.uebungen[0].saetze[0].wdh)) >= 1 && /Plank/i.test(u.text), 'Haken stoppt die Zeit, danach läuft die Pause: ' + u.text);
    await ev(() => { window.__kb.S.timer.ende = Date.now() + 36e5; }); await warte(() => window.__handy.uhr && window.__handy.uhr.ende < Date.now() + 2e5 && window.__handy.plan[1] && new Date(window.__handy.plan[1].schedule.at) < Date.now() + 2e5); ok(true, 'Handy-Uhr zurückgestellt: Uhr und Mitteilung stimmen wieder');
    ok(!fehler.length, 'keine Fehler ' + fehler.slice(0, 3));
  },
  async abschluss(b, ok) { // Abschluss nach dem Training (3.211) in der Hülle
    const { p, fehler } = await seite(b, {}); await p.evaluate(() => { const K = window.__kb, t = Date.now() - 3 * 864e5; K.S.db.trainings.alt = { id: 'alt', name: 'Test', t, start: t, ende: t + 36e5, je: 1, uebungen: [{ u: 'bankdruecken', ziel: 6, bis: 10, saetze: [{ kg: 57.5, wdh: 8, art: 'n', ok: true }] }] }; });
    await pauseStarten(p); await planDa(p); await p.click(k('ok-0-1')); await p.evaluate(() => { window.__kb.S.aktiv.start -= 36e5; window.__kb.trainingBeenden(); }); await planWeg(p); await p.waitForTimeout(500); await bild(p, 'abschluss');
    const t = await p.textContent('#app'); ok(/57,5 × 8/.test(t) && /60 × 8/.test(t), 'Abschluss zeigt letztes Mal und heute'); ok(!/Apple Health/.test(t) && !(await p.$(k('fertig-health'))), 'Ohne Apple-Health-Knopf'); ok(!fehler.length, 'keine Fehler ' + fehler.slice(0, 3));
  },
  async problem(b, ok) { // „Problem melden“ und beschädigte Daten (3.208)
    const { p } = await seite(b, {}); await p.evaluate(() => { const K = window.__kb; K.S.dialog = { art: 'problem' }; K.render(); }); const t = await p.textContent(k('problem-text')); await bild(p, 'problem'); ok(/Store-App android/.test(t), 'Problem melden: der Text sagt, dass es die Store-App ist');
    const l = await p.getAttribute(k('problem-mail'), 'href'); ok(/^mailto:[^?]+@/.test(l) && !(await p.getAttribute(k('problem-mail'), 'target')), 'E-Mail öffnet das Mailprogramm des Handys'); await p.click(k('problem-kopieren')); await p.waitForFunction(() => /Version/.test(window.__handy.ablage || '')); ok(true, 'Ohne Mailprogramm: Text kopieren geht');
    // Notfallseite: Sicherung geht auch dort über das Teilen-Menü
    const o = await seite(b, {}); await o.p.evaluate(() => { localStorage.setItem('kb-db', '{"trainings":'); }); await o.p.addInitScript(() => { window.__handy.dateien = {}; }); await o.p.reload(); await o.p.waitForSelector(k('defekt-karte')); await o.p.click(k('defekt-sicherung')); await o.p.waitForFunction(() => window.__handy.zahl('Share.share') === 1); ok(true, 'Beschädigter Stand ohne Kopie: Hinweis, Sicherung öffnet das Teilen-Menü');
  },
  async healthconnect(b, ok) { // src/48-health-connect.js, nur Android
    const { p, fehler } = await seite(b, {}); const T = 864e5, ev = (f, a) => p.evaluate(f, a), warte = (f, a) => p.waitForFunction(f, a, { timeout: 4000 }), lese = () => ev(() => window.__kb.S.db.koerper), wieder = async () => { await ev(() => { const H = window.__handy; H.versteckt(true); H.versteckt(false); }); await p.waitForTimeout(1400); };
    const tag = (n) => ev((n) => { const d = new Date(Date.now() - n * 864e5); return 'kg-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }, n), [t1, t2, t3, t4] = [await tag(1), await tag(2), await tag(3), await tag(4)];
    await ev((ids) => { const K = window.__kb, H = window.__handy, mittag = (n) => { const d = new Date(Date.now() - n * 864e5); d.setHours(12, 0, 0, 0); return d.getTime(); };
      H.waage = [{ zeit: mittag(1), kg: 82.44 }, { zeit: mittag(1) + 36e5, kg: 82.16 }, { zeit: mittag(2), kg: 83 }, { zeit: mittag(3), kg: 84 }, { zeit: mittag(4), kg: 5 }, { zeit: mittag(40), kg: 90 }];
      K.S.db.koerper[ids[1]] = { id: ids[1], t: 1, datum: mittag(2), kg: 81 }; K.S.db.koerper[ids[2]] = { id: ids[2], t: Date.now(), datum: mittag(3), weg: true };
      K.S.db.trainings.alt = { id: 'alt', t: 5, name: 'Alt', start: Date.now() - 9e6, ende: Date.now() - 6e6, uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }] }] }; }, [t1, t2, t3]);
    await wieder(); ok(!(await ev(() => window.__handy.zahl('HealthConnect.stand'))) && !(await lese())[t1], 'Health Connect: ohne Einschalten wird nichts gefragt und nichts gelesen');
    await ev(() => window.__kb.zeige('mehr')); ok(/Health Connect/.test(await p.textContent(k('einst-health'))) && !/Apple Health/.test(await p.textContent('#app')), 'Einstellungen nennen Health Connect statt Apple Health');
    await p.click(k('einst-health')); await p.waitForSelector(k('hc-gewicht')); ok(!(await p.isChecked(k('hc-gewicht'))) && !(await p.isChecked(k('hc-training'))), 'Beides ist am Anfang aus'); await bild(p, 'hc-aus');
    await p.click(k('hc-gewicht')); await p.waitForSelector(k('hc-ja')); await bild(p, 'hc-frage'); ok(!(await ev(() => window.__handy.zahl('HealthConnect.erlauben'))), 'Erst fragt das Kraftbuch in eigenen Worten'); await p.mouse.click(195, 30); await p.waitForSelector(k('hc-ja'), { state: 'detached' }); ok(!(await p.isChecked(k('hc-gewicht'))) && !(await ev(() => window.__handy.zahl('HealthConnect.erlauben'))), 'Daneben getippt: bleibt aus');
    await ev(() => { window.__handy.hcNein = true; }); await p.click(k('hc-gewicht')); await p.click(k('hc-ja')); await p.waitForSelector(k('hc-nein')); ok(!(await p.isChecked(k('hc-gewicht'))), 'Android sagt Nein: bleibt aus, mit Erklärung'); await bild(p, 'hc-nein');
    await ev(() => { window.__handy.hcNein = false; }); await p.click(k('hc-gewicht')); await p.click(k('hc-ja')); await warte((i) => window.__kb.S.db.koerper[i], t1); let K = await lese();
    ok(K[t1].kg === 82.2 && K[t1].hc, 'Gewicht: letzte Messung des Tages, gerundet'); ok(K[t2].kg === 81 && !K[t2].hc, 'Selbst Eingetragenes geht vor'); ok(K[t3].weg, 'Gelöschtes kommt nicht zurück'); ok(!K[t4] && Object.values(K).filter((e) => e.hc).length === 1, 'Unsinnige und zu alte Werte bleiben draußen');
    ok(/1 Gewicht übernommen/.test(await ev(() => window.__kb.S.hinweis || document.body.textContent)) && (await ev(() => window.__handy.letzter('HealthConnect.erlauben'))).was === 'gewicht', 'Gefragt wird nur nach dem einen Recht');
    const t = K[t1].t; await wieder(); ok((await lese())[t1].t === t, 'Noch einmal gelesen: nichts ändert sich, kein neuer Abgleich'); await ev((i) => { const m = window.__handy.waage; m.push({ zeit: m[1].zeit + 36e5, kg: 81.9 }); }, t1); await wieder(); ok((await lese())[t1].kg === 81.9, 'Neue Messung am selben Tag kommt an');
    await ev((i) => { delete window.__kb.S.db.koerper[i]; window.__kb.zeige('mehr', { teil: 'daten' }); }, t2); await p.click(k('ki-text-kopieren')); await warte(() => window.__handy.ablage); const kiText = await ev(() => window.__handy.ablage); ok(/Bankdrücken/.test(kiText) && !/Körpergewicht/.test(kiText), 'Text für eine KI enthält kein Gewicht aus Health Connect'); await ev(() => window.__kb.zeige('mehr', { teil: 'health' }));
    ok(!(await ev(() => window.__handy.zahl('HealthConnect.trainings'))), 'Trainings bleiben unberührt, solange nur das Gewicht an ist');
    await p.click(k('hc-training')); await p.click(k('hc-ja')); await warte(() => (JSON.parse(localStorage.getItem('kb-hc')) || {}).training); await p.waitForTimeout(200); await bild(p, 'hc-an'); ok(!(await ev(() => window.__handy.ablage2.alt)), 'Ältere Trainings werden nicht nachgetragen');
    await ev(() => window.__kb.zeige('training')); await pauseStarten(p); await ev(() => { window.__kb.S.aktiv.start -= 36e5; window.__kb.trainingBeenden(); }); await warte(() => window.__handy.ablage2.a1); let e = await ev(() => window.__handy.ablage2.a1); const tr = await ev(() => window.__kb.S.db.trainings.a1);
    ok(e.titel === 'Test' && e.start === tr.start && e.ende === tr.ende && e.version === tr.t && !e.beweglichkeit && Object.keys(e).length === 6, 'Fertiges Training steht mit Name, Beginn und Ende dort, sonst nichts'); ok(!(await p.$(k('fertig-health'))), 'Kein Apple-Health-Knopf nach dem Training');
    const rufe = () => ev(() => window.__handy.zahl('HealthConnect.trainings')); await warte(() => JSON.parse(localStorage.getItem('kb-hc')).da.a1); let n = await rufe(); await wieder(); ok((await rufe()) === n, 'Schon Eingetragenes wird nicht noch einmal geschickt');
    await ev(() => { const S = window.__kb.S; S.dialog = null; Object.assign(S.db.trainings.a1, { name: 'Neu', t: Date.now() }); }); await wieder(); ok((await ev(() => window.__handy.ablage2.a1.titel)) === 'Neu' && (await ev(() => Object.keys(window.__handy.ablage2).length)) === 1, 'Geändert: derselbe Eintrag wird ersetzt, kein zweiter');
    await ev(() => { const D = window.__kb.S.db.trainings, j = Date.now(); D.x = { ...D.a1, id: 'x', name: 'Abgelehnt', t: j }; D.y = { ...D.a1, id: 'y', name: 'Danach', t: j }; window.__handy.hcFehler = true; }); await wieder(); const da = await ev(() => JSON.parse(localStorage.getItem('kb-hc')).da); ok(da.y && !da.x, 'Ein abgelehntes Training und ein Lesefehler halten die anderen nicht auf');
    await ev(() => { window.__handy.hcFehler = false; const D = window.__kb.S.db.trainings; D.z = { ...D.a1, id: 'z', t: Date.now() }; window.__handy.hc.training = false; }); await wieder(); ok(!(await ev(() => window.__handy.ablage2.z)), 'Erlaubnis in Android entzogen: nichts wird geschrieben'); await ev(() => window.__kb.zeige('mehr', { teil: 'health' })); await p.waitForSelector(k('hc-nein')); ok(!(await p.isChecked(k('hc-training'))) && (await p.isChecked(k('hc-gewicht'))), 'Die Einstellung zeigt das auch');
    await p.click(k('hc-gewicht')); n = await ev(() => window.__handy.zahl('HealthConnect.gewichte')); await wieder(); ok((await ev(() => window.__handy.zahl('HealthConnect.gewichte'))) === n && (await lese())[t1].kg === 81.9, 'Ausgeschaltet: nichts wird mehr gelesen, Übernommenes bleibt');
    await ev(() => window.__kb.zeige('fortschritt', { teil: 'koerper' })); ok(!/Apple Health|Zwischenablage/.test(await p.textContent('#app')), 'Fortschritt zeigt keine Apple-Health-Karte');
    ok(!fehler.length, 'keine Fehler ' + fehler.slice(0, 3)); const o = (await seite(b, {})).p; await o.evaluate(() => { window.__handy.hc = { da: 'holen', gewicht: false, training: false }; window.__kb.S.db.einst.sprache = 'en'; window.__kb.zeige('mehr', { teil: 'health' }); }); await o.click(k('hc-holen')); ok((await o.evaluate(() => window.__handy.zahl('HealthConnect.oeffnen'))) === 1 && /missing on your phone/.test(await o.textContent('#app')), 'Fehlt Health Connect: Weg in den Play Store, auch auf Englisch'); await o.evaluate(() => { window.__handy.hc.da = 'ja'; window.__kb.S.hc = null; window.__kb.render(); }); await o.waitForSelector(k('hc-gewicht')); await bild(o, 'hc-en');
    const i = (await seite(b, { plattform: 'ios' })).p; await i.evaluate(() => window.__kb.zeige('mehr')); ok(/Apple Health/.test(await i.textContent(k('einst-health'))), 'iPhone: wie bisher Apple Health über Kurzbefehle');
  },
  async fragen(b, ok) {
    const { p } = await seite(b, { rechte: { m: 'prompt', e: 'denied' } }); await pauseStarten(p); await p.waitForSelector(k('huelle-ja')); await bild(p, 'huelle-frage'); ok((await p.evaluate(() => window.__handy.zahl('LocalNotifications.requestPermissions'))) === 0, 'Erst eigene Frage, noch keine vom Handy');
    await p.click(k('huelle-ja')); await p.waitForSelector(k('huelle-puenktlich')); await bild(p, 'huelle-wecker'); let n = await planDa(p); ok(n.isExactNotification === false, 'Ohne Wecker-Erlaubnis ungenau geplant, Einstellungen springen nicht auf');
    await p.click(k('huelle-puenktlich')); await p.waitForFunction(() => window.__handy.plan[1] && window.__handy.plan[1].isExactNotification === true, null, { timeout: 3000 }); ok(true, 'Nach der Erlaubnis pünktlich geplant');
    await p.evaluate(() => { window.__kb.S.aktiv.uebungen[0].saetze.push({ kg: 60, wdh: 8, art: 'n', ok: false }); window.__kb.render(); }); await p.click(k('ok-0-1')); await p.waitForTimeout(1300); ok(!(await p.$(k('huelle-ja'))), 'Gefragt wird nur einmal');
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'training' })); await p.waitForSelector(k('pause-meldung')); ok(await p.isChecked(k('pause-meldung')), 'Einstellung zeigt: an'); await p.locator(k('pause-meldung')).scrollIntoViewIfNeeded(); await bild(p, 'huelle-einstellung');
    await p.click(k('pause-meldung')); await planWeg(p); ok(true, 'Ausgeschaltet: nichts mehr geplant');
  },
  async abgelehnt(b, ok) {
    const { p, fehler } = await seite(b, { plattform: 'ios', rechte: { m: 'prompt', antwort: 'denied' } }); await pauseStarten(p); await p.click(k('huelle-ja')); await p.waitForTimeout(300); ok(!(await p.evaluate(() => window.__handy.plan[1])) && !(await p.$(k('huelle-puenktlich'))), 'Abgelehnt: nichts geplant, keine zweite Frage');
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'training' })); ok(/ausgeschaltet/.test(await p.textContent('#app')) && !(await p.isChecked(k('pause-meldung'))), 'Einstellungen erklären, wo man sie einschaltet');
    await p.evaluate(() => { window.__kb.S.timer.ende = Date.now() - 50; }); await p.waitForTimeout(500); ok((await p.evaluate(() => window.__handy.toene)) > 0, 'Ton in der offenen App bleibt'); ok(!fehler.length, 'keine Fehler ' + fehler.slice(0, 3));
  },
  async iphone(b, ok) {
    const { p, fehler } = await seite(b, { plattform: 'ios', rechte: { m: 'granted' } }); await pauseStarten(p); const n = await planDa(p), ende = await p.evaluate(() => window.__kb.S.timer.ende);
    ok(new Date(n.schedule.at).getTime() === ende && n.foreground === false && n.interruptionLevel === 'timeSensitive', 'iPhone: auf die Sekunde, bei offener App unsichtbar, auch im Fokus'); ok(!(await p.evaluate(() => window.__handy.zahl('LocalNotifications.createChannel'))), 'iPhone: keine Android-Aufrufe');
    await p.waitForFunction(() => window.__handy.wach); ok(true, 'Bildschirm bleibt im Training an'); await p.reload(); await p.waitForSelector(k('timer')); await planDa(p); ok(true, 'Nach dem Neuladen läuft die Pause weiter und ist wieder geplant');
    await p.evaluate(() => window.__kb.zeige('profil')); await p.evaluate(() => window.__kb.zeige('mehr')); ok(!(await p.$(k('update-knopf'))), 'Kein „Nach Update suchen“'); ok(!(await p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()))), 'Keine Offline-Hilfe eingerichtet');
    const wisch = (x0, x1) => p.evaluate(([a, z]) => { const t = (x) => [new Touch({ identifier: 1, target: document.body, clientX: x, clientY: 300 })]; document.dispatchEvent(new TouchEvent('touchstart', { touches: t(a), changedTouches: t(a) })); document.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: t(z) })); }, [x0, x1]);
    await wisch(5, 200); await p.waitForFunction(() => window.__kb.S.ansicht !== 'mehr'); ok(true, 'iPhone: vom Rand wischen geht zurück'); ok(!fehler.length, 'keine Fehler ' + fehler.slice(0, 3));
  },
  async zurueck(b, ok) {
    const { p } = await seite(b, {}); const z = () => p.evaluate(() => { window.__handy.melde('App.backButton', { canGoBack: true }); }), wo = () => p.evaluate(() => window.__kb.S.ansicht);
    await p.evaluate(() => window.__kb.zeige('uebungen')); await p.evaluate(() => window.__kb.zeige('uebung', { id: 'bankdruecken' })); await p.waitForSelector(k('zurueck')); await z(); await p.waitForFunction(() => window.__kb.S.ansicht === 'uebungen'); ok(true, 'Android zurück: von der Übung zur Liste');
    await p.evaluate(() => { window.__kb.S.dialog = { art: 'aktion', titel: 'x', aktionen: [] }; window.__kb.render(); }); await z(); ok(!(await p.$('.dialog')) && (await wo()) === 'uebungen', 'schließt zuerst den Dialog'); await z(); ok((await wo()) === 'training', 'dann zur Startseite'); await z(); await p.waitForTimeout(100);
    ok((await p.evaluate(() => window.__handy.zahl('App.minimizeApp'))) === 1, 'auf der Startseite tritt die App in den Hintergrund');
  },
  async teilen(b, ok) {
    const { p, fehler } = await seite(b, {}); await p.evaluate(() => { const K = window.__kb; K.S.db.vorlagen = { v1: { id: 'v1', name: 'Oberkörper', t: 1, uebungen: [{ u: 'bankdruecken', saetze: 3, ziel: 8, bis: 12 }] } }; K.render(); });
    await p.evaluate(() => window.__kb.zeige('vorlage', { id: 'v1' })); await p.click(k('v-teilen')); await p.waitForSelector(k('teil-senden')); await p.click(k('teil-senden')); await p.waitForFunction(() => window.__handy.zahl('Share.share')); const s = await p.evaluate(() => window.__handy.letzter('Share.share'));
    ok(s.url.startsWith(WEB + '/#teilen='), 'Geteilter Link zeigt auf die Webseite, nicht auf localhost'); await p.click(k('teil-kopieren')); ok((await p.evaluate(() => window.__handy.ablage)).startsWith(WEB + '/#teilen='), 'Link kopieren geht über das Handy');
    await p.evaluate(() => { window.__kb.S.dialog = null; window.__kb.S.db.vorlagen = {}; window.__kb.zeige('training'); }); await p.evaluate((u) => { window.__handy.melde('App.appUrlOpen', { url: u }); window.__handy.melde('App.appUrlOpen', { url: u }); }, s.url); await p.waitForSelector(k('dialog-geteilt')); ok(/Oberkörper/.test(await p.textContent(k('dialog-geteilt'))), 'Link aus WhatsApp öffnet die Vorschau in der App');
    await p.evaluate(() => { window.__kb.S.dialog = null; window.__kb.render(); }); await p.evaluate(() => window.__handy.melde('App.appUrlOpen', { url: 'https://boese.example/#teilen=j.e30' })); await p.waitForTimeout(200); ok(!(await p.$('.dialog')), 'Fremde Adressen bleiben ohne Wirkung');
    await p.evaluate(() => window.__kb.zeige('mehr', { teil: 'daten' })); await p.waitForSelector(k('export')); await p.click(k('export')); await p.waitForFunction(() => window.__handy.zahl('Share.share') === 2); const d = await p.evaluate(() => { const H = window.__handy, f = H.letzter('Share.share').files[0], n = Object.keys(H.dateien).find((x) => x.startsWith('teilen/')); return [f, n, Object.keys(JSON.parse(atob(H.dateien[n])))]; });
    ok(/Kraftbuch-Sicherung .*\.json$/.test(d[0]) && d[2].includes('trainings'), 'Sicherung speichern öffnet das Teilen-Menü mit der Datei ' + d[1]); ok(!fehler.length, 'keine Fehler ' + fehler.slice(0, 3));
  },
  async server_und_anmeldung(b, ok) {
    const { p } = await seite(b, {}); await p.evaluate(() => { const K = window.__kb; K.S.nutzer = { uid: 'u1', displayName: 'T', getIdToken: async () => 'ausweis' }; K.FB.auth = {}; K.S.db.einst.kiOk = Date.now(); K.S.dialog = { art: 'ki' }; K.render(); });
    await p.fill(k('studien-frage'), 'Wie lange Pause?'); await p.click(k('studien-fragen')); await p.waitForFunction(() => window.__handy.zahl('CapacitorHttp.request') || document.querySelector('[data-k="ki-ok-ja"]')); if (await p.$(k('ki-ok-ja'))) await p.click(k('ki-ok-ja')); await p.waitForFunction(() => window.__handy.zahl('CapacitorHttp.request'));
    const r = await p.evaluate(() => window.__handy.letzter('CapacitorHttp.request')); ok(r.url === WEB + '/.netlify/functions/ki' && r.method === 'POST' && r.headers.authorization === 'Bearer ausweis' && typeof r.data === 'object', 'KI-Frage geht über das Handy an die richtige Adresse'); await p.waitForSelector(k('studien-antwort-0')); ok(true, 'Antwort kommt im Blatt an');
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = null; K.S.dialog = null; K.zeige('mehr'); K.render(); }); const a = await p.$(k('anmelden')); if (a) { await a.click(); ok(/kommt in dieser App noch/.test(await p.textContent('#app')), 'Anmeldung sagt ehrlich, dass sie noch fehlt'); } else ok(false, 'Knopf zum Anmelden nicht gefunden');
  },
  // Echtes Firebase der App, nur der Server von Google ist nachgebaut
  async anmeldung(b, ok) {
    for (const plattform of ['android', 'ios']) {
      const apple = plattform === 'ios', anbieter = apple ? 'apple.com' : 'google.com', anfragen = []; let name = apple ? '' : 'Lea Muster', fehl = '';
      const { ctx, p } = await seite(b, { plattform });
      const teil = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), token = () => { const t = Math.floor(Date.now() / 1000); return teil({ alg: 'none' }) + '.' + teil({ sub: 'u1', user_id: 'u1', iat: t, exp: t + 3600, auth_time: t }) + '.x'; };
      await ctx.route(/googleapis\.com/, async (route) => {
        const u = route.request().url(), kopf = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (!/identitytoolkit/.test(u)) return route.abort(); if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: kopf });
        const was = /accounts:(\w+)/.exec(u)[1], d = JSON.parse(route.request().postData() || '{}'); anfragen.push([was, d]); if (was === 'update' && d.displayName) name = d.displayName;
        if (fehl) return route.fulfill({ status: 200, headers: kopf, json: { needConfirmation: true, email: 'lea@example.org', verifiedProvider: ['google.com'] } });
        const ich = { localId: 'u1', email: 'lea@example.org', displayName: name, providerUserInfo: [{ providerId: anbieter, rawId: 'r1', email: 'lea@example.org' }], createdAt: '1', lastLoginAt: '1' };
        return route.fulfill({ status: 200, headers: kopf, json: was === 'lookup' ? { users: [ich] } : { ...ich, idToken: token(), refreshToken: 'r', expiresIn: '3600', providerId: anbieter } });
      });
      const letzte = (w) => (anfragen.filter((x) => x[0] === w).pop() || [])[1], tippen = async (x) => { await p.click(k(x)); }, zeigen = (an) => p.evaluate((l) => { window.KB_HUELLE.anmeldung = l; window.__kb.zeige('mehr'); window.__kb.render(); }, an);
      await zeigen(apple ? ['apple', 'google'] : ['google']); ok(!!(await p.$(k('anmelden-apple'))) === apple && !!(await p.$(k('anmelden'))), plattform + ': ' + (apple ? 'Apple und Google' : 'nur Google') + ' zur Wahl'); await bild(p, 'anmelden-' + plattform);
      if (!apple) { await p.evaluate(() => { window.__handy.abbruch = true; }); await tippen('anmelden'); await p.waitForFunction(() => window.__kb.FB.auth && !window.__kb.S.meldetAn); ok(!(await p.evaluate(() => window.__kb.S.fehler)) && !anfragen.length, 'Kontoauswahl geschlossen: keine Fehlermeldung, nichts gesendet'); await p.evaluate(() => { window.__handy.abbruch = false; }); }
      else { fehl = 'mail'; await tippen('anmelden-apple'); await p.waitForFunction(() => /Mailadresse gibt es schon/.test(window.__kb.S.fehler || '')); ok(true, 'Apple mit einer Mail, die es schon mit Google gibt: klare Meldung'); fehl = ''; }
      await tippen(apple ? 'anmelden-apple' : 'anmelden'); await p.waitForFunction(() => window.__kb.S.nutzer && !window.__kb.S.meldetAn); const post = new URLSearchParams(letzte('signInWithIdp').postBody);
      ok(post.get('providerId') === anbieter && post.get('id_token') === (apple ? 'apple-ausweis' : 'google-ausweis') && post.get('nonce') === (apple ? 'zufall' : null), plattform + ': angemeldet, Nachweis des Handys geht richtig an Firebase');
      ok((await p.evaluate(() => window.__kb.S.nutzer.displayName)) === 'Lea Muster' && /Lea Muster/.test(await p.textContent('#app')), plattform + ': Name steht im Konto'); ok(!(await p.evaluate(() => window.__kb.FB.alt)) && !(await p.$(k('ueb-frage'))), plattform + ': keine Frage nach dem alten Konto');
      await p.reload(); await p.waitForSelector('.tabs'); await zeigen(apple ? ['apple', 'google'] : ['google']); await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForFunction(() => window.__kb.S.nutzer); ok(true, plattform + ': nach dem Neustart noch angemeldet');
      await p.evaluate(() => { const K = window.__kb, leer = { docs: [] }; K.FB.fs = { doc: () => ({}), collection: () => ({}), where: () => ({}), query: () => ({}), getDocs: async () => leer, getDoc: async () => ({ exists: () => false }), deleteDoc: async () => {}, updateDoc: async () => {}, setDoc: async () => {} }; K.S.dialog = { art: 'konto-weg', lokal: false }; K.render(); });
      await tippen('konto-los'); await tippen('konto-los'); await p.waitForFunction(() => /Konto ist gelöscht/.test(window.__kb.S.hinweis || '')); const w = letzte('revokeToken');
      ok(!!letzte('delete') && (apple ? w && w.token === 'apple-code' && w.tokenType === 'CODE' && w.providerId === 'apple.com' && w.idToken : !w), plattform + ': Konto gelöscht' + (apple ? ', Apple-Zugang widerrufen' : '')); await ctx.close();
    }
  },
  async kopie(b, ok) {
    const { p } = await seite(b, { kopie: JSON.stringify({ uebungen: {}, vorlagen: {}, trainings: { t1: { id: 't1', t: 1, name: 'Gerettet', start: Date.now() - 864e5, ende: Date.now() - 860e5, uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }] }] } }, einst: {} }) });
    await p.waitForFunction(() => window.__kb && window.__kb.S.db.trainings.t1); ok(true, 'Browser-Speicher geleert: Trainings kommen aus der Kopie zurück'); await p.evaluate(() => { window.__kb.S.db.trainings.t1.name = 'Neu'; localStorage.setItem('kb-db', JSON.stringify(window.__kb.S.db)); window.__handy.versteckt(true); }); await p.waitForFunction(() => /"Neu"/.test(window.__handy.dateien['kraftbuch.json'])); ok(true, 'Beim Verlassen wird die Kopie erneuert');
    // Browser-Speicher beschädigt (3.208 fängt leer an): Die gute Kopie bleibt und wird geholt
    await p.evaluate(() => { sessionStorage.removeItem('kb-kopie'); localStorage.setItem('kb-db', '{"trainings":{"t1":'); window.__handy.versteckt(true); }); await p.waitForTimeout(200); ok(/"Neu"/.test(await p.evaluate(() => window.__handy.dateien['kraftbuch.json'])), 'Beschädigter Stand überschreibt die Kopie nicht');
    await p.reload(); await p.waitForFunction(() => window.__kb && window.__kb.S.db.trainings.t1 && window.__kb.S.db.trainings.t1.name === 'Neu'); ok((await p.evaluate(() => JSON.parse(localStorage.getItem('kb-defekt')).length)) === 1, 'Beschädigter Stand: Trainings kommen aus der Kopie, das Beschädigte ist aufgehoben');
  },
  async startbild(b, ok) {
    const { p, fehler } = await seite(b, { intro: true }); const stil = () => p.evaluate(() => (window.__handy.letzter('SystemBars.setStyle') || {}).style);
    ok((await p.$('#intro')) && (await stil()) === 'DARK', 'Startanimation: Startbild des Handys ist weg, Statusleiste hell auf dunkel');
    await p.waitForFunction(() => !document.getElementById('intro')); ok((await stil()) !== 'DARK' && !fehler.length, 'Danach passt die Statusleiste wieder zur App');
  },
  async inhalt(b, ok) {
    const { p } = await seite(b, { ctx: { offline: false } }); ok(fs.readdirSync(path.join(WURZEL, 'media')).join() === 'facepull.mp4,latziehen.mp4,lh-rudern.mp4,trizeps-kabel.mp4' && !fs.existsSync(path.join(WURZEL, 'sw.js')) && fs.readFileSync(path.join(WURZEL, 'index.html'), 'utf8').includes('const VIDEOS = ["facepull","latziehen","lh-rudern","trizeps-kabel"];'), 'Nur storetaugliche Videos und keine Offline-Hilfe in der Hülle');
    await p.evaluate(() => window.__kb.zeige('uebung', { id: 'bankdruecken' })); await p.waitForTimeout(400); ok(!(await p.$('video')) && (await p.$$eval('#app img', (l) => l.some((i) => i.naturalWidth > 200))), 'Übung zeigt die Bilder statt des Videos');
    for (const id of ['lh-rudern', 'facepull']) { await p.evaluate((id) => window.__kb.zeige('uebung', { id }), id); await p.waitForSelector('#app video'); ok((await p.$eval('#app video', (v) => v.currentSrc || v.src || (v.querySelector('source') || {}).src)).includes('media/' + id + '.mp4'), 'Neues Übungsvideo in der App: ' + id); }
    await p.evaluate(() => { window.__kb.S.db.einst.modus = 'dunkel'; window.__kb.render(); }); await p.waitForFunction(() => (window.__handy.letzter('SystemBars.setStyle') || {}).style === 'DARK'); ok(true, 'Statusleiste folgt dem Erscheinungsbild');
  },
};
server.listen(PORT, async () => {
  const b = await chromium.launch(), wahl = process.argv.slice(2), namen = Object.keys(teile).filter((n) => !wahl.length || wahl.includes(n));
  const lauf = async () => { for (let n; (n = namen.shift());) { const zeilen = []; const ok = (x, t) => { zeilen.push((x ? 'ok     ' : 'FEHLER ') + n + ': ' + t); if (!x) fehlerZahl++; }; await teile[n](b, ok).catch((e) => ok(false, e.message.split('\n').slice(0, 5).join(' '))); console.log(zeilen.join('\n')); } };
  await Promise.all([lauf(), lauf(), lauf()]); await b.close(); server.close(); console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Hülle: alles ok'); process.exit(fehlerZahl ? 1 : 0);
});
