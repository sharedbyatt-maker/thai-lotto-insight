"use client";
import {useEffect,useState} from "react";
type Campaign={id:string;title:string;body:string;target:string;status:string;sent_count:number;failed_count:number;created_at:string;sent_at:string|null};
type Device={platform:string;count:number};
type PushSettings={api_key:string|null;auth_domain:string|null;project_id:string|null;storage_bucket:string|null;messaging_sender_id:string|null;app_id:string|null;vapid_key:string|null};
const input="mt-1 w-full rounded-xl border border-[#34473d] bg-[#0f1b15] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-emerald-300/50";
export function AdminNotifications(){
 const [title,setTitle]=useState(""),[body,setBody]=useState(""),[imageUrl,setImageUrl]=useState(""),[target,setTarget]=useState("all"),[destination,setDestination]=useState("/"),[campaigns,setCampaigns]=useState<Campaign[]>([]),[devices,setDevices]=useState<Device[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[pushSettings,setPushSettings]=useState<PushSettings>({api_key:"",auth_domain:"",project_id:"",storage_bucket:"",messaging_sender_id:"",app_id:"",vapid_key:""}),[fcmConfigured,setFcmConfigured]=useState(false),[savingSettings,setSavingSettings]=useState(false);
 async function load(){const r=await fetch("/api/admin/notifications",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load notification history");setCampaigns(d.campaigns||[]);setDevices(d.devices||[])}
 useEffect(()=>{let active=true;fetch("/api/admin/notifications",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load notification history");if(active){setCampaigns(d.campaigns||[]);setDevices(d.devices||[])}}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Load failed")});fetch("/api/admin/push-settings",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load Firebase settings");if(active){const x=d.settings||{};setPushSettings({api_key:x.api_key||"",auth_domain:x.auth_domain||"",project_id:x.project_id||"",storage_bucket:x.storage_bucket||"",messaging_sender_id:x.messaging_sender_id||"",app_id:x.app_id||"",vapid_key:x.vapid_key||""});setFcmConfigured(!!d.fcmConfigured)}}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Firebase settings unavailable")});return()=>{active=false}},[]);
 async function savePushSettings(e:React.FormEvent){e.preventDefault();setSavingSettings(true);setError("");setMessage("");try{const r=await fetch("/api/admin/push-settings",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({apiKey:pushSettings.api_key,authDomain:pushSettings.auth_domain,projectId:pushSettings.project_id,storageBucket:pushSettings.storage_bucket,messagingSenderId:pushSettings.messaging_sender_id,appId:pushSettings.app_id,vapidKey:pushSettings.vapid_key})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Firebase settings could not be saved");setMessage(d.configured?"Firebase web push settings saved.":"Settings saved; complete all required Firebase fields to enable web push.");}catch(e){setError(e instanceof Error?e.message:"Settings save failed")}finally{setSavingSettings(false)}}
 async function requestCampaign(payload: object) {
  const response = await fetch("/api/admin/notifications", {
   method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Notification send failed");
  return data as {id:string;status:string;sent:number;failed:number};
 }
 async function deliver(id: string) {
  let page;
  do {
   page = await requestCampaign({campaignId:id});
   setMessage(`Sent: ${page.sent} · Failed: ${page.failed}`);
  } while(page.status==="queued");
  if(page.status==="no_subscribers")setMessage("No subscribed devices match this audience.");
 }
 async function send(e: React.FormEvent) {
  e.preventDefault();
  if(!window.confirm("Send this notification to the selected subscribed audience now?"))return;
  setBusy(true);setError("");setMessage("");
  try {
   const campaign = await requestCampaign({title,body,target,link:destination,imageUrl});
   setTitle("");setBody("");setImageUrl("");
   await deliver(campaign.id);
  } catch(e) {
   setError(e instanceof Error?e.message:"Send failed");
  } finally {
   await load().catch(()=>{});
   setBusy(false);
  }
 }
 async function resume(id: string) {
  setBusy(true);setError("");setMessage("");
  try {await deliver(id)} catch(e) {setError(e instanceof Error?e.message:"Send failed")}
  finally {await load().catch(()=>{});setBusy(false)}
 }
 const total=devices.reduce((n,x)=>n+x.count,0);
 return <div className="space-y-5">{(error||message)&&<div role="status" className={"rounded-xl p-3 text-sm "+(error?"border border-red-400/20 bg-red-400/10 text-red-200":"border border-emerald-300/20 bg-emerald-300/10 text-emerald-200")}>{error||message}</div>}
 <section className="grid gap-3 sm:grid-cols-3"><div className="rounded-2xl border border-[#293b33] bg-[#14221d] p-4"><p className="text-sm text-slate-400">Subscribed devices</p><b className="mt-2 block text-2xl">{total}</b></div>{["web","android"].map(platform=><div key={platform} className="rounded-2xl border border-[#293b33] bg-[#14221d] p-4"><p className="text-sm capitalize text-slate-400">{platform} subscribers</p><b className="mt-2 block text-2xl">{devices.find(x=>x.platform===platform)?.count??0}</b></div>)}</section>
 <section className="rounded-2xl border border-[#293b33] bg-[#14221d] p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">Firebase connection</h2><p className="mt-1 text-sm text-slate-400">Paste the Firebase Web App config and Web Push certificate key. The service-account JSON stays in Cloudflare Secrets.</p></div><span className={"rounded-full px-3 py-1 text-xs font-bold "+(fcmConfigured?"bg-emerald-300/10 text-emerald-200":"bg-amber-300/10 text-amber-100")}>{fcmConfigured?"FCM server secret set":"FCM server secret missing"}</span></div><form onSubmit={savePushSettings} className="mt-4 grid gap-3 sm:grid-cols-2">{([["api_key","Firebase API Key"],["auth_domain","Auth Domain"],["project_id","Project ID"],["storage_bucket","Storage Bucket"],["messaging_sender_id","Messaging Sender ID"],["app_id","Firebase Web App ID"],["vapid_key","Web Push VAPID Public Key"]] as const).map(([key,label])=><label key={key} className="block text-sm">{label}<input className={input} value={pushSettings[key]??""} onChange={e=>setPushSettings({...pushSettings,[key]:e.target.value})} type={key==="vapid_key"?"password":"text"} autoComplete="off"/></label>)}<div className="flex items-end"><button disabled={savingSettings} className="rounded-xl bg-slate-600 px-5 py-2.5 text-sm font-bold text-[#18251e] transition hover:bg-[#e1c98f] disabled:opacity-50">{savingSettings?"Saving…":"Save Firebase settings"}</button></div></form></section>
 <section className="rounded-2xl border border-[#293b33] bg-[#14221d] p-5"><h2 className="text-lg font-bold">Compose notification</h2><p className="mt-1 text-sm text-slate-400">Only devices that have opted in can receive push notifications.</p><form onSubmit={send} className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm sm:col-span-2">Title<input className={input} required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} placeholder="New Thai lottery results are available"/></label><label className="text-sm sm:col-span-2">Message<textarea className={input} required maxLength={300} rows={3} value={body} onChange={e=>setBody(e.target.value)} placeholder="Open ThaiLotto Insight to view the latest results."/></label><label className="text-sm sm:col-span-2">Image URL (optional)<input className={input} type="url" maxLength={2048} value={imageUrl} onChange={e=>setImageUrl(e.target.value)}/></label><label className="text-sm">Audience<select className={input} value={target} onChange={e=>setTarget(e.target.value)}><option value="all">All subscribed users</option><option value="android">Android app only</option><option value="web">Website only</option></select></label><label className="text-sm">Open destination<select className={input} value={destination} onChange={e=>setDestination(e.target.value)}><option value="/">Home</option><option value="/2-digit">2 Digit</option><option value="/my-tickets">My Ticket</option></select></label><div className="sm:col-span-2"><button disabled={busy||total===0} className="rounded-xl bg-[#d4b978] px-5 py-2.5 text-sm font-bold text-[#18251e] transition hover:bg-[#e1c98f] disabled:opacity-50">{busy?"Sending…":"Send notification now"}</button></div></form></section>
 <section id="history" className="rounded-2xl border border-[#293b33] bg-[#14221d] p-5"><div className="flex items-center justify-between"><h2 className="text-lg font-bold">Recent notifications</h2><button onClick={()=>load().catch(e=>setError(e.message))} className="text-sm text-emerald-200">Refresh</button></div><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="text-slate-400"><tr><th className="py-2">Message</th><th>Audience</th><th>Status</th><th>Sent</th><th>Failed</th><th>Date</th></tr></thead><tbody>{campaigns.map(c=><tr key={c.id} className="border-t border-[#293b33]"><td className="py-3"><b>{c.title}</b><p className="max-w-xs truncate text-xs text-slate-400">{c.body}</p></td><td className="capitalize">{c.target}</td><td className="capitalize">{c.status}</td><td>{c.sent_count}</td><td>{c.failed_count}</td><td>{new Date(c.created_at).toLocaleString()}</td></tr>)}{!campaigns.length&&<tr><td colSpan={6} className="py-6 text-center text-slate-400">No notifications sent yet.</td></tr>}</tbody></table></div>{campaigns.filter(c=>c.status==="queued").map(c=><button key={c.id} type="button" className="mt-3 block rounded-lg border px-3 py-2" disabled={busy} onClick={()=>void resume(c.id)}>Resume {c.title}</button>)}</section></div>
}
