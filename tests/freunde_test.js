// Freunde und Feed angemeldet durchspielen, mit dem lokalen Firebase-Emulator und erfundenen Nutzern (nie echte Konten). Läuft nicht in GitHub.
// Aufruf: python3 bauen.py, dann in einem leeren Ordner außerhalb des Repos (braucht Java 21 und `npm i firebase-tools@14 playwright@1.63.0`):
//   cp <Repo>/firestore.rules . && echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"auth":{"port":9099},"firestore":{"port":8085},"ui":{"enabled":false}}}' > firebase.json
//   npx firebase emulators:exec --project demo-kraftbuch "NODE_PATH=$PWD/node_modules node <Repo>/tests/freunde_test.js"
// Bilder landen in FREUNDE_BILDER (sonst im Temp-Ordner).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-freunde-')), W = path.join(TMP, 'site'), BILDER = process.env.FREUNDE_BILDER || TMP;
// Kopie der gebauten Seite, die statt der echten Datenbank den Emulator benutzt
fs.cpSync(path.join(__dirname, '..', 'website'), W, { recursive: true });
{ const cj = path.join(W, 'cloud.json'), c = JSON.parse(fs.readFileSync(cj)); delete c.alt; Object.assign(c, { apiKey: 'fake-key', projectId: 'demo-kraftbuch', authDomain: 'demo-kraftbuch.firebaseapp.com', appId: '1:1:web:1' }); fs.writeFileSync(cj, JSON.stringify(c));
  const ih = path.join(W, 'index.html'), h = fs.readFileSync(ih, 'utf8'), a = 'FB.auth = au.getAuth(FB.app); FB.db = fs.getFirestore(FB.app);';
  if (!h.includes(a)) throw new Error('Anschlussstelle in fbLaden nicht gefunden');
  fs.writeFileSync(ih, h.replace(a, () => a + ' au.connectAuthEmulator(FB.auth, "http://127.0.0.1:9099", { disableWarnings: true }); fs.connectFirestoreEmulator(FB.db, "127.0.0.1", 8085);')); }
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp'};
const server=()=>new Promise(ok=>{const s=http.createServer((q,r)=>{let f=decodeURIComponent(q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';const p=path.join(W,f);if(!fs.existsSync(p)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r);});s.listen(8791,()=>ok(s));});
const URL='http://127.0.0.1:8791/';
async function nutzer(br,name,opt={}){
  const ctx=await br.newContext({viewport:opt.vp||{width:390,height:844},serviceWorkers:'block',locale:'de-DE',deviceScaleFactor:1});
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/,r=>r.abort());
  const p=await ctx.newPage(); p.name=name; p.fehler=[];
  p.on('pageerror',e=>p.fehler.push('pageerror '+e.message)); p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')p.fehler.push(m.type()+' '+m.text().slice(0,200));});
  await p.goto(URL); return p;
}
const k=x=>`[data-k="${x}"]`;
// Anmeldung: Google-Fenster braucht apis.google.com (hier gesperrt), darum erfundenes Google-Token direkt an den Emulator; der Rest der App läuft unverändert
async function anmelden(p,name){
  await p.waitForFunction(()=>window.__kb&&__kb.FB.auth);
  await p.evaluate(n=>{const FB=__kb.FB,au=FB.au;const cred=()=>au.GoogleAuthProvider.credential(JSON.stringify({sub:'g-'+n,email:n.toLowerCase()+'@example.test',email_verified:true,name:n+' Test'}));
    FB.au={...au,signInWithPopup:(a)=>au.signInWithCredential(a,cred()),reauthenticateWithPopup:(u)=>au.reauthenticateWithCredential(u,cred())};},name);
}
const admin=(pfad)=>fetch('http://127.0.0.1:8085/v1/projects/demo-kraftbuch/databases/(default)/documents/'+pfad,{headers:{authorization:'Bearer owner'}}).then(r=>r.json());
const leeren=async()=>{await fetch('http://127.0.0.1:8085/emulator/v1/projects/demo-kraftbuch/databases/(default)/documents',{method:'DELETE'});await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-kraftbuch/accounts',{method:'DELETE'});};
const txt=async(p,n=900)=>(await p.locator('#app').innerText()).replace(/\n+/g,' | ').slice(0,n);
const dks=async p=>(await p.locator('[data-k]').evaluateAll(e=>e.filter(x=>x.offsetParent!==null||x.closest('dialog')).map(x=>x.dataset.k))).join(' ');
let nr=0; const bild=(p,t)=>p.screenshot({path:`${BILDER}/${String(++nr).padStart(2,'0')}-${p.name}-${t}.png`});
const L = { server, nutzer, anmelden, admin, leeren, chromium, URL };
let fehler=0; const ok=(b,t)=>{if(!b)fehler++;console.log((b?'ok     ':'FEHLER ')+t);};
const teilen=async(p,titel)=>p.evaluate(async t=>{const K=__kb,S=K.S,id='x'+t,u='bankdruecken';S.db.trainings[id]={id,name:t,start:Date.now()-3600000,ende:Date.now(),t:Date.now(),uebungen:[{u,saetze:[{kg:60,wdh:8,ok:true}]}]};S.einstOk=1;const d={art:'posten',id};S.dialog=d;K.render();},titel);
(async()=>{await L.leeren();const s=await L.server();const br=await L.chromium.launch();
const a=await L.nutzer(br,'Anna'),b=await L.nutzer(br,'Ben',{vp:{width:820,height:1180}});
const an=async(p,n)=>{await L.anmelden(p,n);await p.click(k('tab-feed'));await p.click(k('feed-zu-mehr'));await p.waitForTimeout(2500);};
await an(a,'Anna');await an(b,'Ben');
await a.evaluate(()=>{navigator.share=async d=>{window.__link=d.url}});await a.evaluate(()=>__kb.einladen());await a.waitForTimeout(800);const link=await a.evaluate(()=>window.__link);
const post=async(p,titel)=>{await teilen(p,titel);await p.click(k('posten-los'));await p.waitForTimeout(800);const j=p.getByRole('button',{name:'Einverstanden'});if(await j.count())await j.click();await p.waitForTimeout(3000);};
await post(a,'Vorher');
// Ben verbindet sich, Annas Liste ist noch alt (leer)
await b.goto(link);await b.waitForTimeout(4000);
await a.waitForTimeout(6000);await post(a,'Nachher');
await b.evaluate(()=>__kb.feedLaden(false,true));await b.waitForTimeout(3000);
let t=await txt(b,3000);ok(/Nachher/.test(t),'neuer Freund sieht den Post, obwohl Annas Liste alt war');ok(/Vorher/.test(t),'auch den älteren Post');
// Geräteneustart bei Anna: ohne den Reiter Freunde zu öffnen
await a.evaluate(()=>localStorage.removeItem('kb-feedsicht'));
const f=await L.admin('feed');ok((f.documents||[]).every(d=>d.fields.sicht.arrayValue.values.length===2),'alle Posts sind für beide sichtbar');
for(const [w,h,n] of [[390,844,'handy'],[820,1180,'tablet'],[1280,800,'pc']]){await b.setViewportSize({width:w,height:h});await b.evaluate(()=>__kb.zeige('feed'));await b.waitForTimeout(600);await bild(b,n);
 ok(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+': nichts ragt seitlich heraus');}
await b.setViewportSize({width:390,height:844});await b.click(k('freund-'+await a.evaluate(()=>__kb.S.nutzer.uid)));await b.waitForTimeout(1500);await bild(b,'profil-anna');
await a.click(k('tab-feed'));await a.waitForTimeout(1000);await a.evaluate(()=>__kb.freundeLaden());await a.click(k('freund-'+await b.evaluate(()=>__kb.S.nutzer.uid)));await a.waitForTimeout(1500);await bild(a,'profil-ben');
ok(/Noch kein Training eingetragen/.test(await txt(a)),'Profil ohne Training sagt das');
// Wochenstand abschalten und Post löschen
await a.evaluate(()=>{__kb.S.db.einst.freundeSicht=false;return __kb.freundeLaden()});await a.waitForTimeout(2000);ok(!((await L.admin('gym')).documents||[]).some(d=>d.fields.name.stringValue==='Anna'),'Wochenstand abschalten entfernt ihn');
await a.evaluate(()=>__kb.zeige('feed'));await a.waitForTimeout(1500);const n=(await a.locator('article.post').count());await a.locator('[data-k^="post-menue-"]').first().click();await a.locator('[data-k^="post-loeschen-"]').first().click();await a.click(k('post-loeschen-ja'));await a.waitForTimeout(2500);
ok((await a.locator('article.post').count())===n-1&&(await L.admin('feed')).documents.length===n-1,'eigenen Post löschen');
// ab 3.189: zweites Gerät mit demselben Konto und altem Stand nimmt dem ersten kein Training aus der Wolke
const c=await L.nutzer(br,'Anna2');await an(c,'Anna');
const tr=(p,id)=>p.evaluate(async i=>{const K=__kb,t=Date.now();K.S.db.trainings[i]={id:i,name:i,start:t-3600000,ende:t,t,uebungen:[{u:'bankdruecken',saetze:[{kg:60,wdh:8,ok:true}]}]};K.sichern('t-'+new Date(t-3600000).toISOString().slice(0,7));},id);
await tr(a,'handy1');await a.waitForTimeout(3000);await tr(c,'tablet1');await c.waitForTimeout(3000);
const nutzer=await a.evaluate(()=>__kb.S.nutzer.uid),monate=await L.admin('nutzer/'+nutzer+'/daten');
const inWolke=(monate.documents||[]).filter(d=>/gym-t-/.test(d.name)).flatMap(d=>Object.keys(d.fields.trainings.mapValue.fields||{}));
ok(inWolke.includes('handy1')&&inWolke.includes('tablet1'),'zweites Gerät überschreibt kein Training ('+inWolke.join(',')+')');
// ab 3.227: ohne Netz bleibt nichts hängen, nachgeholt wird, sobald wieder Netz da ist
const zahl=async()=>((await L.admin('feed')).documents||[]).length, vorher=await zahl();
await a.context().setOffline(true);await teilen(a,'Funkloch');await a.click(k('posten-los'));await a.waitForTimeout(3500);
ok(!(await a.locator(k('posten-los')).count())&&/kein gutes Netz/.test(await txt(a,5000)),'ohne Netz posten: Blatt zu, Hinweis statt „Wird gepostet …“');
await a.context().setOffline(false);await a.waitForTimeout(8000);ok((await zahl())===vorher+1,'der Beitrag kommt nach, sobald wieder Netz da ist');
await a.evaluate(()=>{__kb.zeige('feed');return __kb.feedLaden(false,true)});await a.waitForTimeout(3000);
await a.context().setOffline(true);const vor=await a.locator('article.post').count();await a.locator('[data-k^="post-menue-"]').first().click();await a.locator('[data-k^="post-loeschen-"]').first().click();await a.click(k('post-loeschen-ja'));await a.waitForTimeout(11000);
ok(!(await a.locator(k('post-loeschen-ja')).count())&&(await a.locator('article.post').count())===vor-1,'ohne Netz löschen: Frage zu, Beitrag weg');
await a.context().setOffline(false);await a.waitForTimeout(8000);ok((await zahl())===vorher,'gelöscht, sobald wieder Netz da ist');
console.log([...a.fehler,...b.fehler].filter(x=>!/Service Worker|404/.test(x)));
await br.close();s.close();fs.rmSync(W,{recursive:true,force:true});console.log(fehler?fehler+' Fehler':'Freunde: alles ok');process.exit(fehler?1:0);})();
