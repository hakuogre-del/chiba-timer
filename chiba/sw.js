const CACHE='chiba-auto-20261227-v10';
/* 12/27：開いたら必ず新しい版が出るようにした。画面の中身（PAGES）はネットを先に見て、つながらないときだけ保存した版を使う。
   映像（MEDIA）は大きいので、端末にあれば写して使い、取り直さない。映像を差し替えるときはファイル名を変える */
const PAGES=['./','./index.html','./app-template.txt','./manifest.json'];
const MEDIA=['./video.mp4','./intro.mp4','../icon-192.png','../icon-512.png'];
const PAGEURL=new Set(PAGES.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(CACHE);
 await Promise.all([...PAGES.map(f=>c.add(new Request(f,{cache:'reload'}))),
  ...MEDIA.map(async f=>{const u=new URL(f,self.registration.scope).href,old=await caches.match(u);if(old&&old.ok&&old.status===200)await c.put(u,old);else await c.add(new Request(u,{cache:'reload'}))})]);
 await self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const olds=(await caches.keys()).filter(k=>k.startsWith('chiba-auto-')&&k!==CACHE);
 await Promise.all(olds.map(k=>caches.delete(k)));await self.clients.claim();})())});
async function page(req,url){const c=await caches.open(CACHE),hit=await c.match(url);
 const net=fetch(url,{cache:'no-cache'}).then(async r=>{if(!r.ok)throw Error(r.status);await c.put(url,r.clone());return r});
 if(!hit)return net;net.catch(()=>{});
 return Promise.race([net.catch(()=>hit),new Promise(r=>setTimeout(()=>r(hit),6000))])}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const p=u.origin+u.pathname;if(PAGEURL.has(p))e.respondWith(page(e.request,p).then(r=>r.clone()));
 else e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
