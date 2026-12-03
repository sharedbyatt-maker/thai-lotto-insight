import {env} from "cloudflare:workers";
import {commercialMonetizationGuard} from "../../../../lib/commercial";
export const dynamic="force-dynamic";
export async function GET(){
 const config=await env.DB.prepare("SELECT enabled,test_mode,app_id,banner_unit_id,native_unit_id,interstitial_unit_id,rewarded_unit_id,rewarded_interstitial_unit_id,app_open_unit_id FROM v3_mobile_ad_config WHERE id=1").first<Record<string,unknown>>();
 const allowed = config && (config.test_mode === 1 || commercialMonetizationGuard().enabled);
 return Response.json({ads:allowed ? config : {enabled:0,test_mode:1}},{headers:{"Cache-Control":"public, max-age=60, stale-while-revalidate=120"}});
}
