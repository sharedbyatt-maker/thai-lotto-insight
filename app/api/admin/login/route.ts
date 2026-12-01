import {createAdminSession,findAdminByEmail,verifyAdminPassword,sessionCookie,auditAdminEvent,hashAdminRateKey,clearAdminLoginFailures,adminLoginLocked,recordAdminLoginFailure} from "../../../../lib/admin-auth";
import {sameOrigin} from "../../../../lib/request-security";
import {readBoundedRequestBody} from "../../../../lib/http-security";
export const dynamic="force-dynamic";
export async function POST(request:Request){
  if(!sameOrigin(request))return Response.json({error:"Forbidden"},{status:403});
  const parsed=await readBoundedRequestBody(request,{maxBytes:2048});
  if(parsed.response)return parsed.response;
  let body:{email?:unknown;password?:unknown};
  try{body=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid request"},{status:400})}
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  const password=typeof body.password==="string"?body.password:"";
  if(email.length>254||password.length>128)return Response.json({error:"Invalid email or password"},{status:401});
  const ip=request.headers.get("cf-connecting-ip")??"unknown";
  const rateKey=await hashAdminRateKey("login:"+ip);
  if(await adminLoginLocked(rateKey))return Response.json({error:"Too many attempts. Try again in 15 minutes."},{status:429,headers:{"Retry-After":"900","Cache-Control":"no-store"}});
  const user=await findAdminByEmail(email);
  const valid=await verifyAdminPassword(password,user);
  if(!user||!valid){
    await recordAdminLoginFailure(rateKey).catch(()=>{});
    return Response.json({error:"Invalid email or password"},{status:401,headers:{"Cache-Control":"no-store"}});
  }
  await clearAdminLoginFailures(rateKey).catch(()=>{});
  const token=await createAdminSession(user.id);
  await auditAdminEvent(user.id,"admin.login").catch(()=>{});
  return Response.json({ok:true},{headers:{"Set-Cookie":sessionCookie(token),"Cache-Control":"no-store"}});
}
