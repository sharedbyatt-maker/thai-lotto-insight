"use client";
import {useState} from "react";
type FirebaseMessaging={getToken:(options:{vapidKey:string;serviceWorkerRegistration:ServiceWorkerRegistration})=>Promise<string>};
type FirebaseCompat={apps:unknown[];initializeApp:(config:unknown)=>void;messaging:()=>FirebaseMessaging};
declare global{interface Window{firebase?:FirebaseCompat}}
function loadScript(src:string){return new Promise<void>((resolve,reject)=>{if(document.querySelector('script[src="'+src+'"]')){resolve();return}const script=document.createElement("script");script.src=src;script.async=true;script.onload=()=>resolve();script.onerror=()=>reject(new Error("Could not load notification service"));document.head.appendChild(script)})}
export function PushNotificationOptIn(){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 async function enable(){
  setBusy(true);setMessage("");
  try{
   if(!("Notification" in window)||!("serviceWorker" in navigator))throw new Error("This browser does not support push notifications.");
   const permission=await Notification.requestPermission();if(permission!=="granted")throw new Error("Notification permission was not granted.");
   const response=await fetch("/api/push/config",{cache:"no-store"}),config=await response.json();if(!response.ok||!config.enabled||!config.firebase||!config.vapidKey)throw new Error("Push notifications are not configured yet.");
   await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
   const firebase=window.firebase;if(!firebase)throw new Error("Firebase messaging could not be initialized.");
   if(!firebase.apps.length)firebase.initializeApp(config.firebase);
   const registration=await navigator.serviceWorker.register("/firebase-messaging-sw.js",{scope:"/"});
   const token=await firebase.messaging().getToken({vapidKey:config.vapidKey,serviceWorkerRegistration:registration});if(!token)throw new Error("The browser did not issue a push token.");
   let deviceId=localStorage.getItem("thai-lotto-push-device");if(!deviceId){deviceId=crypto.randomUUID();localStorage.setItem("thai-lotto-push-device",deviceId)}
   const saved=await fetch("/api/push/register",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token,platform:"web",deviceId})});const result=await saved.json();if(!saved.ok)throw new Error(result.error||"Could not register this browser.");
   setMessage("Notifications enabled on this browser.");
  }catch(error){setMessage(error instanceof Error?error.message:"Could not enable notifications.")}finally{setBusy(false)}
 }
 return <section className="mx-auto my-5 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfe5df] bg-white px-4 py-3"><div><b className="text-sm text-[#20352b]">Get ThaiLotto updates</b><p className="mt-0.5 text-xs text-[#718078]">{message||"Enable browser notifications for new results and important updates."}</p></div><button type="button" onClick={enable} disabled={busy} className="rounded-xl bg-[#123b2e] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy?"Enabling…":"Enable notifications"}</button></section>
}
