import{env}from"cloudflare:workers";
async function hash(value:string){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("")}
const localRateCounters=new Map<string,{count:number;resetAt:number}>();
export function consumeLocalRateLimit(identifier:string,limit=20,windowMs=3_600_000,now=Date.now()){
  const windowStart=Math.floor(now/windowMs)*windowMs,key=`${identifier}:${windowStart}`;
  for(const [entry,value] of localRateCounters)if(value.resetAt<=now)localRateCounters.delete(entry);
  const current=localRateCounters.get(key)??{count:0,resetAt:windowStart+windowMs};
  current.count++;localRateCounters.set(key,current);
  return{allowed:current.count<=limit,retryAfterSeconds:Math.max(1,Math.ceil((current.resetAt-now)/1000))};
}
export async function consumeRateLimit(request:Request,action:string,limit=20,windowMs=3_600_000){
  const now=Date.now(),windowStart=new Date(Math.floor(now/windowMs)*windowMs).toISOString(),raw=request.headers.get("cf-connecting-ip")??request.headers.get("x-real-ip")??"anonymous",identifier=await hash(`${action}:${raw}`),updatedAt=new Date(now).toISOString();
  try{
    await env.DB.prepare("INSERT INTO v3_api_rate_limits(identifier_hash,action,window_start,count,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(identifier_hash,action,window_start) DO UPDATE SET count=count+1,updated_at=excluded.updated_at").bind(identifier,action,windowStart,1,updatedAt).run();
    const row=await env.DB.prepare("SELECT count FROM v3_api_rate_limits WHERE identifier_hash=? AND action=? AND window_start=?").bind(identifier,action,windowStart).first<{count:number}>();
    return{allowed:Number(row?.count??1)<=limit,retryAfterSeconds:Math.max(1,Math.ceil((new Date(windowStart).getTime()+windowMs-now)/1000))};
  }catch(error){
    console.warn("[rate-limit] D1 unavailable; using isolate-local fallback.",{action,error:error instanceof Error?error.message:String(error)});
    return consumeLocalRateLimit(`${action}:${identifier}`,limit,windowMs,now);
  }
}
export async function acquireJobLock(jobKey:string,ttlMs=600_000){const owner=crypto.randomUUID(),now=new Date(),until=new Date(now.getTime()+ttlMs).toISOString();const row=await env.DB.prepare("INSERT INTO v3_job_locks(job_key,owner_token,locked_until,updated_at) VALUES(?,?,?,?) ON CONFLICT(job_key) DO UPDATE SET owner_token=excluded.owner_token,locked_until=excluded.locked_until,updated_at=excluded.updated_at WHERE v3_job_locks.locked_until<=excluded.updated_at RETURNING owner_token").bind(jobKey,owner,until,now.toISOString()).first<{owner_token:string}>();return row?.owner_token===owner?owner:null}
export async function releaseJobLock(jobKey:string,owner:string){await env.DB.prepare("DELETE FROM v3_job_locks WHERE job_key=? AND owner_token=?").bind(jobKey,owner).run()}
