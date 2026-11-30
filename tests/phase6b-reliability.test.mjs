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
