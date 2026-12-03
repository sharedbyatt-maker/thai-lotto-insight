import {env} from "cloudflare:workers";
import {commercialMonetizationGuard} from "../../../lib/commercial";
import {AD_PLACEMENTS} from "../../../lib/ads";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const placement=new URL(request.url).searchParams.get("placement");
 if(!AD_PLACEMENTS.includes(placement as typeof AD_PLACEMENTS[number]))return Response.json({ads:[]},{headers:{"Cache-Control":"public, max-age=30"}});
 try{
  if(!commercialMonetizationGuard().enabled)return Response.json({ads:[],settings:{adsenseEnabled:false}},{headers:{"Cache-Control":"no-store"}});
  const now=new Date().toISOString();
  const settings=await env.DB.prepare("SELECT ads_enabled,direct_ads_enabled,adsense_enabled,adsense_publisher_id FROM v3_ads_settings WHERE id=1").first<{ads_enabled:number;direct_ads_enabled:number;adsense_enabled:number;adsense_publisher_id:string|null}>();
  if(!settings?.ads_enabled)return Response.json({ads:[],settings:{adsenseEnabled:false}},{headers:{"Cache-Control":"public, max-age=30, stale-while-revalidate=60"}});
  const result=await env.DB.prepare("SELECT id,title,provider,placement,image_url,target_url,alt_text,adsense_slot,device_target,priority FROM v3_ads WHERE status='active' AND placement=? AND (starts_at IS NULL OR starts_at<=?) AND (ends_at IS NULL OR ends_at>=?) ORDER BY priority DESC,created_at DESC LIMIT 4").bind(placement,now,now).all<{results:Record<string,unknown>[]}>();
  const ads=(result.results??[]).filter(ad=>ad.provider==="banner"?!!settings.direct_ads_enabled:!!settings.adsense_enabled);
  return Response.json({ads,settings:{adsenseEnabled:!!settings.adsense_enabled,adsensePublisherId:settings.adsense_publisher_id}},{headers:{"Cache-Control":"public, max-age=30, stale-while-revalidate=60","Vary":"Accept-Encoding"}});
 }catch{return Response.json({ads:[]},{headers:{"Cache-Control":"no-store"}})}
}
