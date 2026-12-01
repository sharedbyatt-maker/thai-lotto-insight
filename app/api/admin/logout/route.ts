import {auditAdminEvent,getSessionToken,revokeAdminSession,clearSessionCookie} from "../../../../lib/admin-auth";
import {sameOrigin} from "../../../../lib/request-security";
import {getAdminSession} from "../../../../lib/admin-auth";
export const dynamic="force-dynamic";
export async function POST(request:Request){
  if(!sameOrigin(request))return Response.json({error:"Forbidden"},{status:403});
  const token=getSessionToken(request),session=await getAdminSession(token);
  await revokeAdminSession(token);
  if(session)await auditAdminEvent(session.id,"admin.logout").catch(()=>{});
  return Response.json({ok:true},{headers:{"Set-Cookie":clearSessionCookie(),"Cache-Control":"no-store"}});
}
