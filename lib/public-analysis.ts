import {and, asc, desc, eq, ne} from "drizzle-orm";
import {getDb} from "../db";
import {engineVersions, lotteryDraws, predictionRuns, predictions} from "../db/schema";
import {MIN_HISTORY} from "./analytics";
import {getAnalysisSnapshot, hasAnalysisSnapshot} from "./analysis-snapshot";
import {publicDataMetadata} from "./freshness";
import {analysisInputHash, analysisSnapshotKey} from "./prepare-analysis";
import {bangkokDate, isExpectedDrawDate, nextDrawDate} from "./draw-calendar";
import {lastSuccessfulSync} from "./public-draws";

async function readAnalysisDraws() {
  return getDb().select({
    drawDate: lotteryDraws.drawDate, firstPrize: lotteryDraws.firstPrize, last2: lotteryDraws.last2,
  }).from(lotteryDraws).where(eq(lotteryDraws.validationStatus,"valid")).orderBy(asc(lotteryDraws.drawDate));
}

export async function readLockedPrediction(limit = 10, drawDate?: string) {
  const db = getDb();
  const [run] = await db.select().from(predictionRuns).where(and(drawDate ? eq(predictionRuns.drawDate,drawDate) : undefined, ne(predictionRuns.lockedAt,"")))
    .orderBy(desc(predictionRuns.drawDate)).limit(1);
  if (!run) return null;
  const [picks, [engine]] = await Promise.all([
    db.select().from(predictions).where(eq(predictions.runId,run.id)).orderBy(predictions.rank).limit(limit),
    db.select().from(engineVersions).where(eq(engineVersions.id,run.engineVersionId)).limit(1),
  ]);
  return {run, engine: engine ?? null, picks};
}

export function parseComponents(raw: string): Record<string, number> {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function upcomingDraw(cutoff: string | null) {
  const today = bangkokDate();
  if (isExpectedDrawDate(today) && (!cutoff || cutoff < today)) return today;
  return nextDrawDate(today);
}

export async function readAnalysisStatus() {
  const draws = await readAnalysisDraws();
  const cutoff = draws.at(-1)?.drawDate;
  const analysisPrepared = cutoff && draws.length >= MIN_HISTORY
    ? await hasAnalysisSnapshot(cutoff,await analysisInputHash(draws),draws.length) : false;
  const target = upcomingDraw(cutoff ?? null);
  // A missing draw-day run cannot be generated retrospectively on the draw date.
  const canPublish = cutoff && target && target > bangkokDate() && nextDrawDate(cutoff) === target;
  const locked = target ? await readLockedPrediction(1, target) : null;
  return {drawCount: draws.length, analysisPrepared, predictionPublishPending: Boolean(canPublish && !locked?.picks.length)};
}

export async function readPredictionCenter() {
  const [draws, lastSync] = await Promise.all([readAnalysisDraws(), lastSuccessfulSync()]);
  const dataCutoff = draws.at(-1)?.drawDate ?? null;
  const nextDraw = upcomingDraw(dataCutoff);
  const locked = nextDraw ? await readLockedPrediction(5, nextDraw) : null;
  const dataMeta = publicDataMetadata({dataCutoff, lastSuccessfulSync: lastSync});
  const inputHash = draws.length >= MIN_HISTORY ? await analysisInputHash(draws) : null;
  const snapshot = inputHash ? await getAnalysisSnapshot(draws,inputHash) : null;
  const outlook = snapshot?.digitFirst;
  const candidate = snapshot?.digitCandidate;
  const latestRun = locked && {
    drawDate: locked.run.drawDate, lockedAt: locked.run.lockedAt,
    dataCutoff: locked.run.dataCutoff, generatedAt: locked.run.generatedAt,
  };
  return {
    status: !dataCutoff ? "sync_pending" : !inputHash ? "insufficient_data" : dataMeta.freshness.isStale ? "stale_data" : "ready",
    drawCount: draws.length,
    dataMeta,
    nextDraw,
    latestRun,
    lockedPrediction: locked && {
      run: latestRun,
      engine: locked.engine && {version: locked.engine.version},
      picks: locked.picks.map(({number, score, rank, componentScores}) => ({number, score, rank, components: parseComponents(componentScores)})),
    },
    digitFirst: outlook && {
      dataCutoff: outlook.dataCutoff, sampleSize: outlook.sampleSize,
      ranking: outlook.ranking.slice(0,10).map(({number, score, rank, components}) => ({number, score, rank, components})),
      tens: outlook.tens.map(publicDigit),
      units: outlook.units.map(publicDigit),
    },
    digitCandidate: candidate && {
      version: candidate.version, selectedConfig: {windowSizes: candidate.selectedConfig.windowSizes ?? []},
      train: candidate.train, validation: candidate.validation, lockedTest: candidate.lockedTest,
      champion: candidate.champion, retained: candidate.retained, rejected: candidate.rejected,
    },
    sumDistribution: snapshot?.patternLab?.sumDistribution.slice(0,7),
    patternRevision: snapshot?.patternLab && inputHash ? analysisSnapshotKey(inputHash) : null,
  };
}

type Digit = NonNullable<Awaited<ReturnType<typeof getAnalysisSnapshot>>>["digitFirst"];
function publicDigit(digit: NonNullable<Digit>["tens"][number]) {
  const {digit: number, rank, score, strength, classification, gap, frequency} = digit;
  return {digit: number, rank, score, strength, classification,
    gap: {currentGap: gap.currentGap, medianGap: gap.medianGap, gapPercentile: gap.gapPercentile},
    frequency: {all: {frequency: frequency.all.frequency}, windows: {30: {frequency: frequency.windows[30].frequency}}},
  };
}

export async function readPublicPatternLab(revision: string | null) {
  const draws = await readAnalysisDraws();
  if (draws.length < MIN_HISTORY) return null;
  const hash = await analysisInputHash(draws);
  if (revision !== analysisSnapshotKey(hash)) return null;
  const {patternLab} = await getAnalysisSnapshot(draws,hash) ?? {};
  if (!patternLab) return null;
  return {
    featureResults: patternLab.featureResults,
    regimes: {
      evenOdd: {validation: patternLab.regimes.evenOdd.validation},
      highLow: {validation: patternLab.regimes.highLow.validation},
      calendar: {validation: patternLab.regimes.calendar.validation},
    },
    formulas: {validation: patternLab.formulas.validation},
  };
}
