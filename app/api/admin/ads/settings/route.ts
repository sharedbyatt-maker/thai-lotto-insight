import {env} from "cloudflare:workers";
import {requireAdminApi,unauthorized,auditAdminEvent} from "../../../../../lib/admin-auth";
import {validateAdsSettings} from "../../../../../lib/ads";
import {readBoundedRequestBody} from "../../../../../lib/http-security";
export const dynamic="force-dynamic";
export async function PUT(request:Request){
 if(!await requireAdminApi(request))return unauthorized();
 const parsed=await readBoundedRequestBody(request,{maxBytes:2048});if(parsed.response)return parsed.response;
 let raw:unknown;try{raw=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid JSON"},{status:400})}
 const settings=validateAdsSettings(raw);if(!settings)return Response.json({error:"Invalid settings. AdSense needs a valid ca-pub publisher ID."},{status:400});
 await env.DB.prepare("UPDATE v3_ads_settings SET ads_enabled=?,direct_ads_enabled=?,adsense_enabled=?,adsense_publisher_id=?,updated_at=? WHERE id=1").bind(Number(settings.adsEnabled),Number(settings.directAdsEnabled),Number(settings.adsenseEnabled),settings.adsensePublisherId,new Date().toISOString()).run();
 await auditAdminEvent("primary","ads.settings_updated",{adsEnabled:settings.adsEnabled,directAdsEnabled:settings.directAdsEnabled,adsenseEnabled:settings.adsenseEnabled}).catch(()=>{});
 return Response.json({ok:true},{headers:{"Cache-Control":"no-store"}});
}
