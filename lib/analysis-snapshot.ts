import {env} from "cloudflare:workers";
import {ANALYSIS_ALGORITHM_VERSION, analysisEngineVersion, analysisInputHash, analysisSnapshotKey, computePublicAnalysis, type VerifiedResult} from "./prepare-analysis";

type Snapshot = ReturnType<typeof computePublicAnalysis>;

// The deployment can carry a read-only snapshot from the verified public archive.
async function readDeploymentSnapshot(inputHash: string): Promise<Snapshot | null> {
  if (!env.ASSETS) return null;
  try {
    const response = await env.ASSETS.fetch(new Request("https://assets.internal/_prepared-analysis.json"));
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return null;
    const source = await response.json() as {
      inputHash: string; algorithmVersion: string; publicAnalysis: Snapshot;
    };
    return source.inputHash === inputHash && source.algorithmVersion === ANALYSIS_ALGORITHM_VERSION
      ? source.publicAnalysis : null;
  } catch {
    return null;
  }
}

export function analysisSnapshotWrite(cutoff: string, inputHash: string, snapshot: Snapshot) {
  return env.DB.prepare(`
    INSERT INTO v3_analysis_snapshots(kind,data_cutoff,payload,generated_at) VALUES(?,?,?,?)
    ON CONFLICT(kind,data_cutoff) DO UPDATE SET payload=excluded.payload,generated_at=excluded.generated_at
  `).bind(analysisSnapshotKey(inputHash),cutoff,JSON.stringify(snapshot),new Date().toISOString());
}

export async function getAnalysisSnapshot(draws: VerifiedResult[], inputHash?: string) {
  const cutoff = draws.at(-1)?.drawDate;
  if (!cutoff) return null;
  const hash = inputHash ?? await analysisInputHash(draws);
  const row = await env.DB.prepare(
    "SELECT payload FROM v3_analysis_snapshots WHERE kind=? AND data_cutoff=? LIMIT 1",
  ).bind(analysisSnapshotKey(hash),cutoff).first<{payload:string}>();
  if (row) return JSON.parse(row.payload) as Snapshot;
  if (env.THAI_LOTTO_DIRECT_CLOUDFLARE === "true" || process.env.THAI_LOTTO_DIRECT_CLOUDFLARE === "true") {
    return readDeploymentSnapshot(hash);
  }
  const computed = computePublicAnalysis(draws);
  await analysisSnapshotWrite(cutoff,hash,computed).run();
  return computed;
}

export async function hasAnalysisSnapshot(cutoff: string, inputHash: string, count: number) {
  const row = await env.DB.prepare(
    `SELECT 1 AS present FROM v3_analysis_snapshots WHERE kind=? AND data_cutoff=?
      AND EXISTS(SELECT 1 FROM v3_engine_versions WHERE version=? AND active=1) LIMIT 1`,
  ).bind(analysisSnapshotKey(inputHash),cutoff,analysisEngineVersion(cutoff,count,inputHash)).first();
  return row !== null;
}
