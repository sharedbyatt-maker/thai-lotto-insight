import {ticketCheckerHref} from "../../lib/ticket-check-link";

export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const location = ticketCheckerHref(query.get("date") ?? undefined, query.get("ticket") ?? undefined);
  return new Response(null, {status: 308, headers: {Location: location}});
}
