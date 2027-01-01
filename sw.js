const CACHE='training-log-157';const ASSETS=['./','./index.html','./style.css','./app.js','./auto-reduction.js','./session-result.js','./next-weight.js','./machine-migration.js','./exercise-list.js','./exercise-editor.js','./categories.js','./backup.js','./recovery.js','./notes.js','./variations.js','./history-variations.js','./variation-validation.js','./targets.js','./timer.js','./interval-audio.js','./workout-display.js','./storage.js','./core.js','./progression.js','./partial-progression.js','./session.js','./stack.js','./analysis.js','./bodyweight.js','./volume.js','./planning.js','./guard.js','./records.js','./history-edit.js','./plan-settings.js','./manifest.webmanifest','./icon.svg','./icon-180.png','./icon-192.png','./icon-512.png'];
const assetURLs=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('training-log-')&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 const url=new URL(e.request.url);url.search='';url.hash='';
 const key=e.request.mode==='navigate'?new URL('./index.html',self.registration.scope).href:url.href;
 if(!assetURLs.has(key))return;
 e.respondWith(caches.open(CACHE).then(c=>c.match(key)).then(r=>r??Response.error()));
});
