// porte : sans code valable, on ne sert que la page du code. Avec un code, on sert les fiches depuis le telephone.
// cles et acces : partage par la porte, les fiches, "Mes amis" et sw.js (cache 'meta' : acces, dev, vu, cur, porte, ferme)
const ACC=(()=>{const M=()=>caches.open('meta'),b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),S=crypto.subtle,lit=async k=>{const r=await(await M()).match(k);return r?r.text():''},met=async(k,v)=>(await M()).put(k,new Response(v));
const lire=async()=>JSON.parse(await lit('acces')||'null'),dec=async(k,u)=>{u=new Uint8Array(u);return S.decrypt({name:'AES-GCM',iv:u.slice(0,12)},await S.importKey('raw',b(k),'AES-GCM',false,['decrypt']),u.slice(12))},fini=async a=>!!a.f&&Math.max(Date.now(),+await lit('vu'))>=a.f;
// numero secret de cet appareil, tire une seule fois
const dev=async()=>{let d=await lit('dev');if(!d){d=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');await met('dev',d)}return d};
const app=()=>{const u=navigator.userAgent;return/iPhone/.test(u)?0:/iPad/.test(u)||navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1?1:/Android/.test(u)?2:3};
const gardien=async q=>{const o={cache:'no-store',signal:AbortSignal.timeout(25000)},g=await fetch('gardien.json?net='+Date.now(),o);if(!g.ok)throw new Error(g.status);const r=await fetch((await g.json()).u,{method:'POST',body:JSON.stringify(q),credentials:'omit',signal:AbortSignal.timeout(25000)});if(!r.ok)throw new Error(r.status);const j=await r.json();if(!j.r||j.r=='occupe'||j.r=='erreur')throw new Error(j.r);if(j.t>+await lit('vu'))await met('vu',''+j.t);return j};
const garde=(c,j)=>met('acces',JSON.stringify({c,n:j.n,f:j.f,o:j.o,m:j.m,q:Date.now()}));
return{lire,dec,fini,gardien,app,
 etat:async()=>{const a=await lire();return!a?'rien':await fini(a)?'fini':'ok'},
 // code tape -> ok, inconnu, autre (deja pris par un autre appareil), fini
 entre:async c=>{c=c.replace(/^.*#cle=/,'').toUpperCase().replace(/[^A-Z0-9]/g,'');const j=await gardien({a:'entre',code:c,dev:await dev(),app:app()});if(j.r=='ok')await garde(c,j);return j},
 // avec internet : nouvelle date, code supprime ou passe sur un autre appareil (les coches, dans localStorage, ne sont jamais touchees)
 maj:async()=>{const a=await lire();if(!a)return'rien';const j=await gardien({a:'maj',code:a.c,dev:await dev()});if(j.r=='ok'){await garde(a.c,j);return ACC.etat()}if(j.r=='fini'){await garde(a.c,{...a,f:j.f});return'fini'}if(j.r!='inconnu'&&j.r!='autre')throw new Error(j.r);const m=await M();await m.delete('acces');await m.delete('cur');await met('ferme',j.r);for(const k of await caches.keys())if(k!='meta')await caches.delete(k);return j.r}}})();

self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open('meta').then(async m=>{const r=await fetch('index.html?net=06fb816db1',{cache:'no-store'});if(!r.ok)throw new Error(r.status);await m.put('porte',r)}))});self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const cur=async()=>{const m=await(await caches.open('meta')).match('cur'),c=m?await m.text():null;return c&&c[0]=='p'&&await caches.has(c)?c:null};
let L=null;const liste=()=>L||(L=fetch('liste.json?net='+Date.now(),{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(j=>new Map(j.files.map(f=>[f.u,f]))).catch(e=>{L=null;throw e}));
const T=n=>/html$/.test(n)?'text/html; charset=utf-8':/json$/.test(n)?'application/json':/jpg$/.test(n)?'image/jpeg':/wasm$/.test(n)?'application/wasm':'application/octet-stream',rep=(b,n)=>new Response(b,{headers:{'content-type':T(n)}});
// demande avant la fin de l'installation : photo = son morceau du paquet ; page = dechiffree ; gros fichier = morceaux recolles
const direct=async(n,a,q)=>{const f=(await liste()).get(n);if(!f)return fetch(q);if(f.p){const r=await fetch(f.p,{headers:{Range:`bytes=${f.o}-${f.o+f.s+27}`}});if(!r.ok)return r;let b=await r.arrayBuffer();if(r.status!=206)b=b.slice(f.o,f.o+f.s+28);return rep(await ACC.dec(a.m,b),n)}
if(!f.m)return fetch(q);const z=[];for(const x of f.m){const r=await fetch(x+(f.c?'?net='+f.h:''));if(!r.ok)throw new Error(r.status);z.push(await r.arrayBuffer())}const b=await new Blob(z).arrayBuffer();return rep(f.c?await ACC.dec(a.m,b):b,n)};
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!='GET'||u.origin!=location.origin||u.searchParams.has('net'))return;e.respondWith((async()=>{
let n=u.pathname.split('/').pop()||'index.html';const page=/html$/.test(n),porte=async()=>(await(await caches.open('meta')).match('porte'))||fetch(q);
if(n=='porte-ok')return new Response('06fb816db1');
const a=await ACC.lire();if(!a||await ACC.fini(a))return page?porte():/^(icone\.png|manifest\.webmanifest)$/.test(n)?fetch(q):new Response('',{status:403});
const c=await cur();if(c){const r=await(await caches.open(c)).match(u.origin+u.pathname.replace(/[^/]*$/,'')+n);if(r)return r}
if(!page&&!/^(photo_\w+\.jpg|refs\.json|modele\d\.bin|ort\.wasm)$/.test(n))return fetch(q);
try{return await direct(n,a,q)}catch(x){L=null;return page?porte():new Response('',{status:503})}})())});
