import { bangkokDate, nextDrawDate } from "./draw-calendar";
import {and,eq,sql} from "drizzle-orm";
import {env} from "cloudflare:workers";
import {getDb} from "../db";
import {backtestResults,backtestRuns,engineVersions,lotteryDraws,mlRuns,optimizerRuns,predictionResults,predictionRuns,predictions} from "../db/schema";
import {analyzeNumbers,Draw,MIN_HISTORY} from "./analytics";
import {backtestStatisticalReport} from "./optimizer";
import {ANALYSIS_ALGORITHM_VERSION, analysisEngineVersion, analysisInputHash, prepareAnalysis, type PreparedAnalysis} from "./prepare-analysis";
import {analysisSnapshotWrite} from "./analysis-snapshot";
import {logD1WriteAudit} from "./d1-write-audit";

export const ML_MINIMUM_DRAWS=500;
function range(draws:Draw[],idx:number[]){return idx.length?`${draws[idx[0]].drawDate}..${draws[idx.at(-1)!].drawDate}`:"none"}

export async function runAnalysisPipeline(prepared?:PreparedAnalysis){
  const db=getDb(),rows=await db.select().from(lotteryDraws).where(eq(lotteryDraws.validationStatus,"valid")).orderBy(lotteryDraws.drawDate),draws=rows.map(({drawDate,last2,firstPrize})=>({drawDate,last2,firstPrize}));
  if(draws.length<MIN_HISTORY)return{status:"insufficient_data",sampleSize:draws.length,minimum:MIN_HISTORY};
  if (!prepared && (env.THAI_LOTTO_DIRECT_CLOUDFLARE==="true" || process.env.THAI_LOTTO_DIRECT_CLOUDFLARE==="true")) return {status:"queued",sampleSize:draws.length};
  if (prepared && (prepared.algorithmVersion !== ANALYSIS_ALGORITHM_VERSION || prepared.inputHash !== await analysisInputHash(draws))) {
    return {status:"input_changed",sampleSize:draws.length};
  }
  const {inputHash, selected, stats, backtest:bt, publicAnalysis} = prepared ?? await prepareAnalysis(draws);
  const cutoff = rows.at(-1)!.drawDate;
  const now = new Date().toISOString(), version = analysisEngineVersion(cutoff,rows.length,inputHash);
  let engine=(await db.select().from(engineVersions).where(eq(engineVersions.version,version)).limit(1))[0];
  if(!engine)[engine]=await db.insert(engineVersions).values({version,parameters:JSON.stringify(selected.weights),description:"Chronological train/validation selection with one locked-test evaluation",active:false,createdAt:now}).returning();
  const existingOpt=(await db.select().from(optimizerRuns).where(eq(optimizerRuns.engineVersionId,engine.id)).limit(1))[0];
  if(!existingOpt)await db.insert(optimizerRuns).values({engineVersionId:engine.id,weights:JSON.stringify(selected.weights),trainRange:range(draws,selected.split.train),trainCount:selected.train.sampleSize,validationRange:range(draws,selected.split.validation),validationCount:selected.validation.sampleSize,lockedTestRange:range(draws,selected.split.lockedTest),lockedTestCount:selected.lockedTest.sampleSize,trainMetrics:JSON.stringify(selected.train),validationMetrics:JSON.stringify(selected.validation),lockedTestMetrics:JSON.stringify(selected.lockedTest),createdAt:now});
  await saveNumberStatistics(stats,now);
  let backtest=(await db.select().from(backtestRuns).where(and(eq(backtestRuns.engineVersionId,engine.id),eq(backtestRuns.endDate,bt.endDate??""))).limit(1))[0];
  if(!backtest&&bt.sampleSize)[backtest]=await db.insert(backtestRuns).values({engineVersionId:engine.id,startDate:bt.startDate!,endDate:bt.endDate!,sampleSize:bt.sampleSize,top1Rate:bt.top1.rate,top3Rate:bt.top3.rate,top5Rate:bt.top5.rate,top10Rate:bt.top10.rate,splitMetadata:JSON.stringify({...backtestStatisticalReport(bt), model: "fixed_default_weights"}),createdAt:now}).returning();
  else if(backtest)await db.update(backtestRuns).set({splitMetadata:JSON.stringify({...backtestStatisticalReport(bt), model: "fixed_default_weights"})}).where(eq(backtestRuns.id,backtest.id));
  if(backtest){const resultCount=(await db.select({count:sql<number>`count(*)`}).from(backtestResults).where(eq(backtestResults.backtestRunId,backtest.id)))[0]?.count??0;if(resultCount<bt.rows.length){for(let i=resultCount;i<bt.rows.length;i+=10){const saved=await db.insert(backtestResults).values(bt.rows.slice(i,i+10).map(x=>({backtestRunId:backtest.id,drawDate:x.drawDate,dataCutoff:x.dataCutoff,actualResult:x.actual,rank:x.rank,topPicks:JSON.stringify(x.topPicks)}))).returning({id:backtestResults.id});logD1WriteAudit("save_backtest_results",saved.length,{backtestRunId:backtest.id})}}}
  const splitMetadata=JSON.stringify({train:range(draws,selected.split.train),validation:range(draws,selected.split.validation),lockedTest:range(draws,selected.split.lockedTest),chronological:true,randomShuffle:false,inputHash,algorithmVersion:ANALYSIS_ALGORITHM_VERSION});
  const lastMl=(await db.select().from(mlRuns).where(eq(mlRuns.splitMetadata,splitMetadata)).limit(1))[0];
  if(!lastMl)await db.insert(mlRuns).values({status:draws.length<ML_MINIMUM_DRAWS?"scientifically_unjustified":"experimental_not_promoted",reason:draws.length<ML_MINIMUM_DRAWS?`Fewer than ${ML_MINIMUM_DRAWS} draws gives fewer than five observations per 00–99 class on average; ML comparison would be unstable.`:"ML models require a separate reproducible training implementation before promotion.",minimumRequired:ML_MINIMUM_DRAWS,sampleSize:draws.length,splitMetadata,results:JSON.stringify({randomBaseline:{top1:1,top3:3,top5:5,top10:10},statisticalEngine:selected.lockedTest,logisticRegression:null,randomForest:null,gradientBoosting:null}),createdAt:now});
  await evaluateLockedPredictions(rows,now);
  const target=nextDrawDate(rows.at(-1)!.drawDate);
  if(target && target>bangkokDate()){
    await publishLockedPrediction({target, engineId: engine.id,
      parameters: JSON.stringify(selected.weights), dataCutoff: rows.at(-1)!.drawDate, now, stats});

  }
  const analysisWrites=await env.DB.batch<{meta?:{rows_written?:number}}>([
    env.DB.prepare("UPDATE v3_engine_versions SET active=(id=?) WHERE active=1 OR id=?").bind(engine.id,engine.id),
    analysisSnapshotWrite(cutoff,inputHash,publicAnalysis),
  ]);
  logD1WriteAudit("publish_analysis_snapshot",analysisWrites.reduce((n,x)=>n+(x.meta?.rows_written??0),0),{drawCount:draws.length});
  return{status:"ready",sampleSize:draws.length,engineVersion:version,weights:selected.weights,backtest:bt,train:selected.train,validation:selected.validation,lockedTest:selected.lockedTest,predictionTarget:target};
}

