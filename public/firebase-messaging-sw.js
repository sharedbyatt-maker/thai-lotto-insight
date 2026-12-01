/* Firebase Cloud Messaging background handler. Firebase config is public and fetched at runtime. */
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
let ready;
async function messaging(){
 if(!ready)ready=(async()=>{const r=await fetch("/api/push/config",{cache:"no-store"});if(!r.ok)throw new Error("Push config unavailable");const c=await r.json();if(!c.enabled)return null;if(!firebase.apps.length)firebase.initializeApp(c.firebase);return firebase.messaging()})();
 return ready;
}
self.addEventListener("activate",event=>{event.waitUntil(messaging().catch(()=>null))});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const link=event.notification.data?.link||"/";
 event.waitUntil((async()=>{const target=new URL(link,self.location.origin);if(target.origin!==self.location.origin)return;const clients=await self.clients.matchAll({type:"window",includeUncontrolled:true});for(const client of clients){if("focus" in client){await client.navigate(target.href);return client.focus()}}return self.clients.openWindow(target.href)})());
});
self.addEventListener("message",event=>{if(event.data?.type==="SKIP_WAITING")self.skipWaiting()});
