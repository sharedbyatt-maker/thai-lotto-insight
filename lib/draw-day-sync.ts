import { env } from "cloudflare:workers";
import { bangkokClock, bangkokDate, isExpectedDrawDate } from "./draw-calendar";
import { fetchOfficialFullDraw } from "./full-ticket-checker";
import { persistFullPrizeDraw } from "./full-prize-store";
import { settleCommunityDraws } from "./community-db";
import {MIN_HISTORY} from "./analytics";
import { runAnalysisPipeline } from "./engine";
import { GLO_LATEST_API } from "./providers";
import { acquireJobLock, releaseJobLock } from "./operational-guards";

export const IMMUTABLE_2026_09_16_TOP5=["87","06","58","83","61"] as const;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function isDrawSyncWindow(now = new Date()) {
  const bangkok = bangkokClock(now);
  const hour = bangkok.getUTCHours();
  // Poll expected draws every five minutes. Hourly probes catch previously
  // unannounced shifts, late publication, and interruptions after the window.
  return bangkok.getUTCMinutes() === 0 ||
    (hour >= 14 && hour <= 20 && isExpectedDrawDate(bangkokDate(now)));
}

export function retryDelayMs(attempt: number) {
  return Math.min(8000, 500 * 2 ** Math.max(0, attempt - 1));
}

async function fetchWithBackoff(attempts = 4) {
  let last: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fetchOfficialFullDraw();
    } catch (error) {
      last = error;
      if (attempt < attempts) await sleep(retryDelayMs(attempt));
    }
  }
  throw last;
}

async function recordScheduledCheck(now: Date, startedAt: number, error?: unknown) {
  await env.DB.prepare(`
    INSERT INTO v3_provider_health_events
      (provider,endpoint,request_type,success,validation_failure,latency_ms,http_status,error_message,created_at)
    VALUES ('Government Lottery Office (GLO)',?,'scheduled_latest',?,0,?,?,?,?)
  `).bind(GLO_LATEST_API,error ? 0 : 1,Date.now()-startedAt,error ? null : 200,
    error instanceof Error ? error.message.slice(0,500) : null,now.toISOString()).run();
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
    await settleCommunityDraws();
    await runAnalysisPipeline();
    await env.DB.prepare(`
      INSERT INTO v3_system_events(level,event_type,message,metadata,created_at)
      VALUES ('info','draw_processed',?,NULL,?)
    `).bind(key,new Date().toISOString()).run();
  } finally {
    await releaseJobLock("analysis",owner);
  }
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
    if (!force) await recordScheduledCheck(now,startedAt);
    if (saved.changed) {
      await env.DB.prepare(
        "INSERT INTO v3_sync_runs(provider,status,started_at,completed_at,imported_count,invalid_count,duplicate_count,processed_count,error_message) VALUES(?,?,?,?,?,?,?,?,NULL)",
      ).bind(draw.source,"success",new Date(startedAt).toISOString(),new Date().toISOString(),saved.summaryChanged ? 1 : 0,0,0,1).run();
    }
    const archive = await env.DB.prepare("SELECT count(*) n FROM v3_lottery_draws WHERE validation_status='valid'").first<number>("n");
    const backlog = await env.DB.prepare("SELECT id FROM v3_import_queue WHERE status IN ('pending','retry') LIMIT 1").first();
    if ((archive ?? 0) >= MIN_HISTORY && !backlog) await processVerifiedDraw(draw.drawDate,`${draw.sourceHash}:${archive}`);
    if (!saved.changed) return {status: "duplicate", drawDate: draw.drawDate, verifiedAt: draw.verifiedAt};
    return {status: saved.summaryChanged ? "imported" : "updated",drawDate: draw.drawDate,verifiedAt:draw.verifiedAt};
  } catch (error) {
    const message = error instanceof Error ? error.message : "Draw sync failed";
    if (!force && !upstreamVerified) await recordScheduledCheck(now,startedAt,error);
    await env.DB.prepare(
      "INSERT INTO v3_sync_runs(provider,status,started_at,completed_at,imported_count,invalid_count,duplicate_count,processed_count,error_message) VALUES(?,?,?,?,0,0,0,1,?)",
    ).bind("Government Lottery Office (GLO)","failed",new Date(startedAt).toISOString(),new Date().toISOString(),message.slice(0,500)).run();
    throw error;
  } finally {
    await releaseJobLock("draw-day-sync", owner);
  }
}