async function evaluateLockedPredictions(drawRows:(typeof lotteryDraws.$inferSelect)[],now:string){const db=getDb(),runs=await db.select().from(predictionRuns),byDate=new Map(drawRows.map(x=>[x.drawDate,x]));for(const run of runs){if(!run.lockedAt)continue;const draw=byDate.get(run.drawDate);if(!draw)continue;const prior=(await db.select().from(predictionResults).where(eq(predictionResults.predictionRunId,run.id)).limit(1))[0];if(prior)continue;const hit=(await db.select().from(predictions).where(and(eq(predictions.runId,run.id),eq(predictions.number,draw.last2))).limit(1))[0];const saved=await db.insert(predictionResults).values({predictionRunId:run.id,actualResult:draw.last2,matchedRank:hit?.rank??null,hitTop1:!!hit&&hit.rank<=1,hitTop3:!!hit&&hit.rank<=3,hitTop5:!!hit&&hit.rank<=5,hitTop10:!!hit&&hit.rank<=10,evaluatedAt:now}).onConflictDoNothing({target:predictionResults.predictionRunId}).returning({id:predictionResults.id});logD1WriteAudit("evaluate_locked_prediction",saved.length,{drawDate:draw.drawDate})}}

export async function publishLockedPrediction(input: {
  target: string;
  engineId: number;
  parameters: string;
  dataCutoff: string;
  now: string;
  stats: ReturnType<typeof analyzeNumbers>;
}, database = env.DB) {
  const {target, engineId, parameters, dataCutoff, now, stats} = input;
  if (stats.length !== 100) throw new Error("A prediction requires all 100 ranked numbers");
  // The batch repairs old incomplete runs and leaves previously published runs immutable.
  const predictionWrites=await database.batch<{meta?:{rows_written?:number}}>([
    database.prepare(`
      INSERT INTO v3_prediction_runs(draw_date,engine_version_id,parameters,data_cutoff,generated_at,locked_at)
      SELECT ?,?,?,?,?,''
      WHERE NOT EXISTS(SELECT 1 FROM v3_lottery_draws WHERE draw_date=? AND validation_status='valid')
      ON CONFLICT(draw_date) DO UPDATE SET engine_version_id=excluded.engine_version_id,
        parameters=excluded.parameters,data_cutoff=excluded.data_cutoff,generated_at=excluded.generated_at
      WHERE v3_prediction_runs.locked_at=''
    `).bind(target,engineId,parameters,dataCutoff,now,target),
    database.prepare(`
      DELETE FROM v3_predictions WHERE run_id IN (
        SELECT id FROM v3_prediction_runs WHERE draw_date=? AND locked_at=''
          AND NOT EXISTS(SELECT 1 FROM v3_lottery_draws WHERE draw_date=? AND validation_status='valid')
      )
    `).bind(target,target),
    database.prepare(`
      INSERT INTO v3_predictions(run_id,number,score,component_scores,rank,created_at)
      SELECT run.id,json_extract(value,'$.number'),json_extract(value,'$.score'),
        json_extract(value,'$.components'),json_extract(value,'$.rank'),?
      FROM v3_prediction_runs run,json_each(?)
      WHERE run.draw_date=? AND run.locked_at=''
        AND NOT EXISTS(SELECT 1 FROM v3_lottery_draws WHERE draw_date=? AND validation_status='valid')
    `).bind(now, JSON.stringify(stats.map(({number,score,componentScores,rank}) =>
      ({number,score,components:JSON.stringify(componentScores),rank}))),target,target),
    database.prepare(`
      UPDATE v3_prediction_runs SET locked_at=? WHERE draw_date=? AND locked_at=''
        AND 100=(SELECT COUNT(*) FROM v3_predictions WHERE run_id=v3_prediction_runs.id)
        AND NOT EXISTS(SELECT 1 FROM v3_lottery_draws WHERE draw_date=? AND validation_status='valid')
    `).bind(now,target,target),
  ]);
  logD1WriteAudit("publish_locked_prediction",predictionWrites.reduce((n,x)=>n+(x.meta?.rows_written??0),0),{target});
}


