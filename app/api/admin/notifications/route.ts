import {env} from "cloudflare:workers";
import {requireAdminApi,unauthorized,auditAdminEvent} from "../../../../lib/admin-auth";
import {readBoundedRequestBody} from "../../../../lib/http-security";
import {sendFcmMessage} from "../../../../lib/fcm";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 if(!await requireAdminApi(request))return unauthorized();
 const [campaigns,counts]=await Promise.all([
  env.DB.prepare("SELECT id,title,body,target,link,image_url,status,sent_count,failed_count,created_at,sent_at FROM v3_push_campaigns ORDER BY created_at DESC LIMIT 50").all<{results:Record<string,unknown>[]}>(),
  env.DB.prepare("SELECT platform,COUNT(*) AS count FROM v3_push_devices WHERE active=1 GROUP BY platform").all<{results:{platform:string;count:number}[]}>()
 ]);
 return Response.json({campaigns:campaigns.results??[],devices:counts.results??[]},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
 if(!await requireAdminApi(request))return unauthorized();
 const parsed=await readBoundedRequestBody(request,{maxBytes:4096});if(parsed.response)return parsed.response;
 let raw:unknown;try{raw=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid JSON"},{status:400})}
 const x=raw as Record<string,unknown>;
 const title=typeof x?.title==="string"?x.title.trim():"",body=typeof x?.body==="string"?x.body.trim():"",target=x?.target;
 if(!title||title.length>100||!body||body.length>300||!(target==="all"||target==="web"||target==="android"))return Response.json({error:"Enter a title (1–100 characters), message (1–300 characters), and valid audience."},{status:400});
 const link=typeof x.link==="string"&&x.link.startsWith("/")&&!x.link.startsWith("//")?x.link:"/";
 const imageUrl=typeof x.imageUrl==="string"&&x.imageUrl.startsWith("https://")&&x.imageUrl.length<=2048?x.imageUrl:null;
 const id=crypto.randomUUID(),now=new Date().toISOString();
 await env.DB.prepare("INSERT INTO v3_push_campaigns(id,title,body,target,link,image_url,status,sent_count,failed_count,created_at,sent_at) VALUES(?,?,?,?,?,?,'sending',0,0,?,NULL)").bind(id,title,body,target,link,imageUrl,now).run();
 const rows=await env.DB.prepare("SELECT id,token FROM v3_push_devices WHERE active=1 AND (?='all' OR platform=?) LIMIT 500").bind(target,target).all<{results:{id:string;token:string}[]}>();
 const devices=rows.results??[];
 if(!devices.length){await env.DB.prepare("UPDATE v3_push_campaigns SET status='no_subscribers',sent_at=? WHERE id=?").bind(new Date().toISOString(),id).run();return Response.json({ok:true,id,sent:0,failed:0,message:"No subscribed devices match this audience."},{status:200})}
 let sent=0,failed=0;const invalid:string[]=[];
 for(let i=0;i<devices.length;i+=10){
  const batch=devices.slice(i,i+10);
  const results=await Promise.all(batch.map(async device=>{try{return{device,result:await sendFcmMessage({token:device.token,title,body,link,imageUrl,campaignId:id})}}catch(error){return{device,result:{ok:false as const,invalidToken:false,error:error instanceof Error?error.message:"FCM send failed"}}}}));
  for(const item of results){if(item.result.ok)sent++;else{failed++;if(item.result.invalidToken)invalid.push(item.device.id)}}
 }
 if(invalid.length)await env.DB.batch(invalid.map(deviceId=>env.DB.prepare("DELETE FROM v3_push_devices WHERE id=?").bind(deviceId)));
 const status=sent&&failed?"partial":sent?"sent":"failed",sentAt=new Date().toISOString();
 await env.DB.prepare("UPDATE v3_push_campaigns SET status=?,sent_count=?,failed_count=?,sent_at=? WHERE id=?").bind(status,sent,failed,sentAt,id).run();
 await auditAdminEvent("primary","notification.sent",{campaignId:id,target,sent,failed}).catch(()=>{});
 return Response.json({ok:sent>0,id,status,sent,failed,total:devices.length},{headers:{"Cache-Control":"no-store"}});
}
