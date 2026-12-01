import {env} from "cloudflare:workers";
import {requireAdminApi,unauthorized,auditAdminEvent} from "../../../../lib/admin-auth";
import {readBoundedRequestBody} from "../../../../lib/http-security";
export const dynamic="force-dynamic";
const fields=["apiKey","authDomain","projectId","storageBucket","messagingSenderId","appId","vapidKey"] as const;
export async function GET(request:Request){
 if(!await requireAdminApi(request))return unauthorized();
 const [settings]=await Promise.all([env.DB.prepare("SELECT api_key,auth_domain,project_id,storage_bucket,messaging_sender_id,app_id,vapid_key,updated_at FROM v3_push_settings WHERE id=1").first<Record<string,unknown>>()]);
 return Response.json({settings,fcmConfigured:!!env.FCM_SERVICE_ACCOUNT_JSON},{headers:{"Cache-Control":"no-store"}});
}
export async function PUT(request:Request){
 if(!await requireAdminApi(request))return unauthorized();
 const parsed=await readBoundedRequestBody(request,{maxBytes:4096});if(parsed.response)return parsed.response;
 let raw:unknown;try{raw=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid JSON"},{status:400})}
 const x=raw as Record<string,unknown>,values:string[]=[];
 for(const field of fields){const value=x?.[field];if(value!==undefined&&value!==null&&(typeof value!=="string"||value.length>512))return Response.json({error:"Invalid Firebase setting: "+field},{status:400});values.push(typeof value==="string"?value.trim():"")}
 const [apiKey,authDomain,projectId,storageBucket,senderId,appId,vapidKey]=values;
 if(apiKey&&!/^[A-Za-z0-9_-]{20,256}$/.test(apiKey))return Response.json({error:"Firebase API key format is invalid."},{status:400});
 if(projectId&&!/^[a-z0-9-]{3,100}$/.test(projectId))return Response.json({error:"Firebase project ID format is invalid."},{status:400});
 if(senderId&&!/^\d{5,24}$/.test(senderId))return Response.json({error:"Firebase messaging sender ID must be numeric."},{status:400});
 if(appId&&!/^1:\d{5,24}:web:[a-f0-9]+$/i.test(appId))return Response.json({error:"Firebase Web App ID format is invalid."},{status:400});
 if(vapidKey&&!/^[A-Za-z0-9_-]{80,100}$/.test(vapidKey))return Response.json({error:"Web Push VAPID key format is invalid."},{status:400});
 if(authDomain&&!/^[a-z0-9.-]+$/i.test(authDomain))return Response.json({error:"Firebase auth domain is invalid."},{status:400});
 if(storageBucket&&!/^[a-z0-9._-]+$/i.test(storageBucket))return Response.json({error:"Firebase storage bucket is invalid."},{status:400});
 const now=new Date().toISOString();
 await env.DB.prepare("UPDATE v3_push_settings SET api_key=?,auth_domain=?,project_id=?,storage_bucket=?,messaging_sender_id=?,app_id=?,vapid_key=?,updated_at=? WHERE id=1").bind(...values,now).run();
 await auditAdminEvent("primary","push.settings_updated",{configured:!!(apiKey&&projectId&&senderId&&appId&&vapidKey)}).catch(()=>{});
 return Response.json({ok:true,configured:!!(apiKey&&projectId&&senderId&&appId&&vapidKey)},{headers:{"Cache-Control":"no-store"}});
}
