import { env } from "cloudflare:workers";
import { bangkokClock, bangkokDate, isExpectedDrawDate } from "./draw-calendar";
import { fetchOfficialFullDraw } from "./full-ticket-checker";
import { persistFullPrizeDraw } from "./full-prize-store";
import {MIN_HISTORY} from "./analytics";
import { runAnalysisPipeline } from "./engine";
import { GLO_LATEST_API } from "./providers";
import { acquireJobLock, releaseJobLock } from "./operational-guards";
import { logD1WriteAudit } from "./d1-write-audit";

export const IMMUTABLE_2026_09_16_TOP5=["87","06","58","83","61"] as const;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function isDrawSyncWindow(now = new Date()) {
  const bangkok = bangkokClock(now);
  const hour = bangkok.getUTCHours();
  return bangkok.getUTCMinutes() === 0 ||
    (hour >= 14 && hour <= 20 && isExpectedDrawDate(bangkokDate(now)));
}

export function retryDelayMs(attempt: number) {
  return Math.min(8000, 500 * 2 ** Math.max(0, attempt - 1));
}

async function fetchWithBackoff(attempts = 4) {
  let last: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try { return await fetchOfficialFullDraw(); }
    catch (error) { last = error; if (attempt < attempts) await sleep(retryDelayMs(attempt)); }
  }
  throw last;
}

// Successful polling is deliberately not persisted: a no-change poll is not
// an operational event worth spending a D1 row on. Failures remain observable.
async function recordScheduledFailure(now: Date, startedAt: number, error: unknown) {
  const result=await env.DB.prepare(`
    INSERT INTO v3_provider_health_events
      (provider,endpoint,request_type,success,validation_failure,latency_ms,http_status,error_message,created_at)
    VALUES ('Government Lottery Office (GLO)',?,'scheduled_latest',0,0,?,NULL,?,?)
  `).bind(GLO_LATEST_API,Date.now()-startedAt,
    error instanceof Error ? error.message.slice(0,500) : "Scheduled provider request failed",
    now.toISOString()).run<{meta?:{rows_written?:number}}>();
  logD1WriteAudit("scheduled_provider_failure",result.meta?.rows_written??0,{provider:"GLO"});
}

async function recordScheduledSuccess(now:Date,startedAt:number,forceRecord=false){
  const previous=await env.DB.prepare("SELECT success FROM v3_provider_health_events WHERE provider=? AND endpoint=? ORDER BY id DESC LIMIT 1").bind("Government Lottery Office (GLO)",GLO_LATEST_API).first<{success:number}>();
  if(!forceRecord&&(!previous||previous.success!==0))return;
  const result=await env.DB.prepare("INSERT INTO v3_provider_health_events(provider,endpoint,request_type,success,validation_failure,latency_ms,http_status,error_message,created_at) VALUES(?,?,'scheduled_latest',1,0,?,200,NULL,?)").bind("Government Lottery Office (GLO)",GLO_LATEST_API,Date.now()-startedAt,now.toISOString()).run<{meta?:{rows_written?:number}}>();
  logD1WriteAudit("scheduled_provider_success",result.meta?.rows_written??0,{provider:"GLO",recovery:previous?.success===0});
}

async function processVerifiedDraw(drawDate: string, sourceHash: string) {
  const key = `${drawDate}:${sourceHash}`;
  const finished = await env.DB.prepare(
    "SELECT id FROM v3_system_events WHERE event_type='draw_processed' AND message=? LIMIT 1",
  ).bind(key).first();
  if (finished) return;
  const owner = await acquireJobLock("analysis");
  if (!owner) return;
  try {
    await runAnalysisPipeline();
    const event=await env.DB.prepare(`
      INSERT INTO v3_system_events(level,event_type,message,metadata,created_at)
      VALUES ('info','draw_processed',?,NULL,?)
    `).bind(key,new Date().toISOString()).run<{meta?:{rows_written?:number}}>();
    logD1WriteAudit("draw_processed_event",event.meta?.rows_written??0,{drawDate});
  } finally { await releaseJobLock("analysis",owner); }
}

export async function runDrawDaySync(now = new Date(), force = false) {
  const date = bangkokDate(now);
  if (!force && !isDrawSyncWindow(now)) return {status: "skipped", reason: "not_draw_window", date};
  const owner = await acquireJobLock("draw-day-sync", 20 * 60_000);
  if (!owner) return {status: "busy"};
  const startedAt = Date.now();
  let upstreamVerified = false;
  try {
    const draw = await fetchWithBackoff();
    if (draw.drawDate > date) throw new Error("GLO returned a future draw date");
    const saved = await persistFullPrizeDraw(draw);
    upstreamVerified = true;
    await recordScheduledSuccess(now,startedAt,saved.changed);
    if (saved.changed) {
      const syncRun=await env.DB.prepare(
        "INSERT INTO v3_sync_runs(provider,status,started_at,completed_at,imported_count,invalid_count,duplicate_count,processed_count,error_message) VALUES(?,?,?,?,?,?,?,?,NULL)",
      ).bind(draw.source,"success",new Date(startedAt).toISOString(),new Date().toISOString(),saved.summaryChanged ? 1 : 0,0,0,1).run<{meta?:{rows_written?:number}}>();
      logD1WriteAudit("draw_sync_success_run",syncRun.meta?.rows_written??0,{provider:"GLO"});
    }
    const archive = await env.DB.prepare("SELECT count(*) n FROM v3_lottery_draws WHERE validation_status='valid'").first<number>("n");
    const backlog = await env.DB.prepare("SELECT id FROM v3_import_queue WHERE status IN ('pending','retry') LIMIT 1").first();
    if ((archive ?? 0) >= MIN_HISTORY && !backlog) await processVerifiedDraw(draw.drawDate,`${draw.sourceHash}:${archive}`);
    if (!saved.changed) return {status: "duplicate", drawDate: draw.drawDate, verifiedAt: draw.verifiedAt};
    return {status: saved.summaryChanged ? "imported" : "updated",drawDate:draw.drawDate,verifiedAt:draw.verifiedAt};
  } catch (error) {
    const message = error instanceof Error ? error.message : "Draw sync failed";
    if (!force && !upstreamVerified) await recordScheduledFailure(now,startedAt,error);
    const failedRun=await env.DB.prepare(
      "INSERT INTO v3_sync_runs(provider,status,started_at,completed_at,imported_count,invalid_count,duplicate_count,processed_count,error_message) VALUES(?,?,?,?,0,0,0,1,?)",
    ).bind("Government Lottery Office (GLO)","failed",new Date(startedAt).toISOString(),new Date().toISOString(),message.slice(0,500)).run<{meta?:{rows_written?:number}}>();
    logD1WriteAudit("draw_sync_failure_run",failedRun.meta?.rows_written??0,{provider:"GLO"});
    throw error;
  } finally { await releaseJobLock("draw-day-sync", owner); }
}
