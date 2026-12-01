import {createInitialAdmin,createAdminSession,sessionCookie,adminExists,auditAdminEvent,hashAdminRateKey,recordAdminLoginFailure,adminLoginLocked} from "../../../../lib/admin-auth";
import {sameOrigin} from "../../../../lib/request-security";
import {readBoundedRequestBody} from "../../../../lib/http-security";
export const dynamic="force-dynamic";
export async function POST(request:Request){
  try{
  if(!sameOrigin(request))return Response.json({error:"Forbidden"},{status:403});
  if(await adminExists())return Response.json({error:"Admin is already initialized"},{status:409});
  const ip=request.headers.get("cf-connecting-ip")??"unknown",rateKey=await hashAdminRateKey("setup:"+ip);
  if(await adminLoginLocked(rateKey))return Response.json({error:"Too many attempts. Try again in 15 minutes."},{status:429,headers:{"Retry-After":"900","Cache-Control":"no-store"}});
  const parsed=await readBoundedRequestBody(request,{maxBytes:4096});
  if(parsed.response)return parsed.response;
  let body:{email?:unknown;password?:unknown;bootstrapToken?:unknown};
  try{body=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid request"},{status:400})}
  const token=typeof body.bootstrapToken==="string"?body.bootstrapToken:"";
  const result=await createInitialAdmin(typeof body.email==="string"?body.email:"",typeof body.password==="string"?body.password:"",token);
  if(!result.ok){
    if(result.reason==="invalid_setup_token"){await recordAdminLoginFailure(rateKey).catch(()=>{});return Response.json({error:"Setup token is invalid"},{status:401})}
    return Response.json({error:result.reason==="already_initialized"?"Admin is already initialized":result.reason==="storage_error"?"Admin setup could not be saved. Check the D1 migration and retry.":"Email or password does not meet the requirements"},{status:result.reason==="already_initialized"?409:result.reason==="storage_error"?503:400});
  }
  const session=await createAdminSession(result.adminId);
  await auditAdminEvent(result.adminId,"admin.initialized",{email:String(body.email).toLowerCase()}).catch(()=>{});
  return Response.json({ok:true},{headers:{"Set-Cookie":sessionCookie(session),"Cache-Control":"no-store"}});
  }catch(error){console.error("Admin setup request failed",error);return Response.json({error:"Admin setup failed on the server. Check Worker logs; the account may already have been created. Refresh /admin/setup before retrying."},{status:500,headers:{"Cache-Control":"no-store"}})}
}
