import Home from "../components/home-page";
import {readPublicHome} from "../lib/public-draws";

export const dynamic = "force-dynamic";

export default async function Page() {
  const data = await readPublicHome().catch(() => ({status: "source_error"} as const));
  return <Home data={data}/>;
}
