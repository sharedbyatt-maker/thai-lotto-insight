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
  assert.match(workflow,/recover_archive:[\\s\\S]*default: false/);
  assert.doesNotMatch(workflow,/AUTOMATIC_DEPLOY/);
  assert.doesNotMatch(workflow,/RECOVER_ARCHIVE=true/);
  assert.match(workflow,/if \[ "\$RECOVER_ARCHIVE" = "true" \]/);
});
test("public rate limits use Cloudflare edge binding and never write counters to D1",()=>{
  const source=read("lib/operational-guards.ts");
  const limiter=source.slice(source.indexOf("export async function consumeRateLimit"),source.indexOf("export async function acquireJobLock"));
  assert.match(limiter,/RATE_LIMITER/);
  assert.match(limiter,/consumeLocalRateLimit/);
  assert.doesNotMatch(limiter,/env\\.DB|v3_api_rate_limits/);
  const config=read("scripts/configure-cloudflare.mjs");
  assert.match(config,/name:'RATE_LIMITER'/);
  assert.match(config,/simple:\\{limit:20,period:60\\}/);
});
test("unchanged scheduled polling and successful historical fetches do not create health rows",()=>{
  const scheduled=read("lib/draw-day-sync.ts");
  assert.match(scheduled,/recordScheduledFailure/);
  assert.doesNotMatch(scheduled,/recordScheduledCheck/);
  assert.doesNotMatch(scheduled,/recordScheduledFailure\\(now,startedAt\\);/);
  const importer=read("lib/importer.ts");
  assert.match(importer,/if\\(requestType==="latest"\\)await db\\.insert\\(providerHealthEvents\\)/);
  assert.match(importer,/catch\\(error\\)\\{[\\s\\S]*?await db\\.insert\\(providerHealthEvents\\)/);
});
test("D1 write audit reads D1 metadata and does not persist its own telemetry",()=>{
  assert.match(read("lib/full-prize-store.ts"),/meta\\?\\.rows_written/);
  assert.match(read("lib/full-prize-store.ts"),/logD1WriteAudit\\("persist_full_prize_draw"/);
  assert.doesNotMatch(read("lib/d1-write-audit.ts"),/env\\.DB|INSERT INTO|UPDATE |DELETE FROM/);
});
