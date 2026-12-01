import {importHistoricalBatch} from "../../../../lib/importer";
import {runAnalysisPipeline} from "../../../../lib/engine";
import {requireAdminApi,unauthorized} from "../../../../lib/admin-auth";
import {acquireJobLock,releaseJobLock} from "../../../../lib/operational-guards";

export const dynamic="force-dynamic";
export async function POST(request:Request){
  if(!await requireAdminApi(request,{allowSyncToken:true}))return unauthorized();
  const owner=await acquireJobLock("sync");if(!owner)return Response.json({status:"busy",message:"Sync is already running"},{status:409});
  const form=await request.formData().catch(()=>null),limit=Number(form?.get("limit")??12);
  try{
    const result=await importHistoricalBatch(Number.isFinite(limit)?limit:12);
    const analysisOwner = result.remaining===0 && form?.get("deferAnalysis")!=="true" ? await acquireJobLock("analysis") : null;
    let analysis = null;
    if (analysisOwner) try { analysis = await runAnalysisPipeline(); }
    finally { await releaseJobLock("analysis",analysisOwner); }
    if((request.headers.get("accept")??"").includes("text/html"))return Response.redirect(new URL("/admin?sync="+encodeURIComponent(result.status),request.url),303);
    return Response.json({...result,analysis});
  }catch(e){
    const message=e instanceof Error?e.message:"Sync failed";
    return Response.json({status:"failed",message},{status:502});
  }finally{await releaseJobLock("sync",owner)}
}
