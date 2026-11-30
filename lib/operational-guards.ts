import{env}from"cloudflare:workers";
import{consumeLocalRateLimit}from"./local-rate-limit";
import{logD1WriteAudit}from"./d1-write-audit";

type EdgeRateLimiter={limit(input:{key:string}):Promise<{success:boolean}>};

async function hash(value:string){
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");
}

/**
 * Rate limiting is handled by Cloudflare's edge binding, not D1.
 * The isolate-local hourly counter preserves the application's existing
 * per-action hourly budget as a best-effort secondary guard. The edge binding
 * adds a shared-per-location burst ceiling without consuming D1 write quota.
 */
export async function consumeRateLimit(request:Request,action:string,limit=20,windowMs=3_600_000){
  const now=Date.now();
  const raw=request.headers.get("cf-connecting-ip")??request.headers.get("x-real-ip")??"anonymous";
  const identifier=await hash(`${action}:${raw}`);
  const edge=(env as typeof env & {RATE_LIMITER?:EdgeRateLimiter}).RATE_LIMITER;
  if(edge){
    try{
      const result=await edge.limit({key:identifier});
      if(!result.success)return{allowed:false,retryAfterSeconds:60};
    }catch(error){
      console.warn("[rate-limit] Cloudflare edge limiter unavailable; using isolate-local fallback.",{
        action,error:error instanceof Error?error.message:String(error),
      });
    }
  }
  return consumeLocalRateLimit(`${action}:${identifier}`,limit,windowMs,now);
}

export async function acquireJobLock(jobKey:string,ttlMs=600_000){
  const owner=crypto.randomUUID(),now=new Date(),until=new Date(now.getTime()+ttlMs).toISOString();
  const row=await env.DB.prepare("INSERT INTO v3_job_locks(job_key,owner_token,locked_until,updated_at) VALUES(?,?,?,?) ON CONFLICT(job_key) DO UPDATE SET owner_token=excluded.owner_token,locked_until=excluded.locked_until,updated_at=excluded.updated_at WHERE v3_job_locks.locked_until<=excluded.updated_at RETURNING owner_token").bind(jobKey,owner,until,now.toISOString()).first<{owner_token:string}>();
  if(row?.owner_token===owner)logD1WriteAudit("acquire_job_lock",1,{jobKey});
  return row?.owner_token===owner?owner:null;
}
export async function releaseJobLock(jobKey:string,owner:string){
  const result=await env.DB.prepare("DELETE FROM v3_job_locks WHERE job_key=? AND owner_token=?").bind(jobKey,owner).run<{meta?:{rows_written?:number}}>();
  logD1WriteAudit("release_job_lock",result.meta?.rows_written??0,{jobKey});
}
