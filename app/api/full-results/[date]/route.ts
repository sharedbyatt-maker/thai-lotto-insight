import {getStoredFullDraw, isOfficialDraw, VerifiedDrawUnavailableError} from "../../../../lib/full-ticket-checker";

export async function GET(_: Request, {params}: {params: Promise<{date: string}>}) {
  const {date} = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({status: "unavailable"}, {status: 404});
  try {
    const draw = await getStoredFullDraw(date);
    const isOfficial = isOfficialDraw(draw);
    const cache = isOfficial && draw.completeness === "FULL_PRIZE_SET_VERIFIED" ? "public, max-age=300" : "no-store";
    return Response.json({status: "ready", servedFrom: isOfficial ? "verified_database" : "database", draw}, {
      headers: {"Cache-Control": cache},
    });
  } catch (error) {
    return Response.json({status: "unavailable"}, {
      status: error instanceof VerifiedDrawUnavailableError || (error instanceof Error && /draw date/i.test(error.message)) ? 404 : 503,
      headers: {"Cache-Control": "no-store"},
    });
  }
}
