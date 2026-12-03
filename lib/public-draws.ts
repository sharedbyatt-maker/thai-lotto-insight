import {desc, eq, ne} from "drizzle-orm";
import {getDb} from "../db";
import {lotteryDraws, predictionRuns, predictions, syncRuns} from "../db/schema";
import {MIN_HISTORY} from "./analytics";
import {publicDataMetadata} from "./freshness";
import {getStoredFullDraw, isOfficialDraw, VerifiedDrawUnavailableError} from "./full-ticket-checker";

const summary = {
  drawDate: lotteryDraws.drawDate,
  firstPrize: lotteryDraws.firstPrize,
  front31: lotteryDraws.front31,
  front32: lotteryDraws.front32,
  last31: lotteryDraws.last31,
  last32: lotteryDraws.last32,
  last2: lotteryDraws.last2,
  sourceName: lotteryDraws.sourceName,
  verificationStatus: lotteryDraws.verificationStatus,
};

export async function lastSuccessfulSync() {
  const [sync] = await getDb().select({completedAt: syncRuns.completedAt})
    .from(syncRuns).where(eq(syncRuns.status, "success")).orderBy(desc(syncRuns.id)).limit(1);
  return sync?.completedAt ?? null;
}

function drawStatus(cutoff: string | null, stale: boolean) {
  return !cutoff ? "sync_pending" : stale ? "stale_data" : "ready";
}

export async function readCurrentDraw() {
  try {
    return await getStoredFullDraw();
  } catch (error) {
    if (error instanceof VerifiedDrawUnavailableError) return null;
    throw error;
  }
}

export async function readPublicResults() {
  const results = await getDb().select(summary).from(lotteryDraws)
    .where(eq(lotteryDraws.validationStatus, "valid")).orderBy(desc(lotteryDraws.drawDate));
  const dataCutoff = results[0]?.drawDate ?? null;
  const dataMeta = publicDataMetadata({dataCutoff, lastSuccessfulSync: await lastSuccessfulSync()});
  const current = await readCurrentDraw();
  const liveDraw = current && !isOfficialDraw(current) ? current : null;
  return {status: drawStatus(dataCutoff, dataMeta.freshness.isStale), count: results.length, dataMeta, results, liveDraw};
}

export async function readPublicHome() {
  const db = getDb();
  const valid = eq(lotteryDraws.validationStatus, "valid");
  const [recentDraws, drawCount, lastSync] = await Promise.all([
    db.select(summary).from(lotteryDraws).where(valid).orderBy(desc(lotteryDraws.drawDate)).limit(8),
    db.$count(lotteryDraws, valid),
    lastSuccessfulSync(),
  ]);
  const latest = recentDraws[0] ?? null;
  const latestFullDraw = await readCurrentDraw();
  const dataCutoff = latest?.drawDate ?? null;
  const dataMeta = publicDataMetadata({dataCutoff, lastSuccessfulSync: lastSync});
  const [run] = drawCount >= MIN_HISTORY
    ? await db.select({id: predictionRuns.id}).from(predictionRuns).where(ne(predictionRuns.lockedAt, ""))
      .orderBy(desc(predictionRuns.drawDate)).limit(1)
    : [];
  const picks = run ? await db.select({number: predictions.number}).from(predictions)
    .where(eq(predictions.runId, run.id)).orderBy(predictions.rank).limit(5) : [];
  return {
    status: drawStatus(dataCutoff, dataMeta.freshness.isStale),
    latest,
    recentDraws,
    latestFullDraw,
    drawCount,
    lockedPrediction: picks.length ? {picks} : null,
    dataMeta,
  };
}
