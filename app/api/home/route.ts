import {readPublicHome} from "../../../lib/public-draws";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await readPublicHome(), {headers: {"Cache-Control": "public, max-age=120, stale-while-revalidate=600"}});
  } catch {
    return Response.json({status: "source_error"}, {status: 503, headers: {"Cache-Control": "no-store"}});
  }
}
