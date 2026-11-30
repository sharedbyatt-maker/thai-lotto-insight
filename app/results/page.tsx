import ResultsPage from "../../components/results-page";
import {readPublicResults} from "../../lib/public-draws";

export const dynamic = "force-dynamic";

export default async function Page() {
  const data = await readPublicResults().catch(() => ({status: "source_error", results: []} as const));
  return <ResultsPage data={data}/>;
}
