import test from"node:test";
import assert from"node:assert/strict";
import{readFileSync}from"node:fs";
const read=path=>readFileSync(new URL(`../${path}`,import.meta.url),"utf8");
test("public pages server-render from purpose-specific readers and defer Pattern Lab",()=>{
  assert.match(read("app/page.tsx"),/readPublicHome/);
  assert.match(read("app/2-digit/page.tsx"),/await readPredictionCenter/);
  assert.match(read("app/2-digit/prediction-center.tsx"),/onToggle=.*loadPattern/);
  assert.doesNotMatch(read("app/api/prediction-center/route.ts"),/dashboard/);
  assert.doesNotMatch(read("lib/public-draws.ts"),/recentFullDraws/);
});
test("analysis is persisted by archive identity instead of recomputed on every request",()=>{
  const source=read("lib/analysis-snapshot.ts");
  assert.match(source,/v3_analysis_snapshots/);
  assert.match(source,/analysisSnapshotKey\(hash\)/);
  assert.match(read("app/api/dashboard/route.ts"),/getAnalysisSnapshot/);
});
test("latest ticket checks are database-only and anonymous checks are rate limited",()=>{assert.match(read("lib/full-ticket-checker.ts"),/getLatestPersistedFullDraw/);assert.match(read("app/api/check/route.ts"),/getStoredFullDraw/);assert.doesNotMatch(read("app/api/check/route.ts"),/fetchOfficial/);assert.match(read("app/api/check/route.ts"),/consumeRateLimit/);assert.match(read("app/api/check/route.ts"),/Retry-After/)});
test("sync and analysis jobs reject overlapping execution",()=>{for(const path of["app/api/admin/sync/route.ts","app/api/admin/analyze/route.ts"]){const source=read(path);assert.match(source,/acquireJobLock/);assert.match(source,/releaseJobLock/);assert.match(source,/status:409/)}});
test("Phase 6B migration is additive and never touches prediction records",()=>{const sql=read("drizzle/0008_lowly_puppet_master.sql");assert.match(sql,/CREATE TABLE `v3_analysis_snapshots`/);assert.match(sql,/CREATE TABLE `v3_api_rate_limits`/);assert.match(sql,/CREATE TABLE `v3_job_locks`/);assert.doesNotMatch(sql,/(UPDATE|DELETE FROM|DROP TABLE).*v3_predictions/i)});

test("D1 write optimization keeps historical recovery manual-only",()=>{
  const workflow=read(".github/workflows/cloudflare-deploy.yml");
  assert.ok(workflow.includes("recover_archive:"));
  assert.ok(workflow.includes("default: false"));
  assert.ok(!workflow.includes("AUTOMATIC_DEPLOY"));
  assert.ok(!workflow.includes("RECOVER_ARCHIVE=true"));
  assert.ok(workflow.includes('if [ "$RECOVER_ARCHIVE" = "true" ]'));
});
test("public rate limits use Cloudflare edge binding and never write counters to D1",()=>{
  const source=read("lib/operational-guards.ts");
  const limiter=source.slice(source.indexOf("export async function consumeRateLimit"),source.indexOf("export async function acquireJobLock"));
  assert.ok(limiter.includes("RATE_LIMITER"));
  assert.ok(limiter.includes("consumeLocalRateLimit"));
  assert.ok(!limiter.includes("env.DB")&&!limiter.includes("v3_api_rate_limits"));
  const config=read("scripts/configure-cloudflare.mjs");
  assert.ok(config.includes("name:'RATE_LIMITER'"));
  assert.ok(config.includes("simple:{limit:20,period:60}"));
});
test("unchanged scheduled polling and successful historical fetches do not create health rows",()=>{
  const scheduled=read("lib/draw-day-sync.ts");
  assert.ok(!scheduled.includes("recordScheduledFailure"));
  assert.ok(scheduled.includes('console.warn("[draw-day-sync] Scheduled result is not ready; will retry'));
  assert.ok(!scheduled.includes("INSERT INTO v3_provider_health_events"));
  assert.ok(!scheduled.includes("recordScheduledCheck"));
  assert.ok(!scheduled.includes("recordScheduledFailure(now,startedAt);"));
  assert.ok(scheduled.includes("recordScheduledSuccess"));
  const importer=read("lib/importer.ts");
  assert.ok(importer.includes('if(requestType==="latest"){const saved=await db.insert(providerHealthEvents)'));
  assert.ok(importer.includes("catch(error){\n    const saved=await db.insert(providerHealthEvents)"));
});
test("D1 write audit reads D1 metadata and does not persist its own telemetry",()=>{
  const store=read("lib/full-prize-store.ts");
  assert.ok(store.includes("meta?.rows_written"));
  assert.ok(store.includes('logD1WriteAudit("persist_full_prize_draw"'));
  const audit=read("lib/d1-write-audit.ts");
  assert.ok(!audit.includes("env.DB")&&!audit.includes("INSERT INTO")&&!audit.includes("UPDATE ")&&!audit.includes("DELETE FROM"));
});

test("service worker caches static shell assets only and never caches API or ticket data",()=>{const source=read("public/sw.js");assert.match(source,/thai-lotto-shell-v2/);assert.match(source,/url\.pathname\.startsWith\("\/api\/"\)/);assert.match(source,/STATIC_DESTINATIONS/);assert.match(source,/request\.mode==="navigate"/);assert.match(source,/cache\.put\(request,response\.clone\(\)\)/);assert.match(source,/url\.pathname\.startsWith\("\/api\/"\)\)return/);});
test("mobile ticket client deduplicates automatic-check effects and batches saved tickets",()=>{const app=read("mobile/App.tsx"),api=read("mobile/api.ts");assert.equal((app.match(/if\(tab==='tickets'\)void checkSavedRef\.current\(\)/g)||[]).length,1);assert.equal((app.match(/AppState\.addEventListener/g)||[]).length,1);assert.match(api,/i\+=50/);assert.match(api,/failedBatches/);});
test("web saved ticket checker batches requests and sends notification before recording marker",()=>{const app=read("app/my-tickets/my-tickets-client.tsx");assert.match(app,/i\+=50/);assert.ok(app.indexOf("showNotification")<app.indexOf("updateSavedTicketChecks(resultUpdates"));assert.match(app,/getSavedTickets\(\)/);});
test("web ticket restore validates complete backup before opening a write transaction",()=>{const source=read("lib/ticket-storage.ts");assert.match(source,/rows\.length>5000/);assert.match(source,/ids\.has\(x\.id\)/);assert.ok(source.indexOf("ids.add(x.id)")<source.indexOf('db.transaction(STORE,"readwrite")'));});

test("analysis, prediction and backtest D1 writes emit metadata-based audit records",()=>{const source=read("lib/engine.ts");for(const operation of["publish_analysis_snapshot","publish_locked_prediction","save_number_statistics","evaluate_locked_prediction","save_backtest_results"])assert.ok(source.includes('logD1WriteAudit("'+operation+'"'));assert.match(source,/meta\?\.rows_written/);});
