import { requireAdminApi, unauthorized } from "../../../../lib/admin-auth";
import { runDrawDaySync } from "../../../../lib/draw-day-sync";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!(await requireAdminApi(request,{allowSyncToken:true}))) return unauthorized();
  try {
    return Response.json(await runDrawDaySync(new Date(), true));
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown draw sync error";
    console.error("[draw-sync] Official result sync failed.", { detail });
    return Response.json(
      {
        status: "failed",
        message: "Official result sync failed; the last verified result remains available.",
        detail: detail.slice(0, 300),
      },
      { status: 502 },
    );
  }
}
