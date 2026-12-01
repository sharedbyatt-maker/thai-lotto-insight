import {env} from "cloudflare:workers";
import {requireAdminApi,unauthorized,auditAdminEvent} from "../../../../lib/admin-auth";
import {readBoundedRequestBody} from "../../../../lib/http-security";
export const dynamic="force-dynamic";
const fields=["appId","bannerUnitId","nativeUnitId","interstitialUnitId","rewardedUnitId","rewardedInterstitialUnitId","appOpenUnitId"] as const;
export async function GET(request:Request){
 if(!await requireAdminApi(request))return unauthorized();
 const config=await env.DB.prepare("SELECT * FROM v3_mobile_ad_config WHERE id=1").first<Record<string,unknown>>();
 return Response.json({config},{headers:{"Cache-Control":"no-store"}});
}
export async function PUT(request:Request){
 if(!await requireAdminApi(request))return unauthorized();
 const parsed=await readBoundedRequestBody(request,{maxBytes:4096});if(parsed.response)return parsed.response;
 let raw:unknown;try{raw=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid JSON"},{status:400})}
 const x=raw as Record<string,unknown>;
 if(typeof x?.enabled!=="boolean"||typeof x?.testMode!=="boolean")return Response.json({error:"Invalid ad settings"},{status:400});
 const values:string[]=[];
 for(const field of fields){const value=x[field];if(value!==null&&value!==undefined&&value!==""&&(typeof value!=="string"||value.length>180||!/^[a-zA-Z0-9~:/._-]+$/.test(value)))return Response.json({error:"Invalid AdMob field: "+field},{status:400});values.push(typeof value==="string"&&value.trim()?value.trim():"")}
 const appId=values[0];if(appId&&!/^ca-app-pub-\d+~\d+$/.test(appId))return Response.json({error:"AdMob App ID must use the ca-app-pub-…~… format."},{status:400});if(x.enabled&&!appId)return Response.json({error:"Enter an AdMob App ID before enabling mobile ads."},{status:400});if(values.slice(1).some(value=>value&&!/^ca-app-pub-\d+\/\d+$/.test(value)))return Response.json({error:"Each Ad Unit ID must use the ca-app-pub-…/… format."},{status:400});
 const now=new Date().toISOString();
 await env.DB.prepare("UPDATE v3_mobile_ad_config SET enabled=?,test_mode=?,app_id=?,banner_unit_id=?,native_unit_id=?,interstitial_unit_id=?,rewarded_unit_id=?,rewarded_interstitial_unit_id=?,app_open_unit_id=?,updated_at=? WHERE id=1").bind(Number(x.enabled),Number(x.testMode),...values,now).run();
 await auditAdminEvent("primary","mobile_ads.updated",{enabled:x.enabled,testMode:x.testMode,configuredUnits:values.filter(Boolean).length}).catch(()=>{});
 return Response.json({ok:true},{headers:{"Cache-Control":"no-store"}});
}
