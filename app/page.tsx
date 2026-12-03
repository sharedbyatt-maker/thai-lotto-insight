import Home from "../components/home-page";
import {readPublicHome} from "../lib/public-draws";

export const dynamic = "force-dynamic";

export default async function Page({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const params = await searchParams;
  const date = typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : "";
  const ticket = typeof params.ticket === "string" && /^[0-9๐-๙၀-၉]{6}$/.test(params.ticket) ? params.ticket : "";
  const data = await readPublicHome().catch(() => ({status: "source_error"} as const));
  return <Home data={data} initialDate={date} initialTicket={ticket}/>;
}
