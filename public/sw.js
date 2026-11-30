const CACHE="thai-lotto-shell-v1",OFFLINE="/offline.html";
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([OFFLINE,"/favicon.svg"])).then(()=>self.skipWaiting()))});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",event=>{const request=event.request;if(request.method!=="GET"||request.url.includes("/api/"))return;if(request.mode==="navigate")event.respondWith(fetch(request).catch(()=>caches.match(OFFLINE))) });

self.addEventListener("notificationclick",event=>{event.notification.close();event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(clients=>{const target=clients.find(client=>client.url.includes("/my-tickets"));if(target)return target.focus();return self.clients.openWindow("/my-tickets")}))});
