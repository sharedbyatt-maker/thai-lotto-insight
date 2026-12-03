import {permanentRedirect} from "next/navigation";
import {ticketCheckerHref} from "../../lib/ticket-check-link";

export default async function Page({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const {date, ticket} = await searchParams;
  permanentRedirect(ticketCheckerHref(typeof date === "string" ? date : undefined, typeof ticket === "string" ? ticket : undefined));
}