async function saveNumberStatistics(stats:ReturnType<typeof analyzeNumbers>, now:string) {
  const result=await env.DB.prepare(`
    INSERT INTO v3_number_statistics (
      number,period,appearances,recent_appearances,last_seen_draws_ago,average_gap,gap_percentile,
      recent_frequency_score,long_term_frequency_score,gap_score,pair_score,position_score,momentum_score,
      final_score,sample_size,updated_at
    )
    SELECT json_extract(value,'$.number'),'all',json_extract(value,'$.appearances'),
      json_extract(value,'$.recentAppearances'),json_extract(value,'$.lastSeenDrawsAgo'),
      json_extract(value,'$.averageGap'),json_extract(value,'$.gapPercentile'),
      json_extract(value,'$.componentScores.recentFrequency'),json_extract(value,'$.componentScores.longTermFrequency'),
      json_extract(value,'$.componentScores.gap'),json_extract(value,'$.componentScores.pair'),
      json_extract(value,'$.componentScores.position'),json_extract(value,'$.componentScores.momentum'),
      json_extract(value,'$.score'),json_extract(value,'$.sampleSize'),?
    FROM json_each(?) WHERE true
    ON CONFLICT(number,period) DO UPDATE SET
      appearances=excluded.appearances,recent_appearances=excluded.recent_appearances,
      last_seen_draws_ago=excluded.last_seen_draws_ago,average_gap=excluded.average_gap,
      gap_percentile=excluded.gap_percentile,recent_frequency_score=excluded.recent_frequency_score,
      long_term_frequency_score=excluded.long_term_frequency_score,gap_score=excluded.gap_score,
      pair_score=excluded.pair_score,position_score=excluded.position_score,momentum_score=excluded.momentum_score,
      final_score=excluded.final_score,sample_size=excluded.sample_size,updated_at=excluded.updated_at
  `).bind(now,JSON.stringify(stats)).run<{meta?:{rows_written?:number}}>();
  logD1WriteAudit("save_number_statistics",result.meta?.rows_written??0,{count:stats.length});
}
