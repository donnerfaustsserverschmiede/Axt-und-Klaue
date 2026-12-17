// Only static, same-origin game resources are ever cached. Authentication, API and
// multiplayer traffic are deliberately never intercepted, even while offline.
const CACHE="axt-klaue-pc-shell-v6";
const ASSETS=new Set(["/","/ai.js","/api-transport.js","/app.js","/beta-view.js","/board3d.js","/chat-view.js","/clan-hall.webp","/clan-rules.js","/clan-view.js","/collection-view.js","/cosmetic-avatar-raven.webp","/cosmetic-avatar-wolf.webp","/cosmetic-banner-dragon.webp","/cosmetic-banner-rune.webp","/cosmetic-banner-shield.webp","/cosmetic-frame-jarl.webp","/cosmetic-frame-rune.webp","/cosmetic-frame-shield.webp","/cosmetics.js","/engine.js","/hero-menu.webp","/index.html","/menu.js","/merchant-hall.webp","/merchant.js","/moderation-view.js","/news-banner.webp","/news.js","/nordic-atlas.webp","/pc-app.js","/pc-icon-192.png","/pc-icon-512.png","/pc-manifest.json","/player-card.js","/profile-hall.webp","/profile-view.js","/progress.js","/sound.js","/stone-recording.js","/storm-sea.svg","/style.css","/terrain-islands.webp","/terrain-sea.png","/tutorial-rules.js","/tutorial-view.js"]);
function eligible(request,origin){
 const url=new URL(request.url);
 return request.method==="GET"&&url.origin===origin&&!url.search&&ASSETS.has(url.pathname)&&!request.headers.has("Authorization");
}
if(typeof self!=="undefined"&&self.addEventListener){
 self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll([...ASSETS].map(path=>new Request(path,{cache:"reload"})));
 })()));
 self.addEventListener("activate",event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith("axt-klaue-pc-shell-")&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
 })()));
 self.addEventListener("fetch",event=>{
  if(!eligible(event.request,self.location.origin))return;
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE).catch(()=>null);
   try{
    const response=await fetch(event.request,{cache:"no-cache"});
    if(response.ok&&response.type==="basic"&&!response.redirected)await cache?.put(event.request,response.clone()).catch(()=>{});
    return response;
   }catch(error){const saved=await cache?.match(event.request);if(saved)return saved;throw error}
  })());
 });
}
if(typeof module!=="undefined")module.exports={eligible,ASSETS};
