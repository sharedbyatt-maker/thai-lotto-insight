import {env} from "cloudflare:workers";
import {requireAdminApi,unauthorized,auditAdminEvent} from "../../../../lib/admin-auth";
import {validateAdInput} from "../../../../lib/ads";
import {readBoundedRequestBody} from "../../../../lib/http-security";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 if(!await requireAdminApi(request))return unauthorized();
 const [ads,settings]=await Promise.all([
  env.DB.prepare("SELECT * FROM v3_ads ORDER BY priority DESC,created_at DESC").all<{results:Record<string,unknown>[]}>(),
  env.DB.prepare("SELECT * FROM v3_ads_settings WHERE id=1").first()
 ]);
 return Response.json({ads:ads.results??[],settings},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
 if(!await requireAdminApi(request))return unauthorized();
 const parsed=await readBoundedRequestBody(request,{maxBytes:8192});if(parsed.response)return parsed.response;
 let raw:unknown;try{raw=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid JSON"},{status:400})}
 const ad=validateAdInput(raw);if(!ad)return Response.json({error:"Invalid ad fields. Banner ads need HTTPS image and destination URLs plus alt text; AdSense ads need a valid slot ID."},{status:400});
 const id=crypto.randomUUID(),now=new Date().toISOString();
 await env.DB.prepare("INSERT INTO v3_ads(id,title,provider,placement,status,image_url,target_url,alt_text,adsense_slot,device_target,starts_at,ends_at,priority,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,ad.title,ad.provider,ad.placement,ad.status,ad.imageUrl,ad.targetUrl,ad.altText,ad.adsenseSlot,ad.deviceTarget,ad.startsAt,ad.endsAt,ad.priority,now,now).run();
 await auditAdminEvent("primary","ads.created",{adId:id,provider:ad.provider,placement:ad.placement}).catch(()=>{});
 return Response.json({ok:true,id},{status:201,headers:{"Cache-Control":"no-store"}});
}
