import {env} from "cloudflare:workers";
import {readBoundedRequestBody} from "../../../../lib/http-security";
export const dynamic="force-dynamic";
function sameSite(request:Request){const origin=request.headers.get("origin");if(!origin)return true;try{return new URL(origin).origin===new URL(request.url).origin}catch{return false}}
export async function POST(request:Request){
 if(!sameSite(request))return Response.json({error:"Cross-origin registration is not allowed"},{status:403});
 const parsed=await readBoundedRequestBody(request,{maxBytes:8192});if(parsed.response)return parsed.response;
 let raw:unknown;try{raw=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid JSON"},{status:400})}
 const x=raw as Record<string,unknown>;
 if(!x||typeof x!=="object"||typeof x.token!=="string"||x.token.length<40||x.token.length>4096||!(x.platform==="web"||x.platform==="android")||typeof x.deviceId!=="string"||!/^[a-zA-Z0-9_-]{8,100}$/.test(x.deviceId))return Response.json({error:"Invalid device registration"},{status:400});
 const now=new Date().toISOString(),userAgent=(request.headers.get("user-agent")||"").slice(0,300);
 await env.DB.prepare("INSERT INTO v3_push_devices(id,token,platform,device_id,user_agent,active,created_at,updated_at) VALUES(?,?,?,?,?,1,?,?) ON CONFLICT(token) DO UPDATE SET platform=excluded.platform,device_id=excluded.device_id,user_agent=excluded.user_agent,active=1,updated_at=excluded.updated_at").bind(crypto.randomUUID(),x.token,x.platform,x.deviceId,userAgent,now,now).run();
 return Response.json({ok:true},{headers:{"Cache-Control":"no-store"}});
}
export async function DELETE(request:Request){
 if(!sameSite(request))return Response.json({error:"Cross-origin registration is not allowed"},{status:403});
 const parsed=await readBoundedRequestBody(request,{maxBytes:8192});if(parsed.response)return parsed.response;
 let raw:unknown;try{raw=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid JSON"},{status:400})}
 const x=raw as Record<string,unknown>;
 if(typeof x?.token!=="string"||x.token.length<40||x.token.length>4096)return Response.json({error:"Invalid device token"},{status:400});
 await env.DB.prepare("DELETE FROM v3_push_devices WHERE token=?").bind(x.token).run();
 return Response.json({ok:true},{headers:{"Cache-Control":"no-store"}});
}
