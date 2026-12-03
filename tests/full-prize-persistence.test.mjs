import test from"node:test";import assert from"node:assert/strict";import{readFileSync}from"node:fs";
const migration=readFileSync(new URL("../drizzle/0007_full_prize_persistence.sql",import.meta.url),"utf8");
const store=readFileSync(new URL("../lib/full-prize-store.ts",import.meta.url),"utf8");
const checker=readFileSync(new URL("../lib/full-ticket-checker.ts",import.meta.url),"utf8");
const route=readFileSync(new URL("../app/api/admin/full-prize-backfill/route.ts",import.meta.url),"utf8");
const checkerPage=readFileSync(new URL("../components/home-page.tsx",import.meta.url),"utf8");
const prizePanel=readFileSync(new URL("../components/full-prize-panel.tsx",import.meta.url),"utf8");
const styles=readFileSync(new URL("../app/globals.css",import.meta.url),"utf8");

test("full-prize migration is additive and normalized",()=>{assert.match(migration,/CREATE TABLE `v3_full_prize_draws`/);assert.match(migration,/CREATE TABLE `v3_full_prize_entries`/);assert.match(migration,/CREATE TABLE `v3_full_prize_backfill`/);assert.match(migration,/`source_hash` text NOT NULL/);assert.match(migration,/`winning_number` text NOT NULL/);assert.doesNotMatch(migration,/ALTER TABLE `v3_lottery_draws`|DROP TABLE|DELETE FROM `v3_lottery_draws`/)});

test("persisted prize snapshots are versioned by source hash",()=>{assert.match(store,/ON CONFLICT\(draw_date,source_hash\)/);assert.match(store,/WHERE draw_date=\? AND source_hash=\?/);assert.match(store,/SET is_active=0/);assert.match(store,/ON CONFLICT\(draw_date,source_hash,category,position_index\)/)});

test("public checker is database-only with no official network fallback",()=>{const publicReader=checker.slice(checker.indexOf("export async function getStoredFullDraw"));assert.match(publicReader,/getPersistedFullDraw/);assert.match(publicReader,/getLatestPersistedFullDraw/);assert.doesNotMatch(publicReader,/fetchOfficialFullDraw|fetch\(/)});

test("backfill control is admin protected and bounded",()=>{assert.match(route,/requireAdminApi/);assert.match(route,/runFullPrizeBackfill/);const worker=readFileSync(new URL("../lib/full-prize-backfill.ts",import.meta.url),"utf8");assert.match(worker,/Math\.min\(10/);assert.match(worker,/fetchOfficialFullDraw/);assert.match(worker,/persistFullPrizeDraw/);assert.match(worker,/markBackfillAttempt/)});

test("ticket form preserves Thai digits and rejects rather than truncates overlength input",()=>{assert.match(checkerPage,/\[๐-๙\]/);assert.doesNotMatch(checkerPage,/slice\(0,6\)/);assert.match(checkerPage,/normalized\.length!==6/);assert.match(checkerPage,/id="ticket-checker"/);assert.match(checkerPage,/date:date\|\|latestDate\|\|undefined/)});

test("full prize results render every prize tier as visible responsive number grids",()=>{for(const tier of["secondPrize","thirdPrize","fourthPrize","fifthPrize"])assert.match(prizePanel,new RegExp(`draw\\.${tier}`));assert.doesNotMatch(prizePanel,/<details|<summary/);assert.match(prizePanel,/FULL PRIZE DATA VERIFIED/);assert.match(prizePanel,/SUMMARY VERIFIED/);assert.match(prizePanel,/Check Your 6-Digit Ticket/);assert.match(styles,/\.result-number-grid-five/);assert.match(styles,/\.result-number-grid-six/);assert.match(styles,/@media\(max-width:420px\)[\s\S]*grid-template-columns:repeat\(2/)});

const deployWorkflow=readFileSync(new URL("../.github/workflows/cloudflare-deploy.yml",import.meta.url),"utf8");
test("production deployment URL parser accepts the configured multi-label workers.dev hostname",()=>{assert.ok(deployWorkflow.includes("thai-lotto-insight(\\.[a-z0-9-]+)+\\.workers\\.dev"))});
