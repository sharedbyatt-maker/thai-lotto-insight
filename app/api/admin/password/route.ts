import {env} from "cloudflare:workers";
import {getAdminSession,getSessionToken,hashAdminPassword,verifyAdminPassword,validAdminPassword,auditAdminEvent,createAdminSession,sessionCookie} from "../../../../lib/admin-auth";
import {sameOrigin} from "../../../../lib/request-security";
import {readBoundedRequestBody} from "../../../../lib/http-security";
export const dynamic="force-dynamic";
export async function POST(request:Request){
  if(!sameOrigin(request))return Response.json({error:"Forbidden"},{status:403});
  const session=await getAdminSession(getSessionToken(request));
  if(!session)return Response.json({error:"Unauthorized"},{status:401});
  const parsed=await readBoundedRequestBody(request,{maxBytes:2048});if(parsed.response)return parsed.response;
  let body:{currentPassword?:unknown;newPassword?:unknown};try{body=JSON.parse(parsed.body??"")}catch{return Response.json({error:"Invalid request"},{status:400})}
  const user=await env.DB.prepare("SELECT id,email,password_hash,password_salt,password_iterations FROM v3_admin_users WHERE id=? LIMIT 1").bind(session.id).first<{id:string;email:string;password_hash:string;password_salt:string;password_iterations:number}>();
  if(!user||!await verifyAdminPassword(typeof body.currentPassword==="string"?body.currentPassword:"",user))return Response.json({error:"Current password is incorrect"},{status:401});
  const password=typeof body.newPassword==="string"?body.newPassword:"";if(!validAdminPassword(password))return Response.json({error:"New password must be 12–128 characters"},{status:400});
  const hashed=await hashAdminPassword(password),now=new Date().toISOString();
  await env.DB.prepare("UPDATE v3_admin_users SET password_hash=?,password_salt=?,password_iterations=?,updated_at=? WHERE id=?").bind(hashed.hash,hashed.salt,hashed.iterations,now,user.id).run();
  await env.DB.prepare("UPDATE v3_admin_sessions SET revoked_at=? WHERE admin_id=? AND revoked_at IS NULL").bind(now,user.id).run();
  const token=await createAdminSession(user.id);await auditAdminEvent(user.id,"admin.password_changed");
  return Response.json({ok:true},{headers:{"Set-Cookie":sessionCookie(token),"Cache-Control":"no-store"}});
}
