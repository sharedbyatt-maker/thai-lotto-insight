import {createInitialAdmin,createAdminSession,sessionCookie,adminExists,auditAdminEvent,hashAdminRateKey,recordAdminLoginFailure,adminLoginLocked} from "../../../../lib/admin-auth";
import {sameOrigin} from "../../../../lib/request-security";
import {readBoundedRequestBody} from "../../../../lib/http-security";
export const dynamic="force-dynamic";
export async function POST(request:Request){
  let stage="origin_check";
  try{
  if(!sameOrigin(request))return Response.json({error:"Forbidden"},{status:403});
  stage="admin_exists_check";
  if(await adminExists())return Response.json({error:"Admin is already initialized"},{status:409});
  const ip=request.headers.get("cf-connecting-ip")??"unknown",rateKey=await hashAdminRateKey("setup:"+ip);
  if(await adminLoginLocked(rateKey))return Response.json({error:"Too many attempts. Try again in 15 minutes."},{status:429,headers:{"Retry-After":"900","Cache-Control":"no-store"}});
  stage="read_request_body";
  const parsed=await readBoundedRequestBody(request,{maxBytes:4096});
  if(parsed.response)return parsed.response;
  let body:{email?:unknown;password?:unknown;bootstrapToken?:unknown};
  try{body=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid request"},{status:400})}
  const token=typeof body.bootstrapToken==="string"?body.bootstrapToken:"";
  stage="create_initial_admin";
  const result=await createInitialAdmin(typeof body.email==="string"?body.email:"",typeof body.password==="string"?body.password:"",token);
  if(!result.ok){
    if(result.reason==="invalid_setup_token"){await recordAdminLoginFailure(rateKey).catch(()=>{});return Response.json({error:"Setup token is invalid"},{status:401})}
    return Response.json({error:result.reason==="already_initialized"?"Admin is already initialized":result.reason==="storage_error"?"Admin setup could not be saved to D1. Check Worker logs.":result.reason==="password_hash_error"?"The Worker could not securely hash the password. Check Worker logs; do not retry yet.":result.reason==="setup_config_error"?"The Worker could not read its bootstrap secret binding. Check the Production Worker configuration; do not retry yet.":"Email or password does not meet the requirements"},{status:result.reason==="already_initialized"?409:result.reason==="storage_error"||result.reason==="password_hash_error"||result.reason==="setup_config_error"?503:400});
  }
  stage="create_admin_session";
  const session=await createAdminSession(result.adminId);
  stage="audit_admin_event";
  await auditAdminEvent(result.adminId,"admin.initialized",{email:String(body.email).toLowerCase()}).catch(()=>{});
  return Response.json({ok:true},{headers:{"Set-Cookie":sessionCookie(session),"Cache-Control":"no-store"}});
  }catch(error){console.error("Admin setup request failed at stage:",stage,error);return Response.json({error:"Admin setup failed on the server (stage: "+stage+"). Do not retry yet; check Worker logs."},{status:500,headers:{"Cache-Control":"no-store"}})}
}
