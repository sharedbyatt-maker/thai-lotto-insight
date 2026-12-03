import { nextDrawDate, isExpectedDrawDate, latestDueDrawDate, scheduledDrawDate, isDrawSyncWindow } from "../lib/draw-calendar.ts";
import { findSanookDetailUrl, parseSanookFullDraw } from "../lib/sanook-provider.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
test("public ticket and full-result requests are database-only", () => {
  for (const file of [
    "app/api/check/route.ts",
    "app/api/full-results/[date]/route.ts",
  ]) {
    const source = read(file);
    assert.match(source, /getStoredFullDraw/);
    assert.doesNotMatch(
      source,
      /fetchOfficialFullDraw|fetchVerifiedFullDraw|GLO_LATEST_API|GLO_DATE_API/,
    );
  }
});
test("stored draw reader has no network fallback", () => {
  const source = read("lib/full-ticket-checker.ts"),
    start = source.indexOf("export async function getStoredFullDraw");
  assert.ok(start > 0);
  assert.doesNotMatch(source.slice(start), /fetchOfficialFullDraw|fetch\(/);
});
test("GLO holidays and exceptions share one draw calendar", () => {
  assert.equal(nextDrawDate("2026-12-01"), "2026-12-17");
  assert.equal(nextDrawDate("2026-12-17"), "2027-01-02");
  assert.equal(nextDrawDate("2027-01-02"), "2027-01-17");
  assert.equal(nextDrawDate("2027-12-16"), "2027-12-30");
  assert.equal(nextDrawDate("2027-04-16"), "2027-05-02");
  assert.equal(nextDrawDate("2023-07-16"), "2023-07-31");
  assert.equal(isExpectedDrawDate("2027-01-01"), false);
  assert.equal(latestDueDrawDate(new Date("2027-12-30T13:59:59Z")), "2027-12-16");
  assert.equal(latestDueDrawDate(new Date("2027-12-30T14:00:00Z")), "2027-12-30");
});

test("scheduled sync polls on draw day and catches up a missing prior draw", () => {
  const source = read("lib/draw-day-sync.ts");
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T08:00:00Z")), true); // 15:00 Bangkok
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T10:00:00Z")), true); // 17:00 Bangkok
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T13:00:00Z")), true); // 20:00 Bangkok
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T09:00:00Z")), true);
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T08:05:00Z")), false);
  assert.equal(scheduledDrawDate(new Date("2026-12-01T09:00:00Z")), "2026-12-01");
  assert.equal(scheduledDrawDate(new Date("2026-12-02T09:00:00Z")), "2026-12-01");
  assert.match(source, /latest\.completeness === "FULL_PRIZE_SET_VERIFIED"/);
  assert.match(source, /latest\.entry_count === 173/);
  assert.match(source, /upstream\.draw\.drawDate === targetDate/);
  assert.match(source, /status:"waiting"/);
  assert.match(source, /fetchScheduledDraw\(targetDate, 2\)/);
  assert.match(source, /fetchSanookFullDraw\(targetDate\)/);
  assert.match(source, /draw.source === "Government Lottery Office \(GLO\)"/);
  assert.match(source, /fetchWithBackoff\(force \? 4 : 2\)/);
  assert.match(read("worker/index.ts"), /scheduled/);
  assert.match(read("vite.config.ts"), /0 8,10,13 \* \* \*/);
});

test("Sanook parser accepts only a complete 173-number draw for the requested date", async () => {
  const numbers = (start, count, digits = 6) => Array.from({ length: count }, (_, index) => String(start + index).padStart(digits, "0"));
  const sections = [
    ["รางวัลที่ 1 รางวัลละ 6,000,000 บาท", numbers(900001, 1)],
    ["เลขหน้า 3 ตัว 2 รางวัลๆละ 4,000 บาท", ["123", "456"]],
    ["เลขท้าย 3 ตัว 2 รางวัลๆละ 4,000 บาท", ["321", "654"]],
    ["เลขท้าย 2 ตัว 1 รางวัลๆละ 2,000 บาท", ["09"]],
    ["รางวัลข้างเคียงรางวัลที่ 1 2 รางวัลๆละ 100,000 บาท", numbers(900002, 2)],
    ["รางวัลที่ 2 มี 5 รางวัลๆละ 200,000 บาท", numbers(800001, 5)],
    ["รางวัลที่ 3 มี 10 รางวัลๆละ 80,000 บาท", numbers(700001, 10)],
    ["รางวัลที่ 4 มี 50 รางวัลๆละ 40,000 บาท", numbers(600001, 50)],
    ["รางวัลที่ 5 มี 100 รางวัลๆละ 20,000 บาท", numbers(500001, 100)],
  ];
  const html = `<h1>งวดวันที่ 1 สิงหาคม 2569</h1>` + sections.map(([label, values]) => `<h2>${label}</h2><p>${values.join(" ")}</p>`).join("");
  assert.equal(findSanookDetailUrl(`<h2>งวดวันที่ 1 สิงหาคม 2569</h2><a href="/lotto/check/01082569/">ตรวจหวย</a>`, "2026-08-01"), "https://news.sanook.com/lotto/check/01082569/");
  const draw = await parseSanookFullDraw(html, "2026-08-01", "https://news.sanook.com/lotto/check/01082569/");
  assert.equal(draw.completeness, "FULL_PRIZE_SET_VERIFIED");
  assert.equal(draw.secondPrize.length + draw.thirdPrize.length + draw.fourthPrize.length + draw.fifthPrize.length, 165);
  assert.equal(draw.source, "Sanook (preliminary)");
  const partial = html.replace("900001", "xxxxxx");
  const url = "https://news.sanook.com/lotto/check/01082569/";
  await assert.rejects(() => parseSanookFullDraw(partial, "2026-08-01", url));
  await assert.rejects(() => parseSanookFullDraw(partial, "2026-08-16", url, true), /date/);
  const available = await parseSanookFullDraw(partial, "2026-08-01", url, true);
  assert.equal(available.firstPrize, "");
  assert.equal(available.last2, "09");
  assert.equal(available.completeness, "SUMMARY_VERIFIED");
  assert.equal((await parseSanookFullDraw(partial + "<!-- page analytics -->", "2026-08-01", url, true)).sourceHash, available.sourceHash);
});

test("public metadata names the cutoff and last verified storage time", () => {
  const source = read("lib/i18n.ts");
  assert.match(source, /ဘယ်အကြိမ်အထိ ပါသလဲ/);
  assert.match(source, /နောက်ဆုံးအတည်ပြုသိမ်းထားချိန်/);
  assert.match(read("components/public-shell.tsx"), /lastSuccessfulSync/);
});
test("immutable prediction remains exactly 87 06 58 83 61", () => {const source=read("lib/draw-day-sync.ts");assert.match(source,/IMMUTABLE_2026_09_16_TOP5=\["87","06","58","83","61"\]/);assert.doesNotMatch(source,/(UPDATE|DELETE FROM|INSERT INTO)\s+v3_predictions/i)});
