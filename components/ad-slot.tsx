"use client";
import {useEffect,useState} from "react";
type Placement="site_top"|"home_inline"|"results_inline"|"site_footer";
type Ad={id:string;title:string;provider:"banner"|"adsense";image_url:string|null;target_url:string|null;alt_text:string|null;adsense_slot:string|null;device_target:"all"|"mobile"|"desktop"};
type Payload={ads:Ad[];settings?:{adsenseEnabled:boolean;adsensePublisherId:string|null}};
const consentKey="tl-cookie-consent";
declare global{interface Window{adsbygoogle?:unknown[]}}
function useAdConsent(){const[value,setValue]=useState(false);useEffect(()=>{const read=()=>setValue(localStorage.getItem(consentKey)==="accepted");read();window.addEventListener("tl-consent-change",read);window.addEventListener("storage",read);return()=>{window.removeEventListener("tl-consent-change",read);window.removeEventListener("storage",read)}},[]);return value}
export function AdSlot({placement}:{placement:Placement}){const consent=useAdConsent(),[payload,setPayload]=useState<Payload|null>(null),[mobile,setMobile]=useState(false);
 useEffect(()=>{const media=window.matchMedia("(max-width: 767px)"),update=()=>setMobile(media.matches);update();media.addEventListener("change",update);return()=>media.removeEventListener("change",update)},[]);
 useEffect(()=>{if(!consent){setPayload(null);return}let active=true;fetch("/api/ads?placement="+placement).then(r=>r.ok?r.json():null).then(data=>{if(active)setPayload(data)}).catch(()=>{if(active)setPayload(null)});return()=>{active=false}},[consent,placement]);
 const ad=payload?.ads?.find(item=>item.device_target==="all"||(item.device_target==="mobile"&&mobile)||(item.device_target==="desktop"&&!mobile));
 if(!consent||!ad)return null;
 if(ad.provider==="banner"&&ad.image_url&&ad.target_url)return <aside aria-label="Advertisement" className="mx-auto my-3 w-full max-w-6xl px-4"><a href={ad.target_url} target="_blank" rel="sponsored nofollow noopener noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 bg-white text-center"><img src={ad.image_url} alt={ad.alt_text??ad.title} loading="lazy" className="mx-auto max-h-36 w-full object-contain"/></a><span className="sr-only">Advertisement</span></aside>;
 if(ad.provider==="adsense"&&payload?.settings?.adsenseEnabled&&payload.settings.adsensePublisherId&&ad.adsense_slot)return <AdSenseSlot key={ad.id} publisher={payload.settings.adsensePublisherId} slot={ad.adsense_slot}/>;
 return null;
}
function AdSenseSlot({publisher,slot}:{publisher:string;slot:string}){useEffect(()=>{const id="google-adsense-script";let script=document.getElementById(id) as HTMLScriptElement|null;if(!script){script=document.createElement("script");script.id=id;script.async=true;script.crossOrigin="anonymous";script.src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client="+encodeURIComponent(publisher);document.head.appendChild(script)}try{window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.push({})}catch{/* Ad blocker or an unavailable inventory is non-fatal. */}},[publisher,slot]);return <aside aria-label="Advertisement" className="mx-auto my-4 min-h-20 w-full max-w-6xl px-4"><ins className="adsbygoogle block" style={{display:"block"}} data-ad-client={publisher} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true"/></aside>}
