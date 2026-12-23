// Change the revision whenever any shell file changes. Existing clients finish first.
const prefix='hibi-iphone-test:'+encodeURIComponent(self.registration.scope)+':', cacheName=prefix+'1'
const assets=['./','style.css','app.js','storage.js','parser.js','catalog.js','sets.js','meals.js',
 'public-recipes.js','review.js','kitchen.png','manifest.webmanifest','hibi-180.png','hibi-192.png','hibi-512.png']
const urls=new Set(assets.map(path=>new URL(path,self.registration.scope).href))
self.addEventListener('install',event=>event.waitUntil(
 caches.open(cacheName).then(cache=>cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'}))))
))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 const key=req.url===new URL('index.html',self.registration.scope).href?self.registration.scope:req.url
 if(req.method!=='GET'||!urls.has(key))return
 event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(key))||fetch(req)))
})
