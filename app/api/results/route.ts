import {readPublicResults} from "../../../lib/public-draws";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await readPublicResults(), {headers: {"Cache-Control": "public, max-age=300"}});
  } catch {
    return Response.json({status: "source_error", results: []}, {status: 503, headers: {"Cache-Control": "no-store"}});
  }
}
