import {env} from "cloudflare:workers";
import {analysisSnapshotKey, computePublicAnalysis, type VerifiedResult} from "./prepare-analysis";

type Snapshot = ReturnType<typeof computePublicAnalysis>;

export async function saveAnalysisSnapshot(draws:VerifiedResult[], snapshot:Snapshot) {
  const cutoff = draws.at(-1)?.drawDate;
  if (!cutoff) return;
  await env.DB.prepare(`
    INSERT INTO v3_analysis_snapshots(kind,data_cutoff,payload,generated_at) VALUES(?,?,?,?)
    ON CONFLICT(kind,data_cutoff) DO UPDATE SET payload=excluded.payload,generated_at=excluded.generated_at
  `).bind(analysisSnapshotKey(draws.length),cutoff,JSON.stringify(snapshot),new Date().toISOString()).run();
}

export async function readAnalysisSnapshot(count:number, cutoff:string|null):Promise<Snapshot|null> {
  if (!cutoff) return null;
  const row = await env.DB.prepare(
    "SELECT payload FROM v3_analysis_snapshots WHERE kind=? AND data_cutoff=? LIMIT 1",
  ).bind(analysisSnapshotKey(count),cutoff).first<{payload:string}>();
  return row ? JSON.parse(row.payload) as Snapshot : null;
}

export async function getAnalysisSnapshot(draws:VerifiedResult[]) {
  const snapshot = await readAnalysisSnapshot(draws.length,draws.at(-1)?.drawDate??null);
  if (snapshot || process.env.THAI_LOTTO_DIRECT_CLOUDFLARE === "true") return snapshot;
  const computed = computePublicAnalysis(draws);
  await saveAnalysisSnapshot(draws,computed);
  return computed;
}
