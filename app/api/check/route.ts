import {checkTicket,getStoredFullDraw,normalizeTicket,VerifiedDrawUnavailableError} from "../../../lib/full-ticket-checker";
import {consumeRateLimit} from "../../../lib/operational-guards";
import {validateRequestBody} from "../../../lib/http-security";

export async function POST(request:Request){
  try{
    const invalid=validateRequestBody(request,{maxBytes:2048});if(invalid)return invalid;
    const rate=await consumeRateLimit(request,"ticket-check");if(!rate.allowed)return Response.json({status:"error",message:"Too many ticket checks. Please try again shortly."},{status:429,headers:{"Retry-After":String(rate.retryAfterSeconds)}});
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 2048) return Response.json({error:"Request body is too large"},{status:413});
    let body: {ticket?:unknown;date?:unknown};
    try {
      body = JSON.parse(raw);
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid request");
    } catch {
      return Response.json({status:"error",message:"Invalid JSON request"},{status:400});
    }
    const ticket=normalizeTicket(body.ticket);
    const date=typeof body.date==="string"&&body.date.trim()?body.date.trim():undefined;
    const draw=await getStoredFullDraw(date);
    const result=checkTicket(ticket,draw);
    return Response.json({status:"ok",result,draw:{drawDate:draw.drawDate,completeness:draw.completeness,source:draw.source,sourceUrl:draw.sourceUrl,verifiedAt:draw.verifiedAt,servedFrom:"verified_database"}});
  }catch(error){
    const message=error instanceof Error?error.message:"Ticket check failed";
    if(error instanceof VerifiedDrawUnavailableError){
      return Response.json({status:"error",code:error.code,message},{status:404,headers:{"Cache-Control":"no-store"}});
    }
    const invalid=/exactly 6 digits|Unsupported draw date|Invalid draw date/.test(message);
    if(invalid)return Response.json({status:"error",code:"INVALID_TICKET_OR_DATE",message},{status:400});
    console.error("[ticket-check] Request failed.",{
      name:error instanceof Error?error.name:"UnknownError",
      message,
      drawDate: (()=>{try{return typeof body!=="undefined"&&typeof body.date==="string"?body.date:null}catch{return null}})(),
    });
    return Response.json({status:"error",code:"TICKET_CHECK_TEMPORARILY_UNAVAILABLE",message:"Ticket checking is temporarily unavailable. Please try again shortly."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
