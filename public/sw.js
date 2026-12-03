const CACHE="thai-lotto-shell-v2",OFFLINE="/offline.html",STATIC_DESTINATIONS=new Set(["script","style","image","font"]);
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([OFFLINE,"/favicon.svg"])).then(()=>self.skipWaiting()))});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("thai-lotto-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",event=>{
  const request=event.request;if(request.method!=="GET")return;
  const url=new URL(request.url);if(url.origin!==self.location.origin||url.pathname.startsWith("/api/"))return;
  if(request.mode==="navigate"){
    event.respondWith(fetch(request).catch(async()=>await caches.match(OFFLINE)));return;
  }
  if(!STATIC_DESTINATIONS.has(request.destination))return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE),cached=await cache.match(request);if(cached)return cached;try{const response=await fetch(request);if(response.ok&&response.type==="basic"&&!response.headers.get("cache-control")?.includes("no-store"))await cache.put(request,response.clone());return response}catch{return cached??Response.error()}})());
});
self.addEventListener("push",event=>{
  let message;
  try{message=event.data?.json()}catch{return}
  const data=message?.data;
  if(typeof data?.title!=="string"||typeof data?.body!=="string")return;
  event.waitUntil(self.registration.showNotification(data.title,{
    body:data.body,icon:"/favicon.svg",tag:data.campaignId,image:data.imageUrl,data:{link:data.link},
  }));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const target=new URL(event.notification.data?.link||"/my-tickets",self.location.origin);
    if(target.origin!==self.location.origin)return;
    const clients=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const client=clients.find(item=>item.url===target.href)??clients[0];
    if(client){
      if(client.url!==target.href)await client.navigate(target.href);
      return client.focus();
    }
    return self.clients.openWindow(target.href);
  })());
});
