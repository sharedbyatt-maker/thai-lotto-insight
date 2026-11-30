import {readAnalysisStatus, readPredictionCenter, readPublicPatternLab} from "../../../lib/public-analysis";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const {searchParams} = new URL(request.url);
  const section = searchParams.get("section");
  try {
    if (section === "status") {
      return Response.json(await readAnalysisStatus(), {headers: {"Cache-Control":"no-store"}});
    }
    if (section === "pattern") {
      const patternLab = await readPublicPatternLab(searchParams.get("revision"));
      return patternLab
        ? Response.json({patternLab}, {headers: {"Cache-Control":"private, max-age=60"}})
        : Response.json({status:"snapshot_changed"}, {status:409, headers: {"Cache-Control":"no-store"}});
    }
    return Response.json(await readPredictionCenter(), {headers: {"Cache-Control":"public, max-age=60"}});
  } catch {
    return Response.json({status:"source_error"}, {status:503, headers: {"Cache-Control":"no-store"}});
  }
}
