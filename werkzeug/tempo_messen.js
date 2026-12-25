// Tempo und Ersatzwerte für den Akku messen (ab 3.226). Aufruf nach python3 bauen.py:
//   node werkzeug/tempo_messen.js [website-Ordner|-] [alle|tempo|akku]
// 1200 erfundene Trainings, Handy, Prozessor 4-fach gedrosselt, ohne Service Worker. Für den Vergleich mit einer alten Version:
// git worktree add /tmp/alt <commit>, dort bauen und dessen website-Ordner angeben. Zahlen schwanken um rund ein Viertel.
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const W=process.argv[2]&&process.argv[2]!=='-'?path.resolve(process.argv[2]):path.join(__dirname,'..','website'), WAS=process.argv[3]||'alle', PORT=8901;
const TYP={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4'};
const srv=http.createServer((q,r)=>{let f=decodeURIComponent(q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';const p=path.join(W,f);
 if(!p.startsWith(W)||!fs.existsSync(p)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':TYP[path.extname(p)]||'application/octet-stream','content-length':fs.statSync(p).size});fs.createReadStream(p).pipe(r);});
const UE=['bankdruecken','kniebeugen','kreuzheben','latziehen','kabelrudern','beinpresse','schraegbank','kh-bank','butterfly','facepull','hipthrust','waden','klimmzuege','dips','lh-rudern'];
function daten(n,sprache){const db={uebungen:{},vorlagen:{},trainings:{},koerper:{},essen:{},notizen:{},plan:null,einst:{sprache,kiOk:1,regelnOk:1,neuGesehen:'9.9',t:1}};
 db.vorlagen.v1={id:'v1',name:'Mein Tag',t:1,uebungen:UE.slice(0,6).map(u=>({u,ziel:8,bis:12,saetze:4,pause:null}))};
 const jetzt=Date.now();for(let i=0;i<n;i++){const start=jetzt-(n-i)*86400000*1.5,id='t'+i;
  db.trainings[id]={id,name:'Mein Tag',v:'v1',start,ende:start+4500000,t:start,je:true,uebungen:Array.from({length:6},(_,x)=>({u:UE[(i+x)%UE.length],ziel:8,bis:12,saetze:Array.from({length:3},(_,s)=>({kg:40+((i/40+x+s)%20)*2.5|0,wdh:8+(i+s)%5,art:'n',ok:true,am:start+60000*s}))}))};}
 return db;}
const k=x=>`[data-k="${x}"]`;
const zaehler=()=>{window.__kb_test=true;const Z=window.__z={to:0,raf:0,ls:0,lsB:0,fetch:0,mut:0,keys:{}};
 const st=window.setTimeout;window.setTimeout=function(f,...a){Z.to++;return st.call(window,f,...a)};
 const rf=window.requestAnimationFrame;window.requestAnimationFrame=function(f){Z.raf++;return rf.call(window,f)};
 const si=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){Z.ls++;Z.lsB+=String(v).length;Z.keys[k]=(Z.keys[k]||0)+1;return si.call(this,k,v)};
 const fe=window.fetch;window.fetch=function(...a){Z.fetch++;return fe.apply(window,a)};
 addEventListener('DOMContentLoaded',()=>new MutationObserver(l=>Z.mut+=l.length).observe(document,{subtree:true,childList:true,characterData:true,attributes:true}));};
async function seite(b,n,sprache){const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await ctx.addInitScript(zaehler);const json=JSON.stringify(daten(n,sprache));
 await ctx.addInitScript(j=>{if(!sessionStorage.getItem('s')){sessionStorage.setItem('s',1);localStorage.setItem('kb-db',j);}},json);
 const p=await ctx.newPage(),fehler=[];p.on('pageerror',e=>fehler.push(e.message));const c=await ctx.newCDPSession(p);await c.send('Performance.enable');await c.send('Emulation.setCPUThrottlingRate',{rate:4});
 return {ctx,p,c,fehler,groesse:json.length};}
const met=async c=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
async function tempo(b,sprache){const{ctx,p,c,fehler,groesse}=await seite(b,1200,sprache);const R={};
 const start=async name=>{const t=Date.now();await p.goto('http://localhost:'+PORT+'/');await p.waitForSelector(k('start-leer'));R[name]=Date.now()-t;};
 await start('Start');await p.waitForTimeout(1500);await start('Start (2.)');await p.waitForTimeout(2500);
 const mess=async(name,aktion,arg)=>{const a=await p.evaluate(async([f,arg])=>{const t=performance.now();await eval(f)(arg);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-t;},[aktion,arg]);R[name]=Math.round(a);await p.waitForTimeout(600);};
 const klick="s=>document.querySelector(s).click()";
 await mess('Fortschritt',klick,k('tab-fortschritt'));await mess('Fortschritt erneut',"async s=>{document.querySelector('[data-k=\"tab-training\"]').click();document.querySelector(s).click()}",k('tab-fortschritt'));
 await mess('Übungen',klick,k('tab-uebungen'));await mess('Suche Buchstabe',"s=>{const i=document.querySelector(s);i.value='b';i.dispatchEvent(new Event('input',{bubbles:true}))}",k('suche'));
 await mess('Suche Wort',"s=>{const i=document.querySelector(s);i.value=document.documentElement.lang==='en'?'bench':'bank';i.dispatchEvent(new Event('input',{bubbles:true}))}",k('suche'));
 await mess('Übungsseite',klick,'[data-k="uebung-bankdruecken"]');
 await mess('Profil',klick,k('tab-profil'));
 await mess('Start-Reiter',klick,k('tab-training'));
 await mess('Training öffnen',"()=>window.__kb.starteTraining(window.__kb.S.db.vorlagen.v1)");
 const times=[];for(let i=0;i<4;i++){const s=k('ok-0-'+i);if(!await p.$(s))break;await mess('h',klick,s);times.push(R.h);}delete R.h;R['Satz abhaken']=times.join('/');
 console.log(sprache,(groesse/1e6).toFixed(2)+' MB',JSON.stringify(R),fehler.slice(0,3).join('|'));
 await ctx.close();}
async function akku(b){const{ctx,p,c,fehler}=await seite(b,1200,'de');await p.goto('http://localhost:'+PORT+'/');await p.waitForSelector(k('start-leer'));
 await p.evaluate(()=>document.documentElement.classList.add('bewegt'));await p.waitForTimeout(3000);
 const phase=async(name,sek=15)=>{await p.waitForTimeout(1500);await p.evaluate(()=>{for(const x in __z)x==='keys'?__z[x]={}:__z[x]=0;});
  await b.startTracing(p,{categories:['devtools.timeline']});const a=await met(c);await p.waitForTimeout(sek*1000);const e=await met(c);const tr=JSON.parse((await b.stopTracing()).toString()).traceEvents;
  const paint=tr.filter(x=>x.name==='Paint').length,frames=tr.filter(x=>x.name==='Commit').length;
  const z=await p.evaluate(()=>({...__z,anim:document.getAnimations().filter(a=>a.playState==='running').map(a=>(a.animationName||'x')+':'+(a.effect.getTiming().iterations)),video:[...document.querySelectorAll('video')].map(v=>v.paused?'pausiert':'läuft')}));
  const m=x=>((e[x]-a[x])*1000/sek).toFixed(1);
  console.log(name.padEnd(28),`CPU ${m('TaskDuration')} ms/s (Skript ${m('ScriptDuration')}, Stil ${m('RecalcStyleDuration')}, Layout ${m('LayoutDuration')}) Paint ${(paint/sek).toFixed(1)}/s Commit ${(frames/sek).toFixed(1)}/s Timer ${(z.to/sek).toFixed(1)}/s rAF ${z.raf} LS ${z.ls} Netz ${z.fetch} DOM ${(z.mut/sek).toFixed(1)}/s anim ${z.anim} ${z.video}`);};
 await phase('Start ohne Training');
 await p.evaluate(()=>window.__kb.starteTraining(window.__kb.S.db.vorlagen.v1));await p.waitForSelector(k('ok-0-0'));
 await phase('Training Ruhe');
 await p.click(k('ok-0-0'));await phase('Training Pause');
 await p.evaluate(()=>{window.__kb.S.timer=null;window.__kb.zeige('fortschritt')});await phase('anderer Reiter im Training');
 await p.evaluate(()=>window.__kb.zeige('training'));await p.evaluate(()=>window.__kb.S.timer=null);
 // ein Satz: Kosten
 for(const[n,a]of[['Eintragen kg (Feld)',async()=>{await p.fill(k('kg-0-1'),'50');await p.fill(k('wdh-0-1'),'9')}],['Satz abhaken',async()=>{await p.evaluate(()=>document.activeElement.blur());await p.click(k('ok-0-1'))}]]){
  await p.waitForTimeout(1500);await p.evaluate(()=>{for(const x in __z)x==='keys'?__z[x]={}:__z[x]=0;});const a1=await met(c);await a();await p.waitForTimeout(1000);const e1=await met(c);const z=await p.evaluate(()=>__z);
  console.log(n.padEnd(28),`CPU ${((e1.TaskDuration-a1.TaskDuration)*1000).toFixed(0)} ms, Skript ${((e1.ScriptDuration-a1.ScriptDuration)*1000).toFixed(0)} ms, LS ${z.ls} (${(z.lsB/1e6).toFixed(2)} MB) ${JSON.stringify(z.keys)} Netz ${z.fetch}`);}
 await p.evaluate(()=>{window.__kb.S.timer=null;window.__kb.zeige('uebung',{id:'latziehen'})});await p.waitForTimeout(3000);await phase('Video sichtbar',10);
 await p.evaluate(()=>window.scrollTo(0,1e6));await phase('Video herausgescrollt',10);
 await p.evaluate(()=>{window.__kb.zeige('training');});await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'))});await p.click(k('ok-0-2'));await phase('versteckt (nachgestellt), Pause',10);
 console.log(fehler.slice(0,3).join('|'));await ctx.close();}
srv.listen(PORT,async()=>{const b=await chromium.launch();if(WAS!=='tempo')await akku(b);if(WAS!=='akku'){await tempo(b,'de');await tempo(b,'en');}await b.close();srv.close();});
