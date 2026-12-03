import { env } from "cloudflare:workers";
import { bangkokDate, isDrawSyncWindow, scheduledDrawDate } from "./draw-calendar";
import { fetchOfficialFullDraw } from "./full-ticket-checker";
import { fetchSanookFullDraw } from "./sanook-provider";
import { persistFullPrizeDraw } from "./full-prize-store";
import {MIN_HISTORY} from "./analytics";
import { runAnalysisPipeline } from "./engine";
import { GLO_LATEST_API } from "./providers";
import { acquireJobLock, releaseJobLock } from "./operational-guards";
import { logD1WriteAudit } from "./d1-write-audit";

export const IMMUTABLE_2026_09_16_TOP5=["87","06","58","83","61"] as const;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));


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

async function fetchScheduledDraw(targetDate: string, attempts = 2) {
  // Store the fast feed as soon as it arrives. The official request runs
  // concurrently and can replace it in the same checkpoint.
  const official = fetchWithBackoff(attempts).then(
    draw => ({draw}),
    (error: unknown) => ({error}),
  );
  let preliminary: Awaited<ReturnType<typeof fetchSanookFullDraw>> | undefined;
  try {
    const draw = await fetchSanookFullDraw(targetDate);
    await persistFullPrizeDraw(draw);
    preliminary = draw;
  } catch (error) {
    console.info("[draw-day-sync] Sanook result unavailable.", error instanceof Error ? error.message : String(error));
  }
  const upstream = await official;
  if ("draw" in upstream && upstream.draw.drawDate === targetDate) return upstream.draw;
  if (preliminary) return null;
  if ("error" in upstream) throw upstream.error;
  throw new Error(`GLO has not published expected draw ${targetDate}; latest official draw is ${upstream.draw.drawDate}`);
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
  const targetDate = force ? null : scheduledDrawDate(now);
  if (!force && (!targetDate || !isDrawSyncWindow(now))) {
    return {status: "skipped", reason: "outside_scheduled_checkpoint", date, targetDate};
  }
  // Read before taking a lock: once the expected draw is stored, all later
  // checkpoints become read-only no-ops until the next official draw.
  if (targetDate) {
    const latest = await env.DB.prepare(`
      SELECT d.draw_date, d.source_name, d.verification_status, f.completeness,
        (SELECT COUNT(*) FROM v3_full_prize_entries e
          WHERE e.draw_date=f.draw_date AND e.source_hash=f.source_hash) AS entry_count
      FROM v3_lottery_draws d
      LEFT JOIN v3_full_prize_draws f ON f.draw_date=d.draw_date AND f.is_active=1
      WHERE d.validation_status='valid'
      ORDER BY d.draw_date DESC LIMIT 1
    `).first<{draw_date:string;source_name:string;verification_status:string;completeness:string|null;entry_count:number}>();
    const alreadyComplete = latest && latest.draw_date === targetDate &&
      latest.source_name === "Government Lottery Office (GLO)" && latest.verification_status === "api_validated" &&
      latest.completeness === "FULL_PRIZE_SET_VERIFIED" && latest.entry_count === 173;
    if (latest && (latest.draw_date > targetDate || alreadyComplete)) {
      return {status:"already_synced",drawDate:targetDate,latestStoredDraw:latest.draw_date};
    }
  }
  const owner = await acquireJobLock("draw-day-sync", 20 * 60_000);
  if (!owner) return {status: "busy"};
  const startedAt = Date.now();
  try {
    const draw = targetDate ? await fetchScheduledDraw(targetDate, 2) : await fetchWithBackoff(force ? 4 : 2);
    if (!draw) return {status:"waiting",drawDate:targetDate,reason:"official_result_not_ready"};
    if (draw.drawDate > date) throw new Error("GLO returned a future draw date");
    if (targetDate && draw.drawDate !== targetDate) {
      throw new Error(`GLO has not published expected draw ${targetDate}; latest official draw is ${draw.drawDate}`);
    }
    const saved = await persistFullPrizeDraw(draw);
    if (draw.source === "Government Lottery Office (GLO)") await recordScheduledSuccess(now,startedAt,saved.changed);
    if (saved.changed) {
      const syncRun=await env.DB.prepare(
        "INSERT INTO v3_sync_runs(provider,status,started_at,completed_at,imported_count,invalid_count,duplicate_count,processed_count,error_message) VALUES(?,?,?,?,?,?,?,?,NULL)",
      ).bind(draw.source,"success",new Date(startedAt).toISOString(),new Date().toISOString(),saved.summaryChanged ? 1 : 0,0,0,1).run<{meta?:{rows_written?:number}}>();
      logD1WriteAudit("draw_sync_success_run",syncRun.meta?.rows_written??0,{provider:"GLO"});
    }
    const archive = await env.DB.prepare("SELECT count(*) n FROM v3_lottery_draws WHERE validation_status='valid'").first<number>("n");
    const backlog = await env.DB.prepare("SELECT id FROM v3_import_queue WHERE status IN ('pending','retry') LIMIT 1").first();
    if (draw.source === "Government Lottery Office (GLO)" && draw.completeness === "FULL_PRIZE_SET_VERIFIED" && (archive ?? 0) >= MIN_HISTORY && !backlog) await processVerifiedDraw(draw.drawDate,`${draw.sourceHash}:${archive}`);
    if (!saved.changed) return {status: "duplicate", drawDate: draw.drawDate, verifiedAt: draw.verifiedAt};
    return {status: saved.summaryChanged ? "imported" : "updated",drawDate:draw.drawDate,verifiedAt:draw.verifiedAt};
  } catch (error) {
    const message = error instanceof Error ? error.message : "Draw sync failed";
    if (!force) {
      // A missing/not-yet-published result is expected during a draw window.
      // Keep the diagnostic in Worker logs instead of writing a D1 row on
      // every poll; the next scheduled checkpoint retries automatically.
      console.warn("[draw-day-sync] Scheduled result is not ready; will retry at the next checkpoint.", {
        drawDate: targetDate, detail: message.slice(0, 300),
      });
      return {status:"waiting",drawDate:targetDate,reason:"official_result_not_ready"};
    }
    const failedRun=await env.DB.prepare(
      "INSERT INTO v3_sync_runs(provider,status,started_at,completed_at,imported_count,invalid_count,duplicate_count,processed_count,error_message) VALUES(?,?,?,?,0,0,0,1,?)",
    ).bind("Government Lottery Office (GLO)","failed",new Date(startedAt).toISOString(),new Date().toISOString(),message.slice(0,500)).run<{meta?:{rows_written?:number}}>();
    logD1WriteAudit("draw_sync_failure_run",failedRun.meta?.rows_written??0,{provider:"GLO"});
    throw error;
  } finally { await releaseJobLock("draw-day-sync", owner); }
}
