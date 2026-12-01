import {env} from "cloudflare:workers";
import {requireAdminApi,unauthorized,auditAdminEvent} from "../../../../../lib/admin-auth";
import {validateAdInput} from "../../../../../lib/ads";
import {readBoundedRequestBody} from "../../../../../lib/http-security";
export const dynamic="force-dynamic";
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
 if(!await requireAdminApi(request))return unauthorized();
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return Response.json({error:"Not found"},{status:404});
 const parsed=await readBoundedRequestBody(request,{maxBytes:8192});if(parsed.response)return parsed.response;
 let raw:unknown;try{raw=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid JSON"},{status:400})}
 const ad=validateAdInput(raw);if(!ad)return Response.json({error:"Invalid ad fields"},{status:400});
 const now=new Date().toISOString(),result=await env.DB.prepare("UPDATE v3_ads SET title=?,provider=?,placement=?,status=?,image_url=?,target_url=?,alt_text=?,adsense_slot=?,device_target=?,starts_at=?,ends_at=?,priority=?,updated_at=? WHERE id=?").bind(ad.title,ad.provider,ad.placement,ad.status,ad.imageUrl,ad.targetUrl,ad.altText,ad.adsenseSlot,ad.deviceTarget,ad.startsAt,ad.endsAt,ad.priority,now,id).run<{meta?:{changes?:number}}>();
 if((result.meta?.changes??0)===0)return Response.json({error:"Not found"},{status:404});
 await auditAdminEvent("primary","ads.updated",{adId:id,status:ad.status,placement:ad.placement}).catch(()=>{});
 return Response.json({ok:true},{headers:{"Cache-Control":"no-store"}});
}
export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){
 if(!await requireAdminApi(request))return unauthorized();
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return Response.json({error:"Not found"},{status:404});
 const result=await env.DB.prepare("DELETE FROM v3_ads WHERE id=?").bind(id).run<{meta?:{changes?:number}}>();
 if((result.meta?.changes??0)===0)return Response.json({error:"Not found"},{status:404});
 await auditAdminEvent("primary","ads.deleted",{adId:id}).catch(()=>{});
 return Response.json({ok:true},{headers:{"Cache-Control":"no-store"}});
}
