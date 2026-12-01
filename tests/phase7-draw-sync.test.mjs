import { nextDrawDate, isExpectedDrawDate, latestDueDrawDate, scheduledDrawDate, isDrawSyncWindow } from "../lib/draw-calendar.ts";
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

test("scheduled sync uses three Bangkok checkpoints and catches up a missing prior draw", () => {
  const source = read("lib/draw-day-sync.ts");
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T08:00:00Z")), true); // 15:00 Bangkok
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T10:00:00Z")), true); // 17:00 Bangkok
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T13:00:00Z")), true); // 20:00 Bangkok
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T09:00:00Z")), false);
  assert.equal(isDrawSyncWindow(new Date("2026-12-01T08:05:00Z")), false);
  assert.equal(scheduledDrawDate(new Date("2026-12-01T09:00:00Z")), "2026-12-01");
  assert.equal(scheduledDrawDate(new Date("2026-12-02T09:00:00Z")), "2026-12-01");
  assert.match(source, /latest\.completeness === "FULL_PRIZE_SET_VERIFIED"/);
  assert.match(source, /latest\.entry_count === 173/);
  assert.match(source, /draw\.drawDate !== targetDate/);
  assert.match(source, /status:"waiting"/);
  assert.match(source, /fetchScheduledDraw\(targetDate, 2\)/);\n  assert.match(source, /fetchSanookFullDraw\(targetDate\)/);\n  assert.match(source, /draw.source === "Government Lottery Office \\(GLO\\)"/);\n  assert.match(source, /fetchWithBackoff\(force \? 4 : 2\)/);
  assert.match(read("worker/index.ts"), /scheduled/);
  assert.match(read("vite.config.ts"), /0 8,10,13 \* \* \*/);
});
test("public metadata names the cutoff and last verified storage time", () => {
  const source = read("lib/i18n.ts");
  assert.match(source, /ဘယ်အကြိမ်အထိ ပါသလဲ/);
  assert.match(source, /နောက်ဆုံးအတည်ပြုသိမ်းထားချိန်/);
  assert.match(read("components/public-shell.tsx"), /lastSuccessfulSync/);
});
test("immutable prediction remains exactly 87 06 58 83 61", () => {const source=read("lib/draw-day-sync.ts");assert.match(source,/IMMUTABLE_2026_09_16_TOP5=\["87","06","58","83","61"\]/);assert.doesNotMatch(source,/(UPDATE|DELETE FROM|INSERT INTO)\s+v3_predictions/i)});
