"use client";
import Image from "next/image";
import {useEffect,useSyncExternalStore,useState} from "react";
type Placement="site_top"|"home_inline"|"results_inline"|"site_footer";
type Ad={id:string;title:string;provider:"banner"|"adsense";image_url:string|null;target_url:string|null;alt_text:string|null;adsense_slot:string|null;device_target:"all"|"mobile"|"desktop"};
type Payload={ads:Ad[];settings?:{adsenseEnabled:boolean;adsensePublisherId:string|null}};
const consentKey="tl-cookie-consent";
declare global{interface Window{adsbygoogle?:unknown[]}}
const readConsent=()=>{try{return localStorage.getItem(consentKey)==="accepted"}catch{return false}};
const subscribeConsent=(listener:()=>void)=>{window.addEventListener("tl-consent-change",listener);window.addEventListener("storage",listener);return()=>{window.removeEventListener("tl-consent-change",listener);window.removeEventListener("storage",listener)}};
function useAdConsent(){return useSyncExternalStore(subscribeConsent,readConsent,()=>false)}
export function AdSlot({placement}:{placement:Placement}){const consent=useAdConsent(),[payload,setPayload]=useState<Payload|null>(null);
 useEffect(()=>{if(!consent)return;let active=true;fetch("/api/ads?placement="+placement).then(r=>r.ok?r.json():null).then(data=>{if(active)setPayload(data)}).catch(()=>{if(active)setPayload(null)});return()=>{active=false}},[consent,placement]);
 if(!consent||!payload?.ads?.length)return null;
 return <aside aria-label="Advertisement" className="mx-auto my-3 w-full max-w-6xl space-y-3 px-4">{payload.ads.map(ad=><div key={ad.id} className={ad.device_target==="mobile"?"block md:hidden":ad.device_target==="desktop"?"hidden md:block":"block"}>{ad.provider==="banner"&&ad.image_url&&ad.target_url?<a href={ad.target_url} target="_blank" rel="sponsored nofollow noopener noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 bg-white text-center"><Image src={ad.image_url} alt={ad.alt_text??ad.title} width={1200} height={180} unoptimized loading="lazy" className="mx-auto max-h-36 w-full object-contain"/></a>:ad.provider==="adsense"&&payload.settings?.adsenseEnabled&&payload.settings.adsensePublisherId&&ad.adsense_slot?<AdSenseSlot publisher={payload.settings.adsensePublisherId} slot={ad.adsense_slot}/>:null}</div>)}</aside>;
}
function AdSenseSlot({publisher,slot}:{publisher:string;slot:string}){useEffect(()=>{const id="google-adsense-script";let script=document.getElementById(id) as HTMLScriptElement|null;if(!script){script=document.createElement("script");script.id=id;script.async=true;script.crossOrigin="anonymous";script.src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client="+encodeURIComponent(publisher);document.head.appendChild(script)}try{window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.push({})}catch{/* Ad blocker or an unavailable inventory is non-fatal. */}},[publisher,slot]);return <div className="min-h-20 w-full"><ins className="adsbygoogle block" style={{display:"block"}} data-ad-client={publisher} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true"/></div>}
