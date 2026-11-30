import {env} from "cloudflare:workers";
import {historicalDrawDates, latestDueDrawDate} from "./draw-calendar";
import {HISTORICAL_START_DATE} from "./importer";

export async function archiveCoverage(dates: string[], now = new Date()) {
  const expected = latestDueDrawDate(now);
  const verified = new Set(dates);
  const missingExpectedDrawDates = expected
    ? historicalDrawDates(HISTORICAL_START_DATE, expected).filter(date => !verified.has(date))
    : [];
  const full = await env.DB.prepare(`
    SELECT COUNT(*) AS count FROM v3_full_prize_draws d
    JOIN v3_lottery_draws summary ON summary.draw_date=d.draw_date AND summary.validation_status='valid'
    WHERE d.is_active=1 AND d.completeness='FULL_PRIZE_SET_VERIFIED'
  `).first<number>("count");
  const poll = await env.DB.prepare(`
    SELECT created_at AS checkedAt,success FROM v3_provider_health_events
    WHERE request_type='scheduled_latest' ORDER BY id DESC LIMIT 1
  `).first<{checkedAt:string;success:number}>();
  return {
    verifiedDraws: verified.size,
    fullPrizeDraws: full ?? 0,
    missingExpectedDrawDates,
    missingExpectedDraws: missingExpectedDrawDates.length,
    lastScheduledCheck: poll ? {checkedAt: poll.checkedAt, successful: Boolean(poll.success)} : null,
  };
}
