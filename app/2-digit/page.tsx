import {readPredictionCenter} from "../../lib/public-analysis";
import PredictionCenter from "./prediction-center";

export const dynamic = "force-dynamic";

export default async function Page() {
  const data = await readPredictionCenter().catch(() => null);
  return <PredictionCenter data={data}/>;
}
