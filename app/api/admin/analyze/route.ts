import {env} from "cloudflare:workers";
import {runAnalysisPipeline} from "../../../../lib/engine";
import {requireAdminApi,unauthorized} from "../../../../lib/admin-auth";
import {isAdminAuthorized} from "../../../../lib/admin-authorization";
import {acquireJobLock,releaseJobLock} from "../../../../lib/operational-guards";
import type {PreparedAnalysis} from "../../../../lib/prepare-analysis";

export const dynamic="force-dynamic";

export async function POST(request: Request) {
  const isPrepared = request.headers.get("content-type")?.split(";")[0] === "application/json";
  const isRunner = isPrepared && isAdminAuthorized(request,null,{SYNC_TOKEN:env.ANALYSIS_TOKEN??process.env.ANALYSIS_TOKEN});
  if (!isRunner && !await requireAdminApi(request)) return unauthorized();
  let owner: string | null = null;
  try {
    owner = await acquireJobLock("analysis");
    if (!owner) return Response.json({status:"busy",message:"Analysis is already running"},{status:409});
    let prepared: PreparedAnalysis | undefined;
    if (isPrepared) {
      const body = await request.text();
      if (body.length > 1_000_000) return Response.json({status:"invalid_input"},{status:413});
      prepared = JSON.parse(body) as PreparedAnalysis;
      if (!prepared?.publicAnalysis || !prepared.selected || !prepared.backtest ||
        prepared.stats?.length !== 100 || !/^[a-f0-9]{64}$/.test(prepared.inputHash)) {
        return Response.json({status:"invalid_input"},{status:400});
      }
    }
    const result = await runAnalysisPipeline(prepared);
    if (result.status === "input_changed") return Response.json(result,{status:409});
    if (request.headers.get("accept")?.includes("text/html")) {
      return Response.redirect(new URL("/admin?analysis="+encodeURIComponent(result.status),request.url),303);
    }
    return Response.json(isPrepared ? {status:result.status,sampleSize:result.sampleSize,predictionTarget:result.predictionTarget} : result);
  } catch (error) {
    return Response.json({status:"failed",message:error instanceof Error?error.message:"Analysis failed"},{status:500});
  } finally {
    if (owner) await releaseJobLock("analysis",owner).catch(error => {
      console.error("Unable to release analysis job lock",error instanceof Error ? error.message : "unknown error");
    });
  }
}
