import {desc, eq, ne} from "drizzle-orm";
import {getDb} from "../db";
import {lotteryDraws, predictionRuns, predictions, syncRuns} from "../db/schema";
import {MIN_HISTORY} from "./analytics";
import {publicDataMetadata} from "./freshness";
import {getPersistedFullDraw} from "./full-prize-store";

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

async function lastSuccessfulSync() {
  const [sync] = await getDb().select({completedAt: syncRuns.completedAt})
    .from(syncRuns).where(eq(syncRuns.status, "success")).orderBy(desc(syncRuns.id)).limit(1);
  return sync?.completedAt ?? null;
}

function drawStatus(cutoff: string | null, stale: boolean) {
  return !cutoff ? "sync_pending" : stale ? "stale_data" : "ready";
}

export async function readPublicResults() {
  const results = await getDb().select(summary).from(lotteryDraws)
    .where(eq(lotteryDraws.validationStatus, "valid")).orderBy(desc(lotteryDraws.drawDate));
  const dataCutoff = results[0]?.drawDate ?? null;
  const dataMeta = publicDataMetadata({dataCutoff, lastSuccessfulSync: await lastSuccessfulSync()});
  return {status: drawStatus(dataCutoff, dataMeta.freshness.isStale), count: results.length, dataMeta, results};
}

export async function readPublicHome() {
  const db = getDb();
  const [latest] = await db.select(summary).from(lotteryDraws).where(eq(lotteryDraws.validationStatus, "valid"))
    .orderBy(desc(lotteryDraws.drawDate)).limit(1);
  const drawCount = await db.$count(lotteryDraws, eq(lotteryDraws.validationStatus, "valid"));
  const recentDraws = await db.select(summary).from(lotteryDraws).where(eq(lotteryDraws.validationStatus, "valid")).orderBy(desc(lotteryDraws.drawDate)).limit(8);
  const recentFullDraws = await Promise.all(recentDraws.map(draw => getPersistedFullDraw(draw.drawDate))); 
  const latestFullDraw = recentFullDraws.find((draw): draw is NonNullable<typeof draw> => draw !== null) ?? null;
  const dataCutoff = latest?.drawDate ?? null;
  const dataMeta = publicDataMetadata({dataCutoff, lastSuccessfulSync: await lastSuccessfulSync()});
  const [run] = drawCount >= MIN_HISTORY
    ? await db.select({id: predictionRuns.id}).from(predictionRuns).where(ne(predictionRuns.lockedAt, ""))
      .orderBy(desc(predictionRuns.drawDate)).limit(1)
    : [];
  const picks = run ? await db.select({number: predictions.number}).from(predictions)
    .where(eq(predictions.runId, run.id)).orderBy(predictions.rank).limit(5) : [];
  return {
    status: drawStatus(dataCutoff, dataMeta.freshness.isStale),
    latest: latest ?? null,
    recentDraws,
    recentFullDraws,
    latestFullDraw,
    drawCount,
    lockedPrediction: picks.length ? {picks} : null,
    dataMeta,
  };
}
