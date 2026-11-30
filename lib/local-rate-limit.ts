const localRateCounters=new Map<string,{count:number;resetAt:number}>();

/** Best-effort per-isolate fallback when the durable D1 limiter cannot write. */
export function consumeLocalRateLimit(identifier:string,limit=20,windowMs=3_600_000,now=Date.now()){
  const windowStart=Math.floor(now/windowMs)*windowMs,key=`${identifier}:${windowStart}`;
  for(const [entry,value] of localRateCounters)if(value.resetAt<=now)localRateCounters.delete(entry);
  const current=localRateCounters.get(key)??{count:0,resetAt:windowStart+windowMs};
  current.count++;localRateCounters.set(key,current);
  return{allowed:current.count<=limit,retryAfterSeconds:Math.max(1,Math.ceil((current.resetAt-now)/1000))};
}
