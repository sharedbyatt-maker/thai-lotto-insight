import {analyzeNumbers, MIN_HISTORY, walkForwardBacktest} from "./analytics";
import {analyzeDigitFirst, runDigitAblation} from "./digit-engine";
import {nextDrawDate} from "./draw-calendar";
import {selectWeights} from "./optimizer";
import {runPatternLab} from "./pattern-lab";

export type VerifiedResult = {drawDate:string; last2:string; firstPrize:string};

// Bump when analysis inputs, scoring algorithms, or the stored payload change.
export const ANALYSIS_ALGORITHM_VERSION = "v3.1-stat-r2";

export function analysisSnapshotKey(inputHash: string) {
  return `prepared-analysis:${ANALYSIS_ALGORITHM_VERSION}:${inputHash}`;
}

export function analysisEngineVersion(cutoff: string, count: number, inputHash: string) {
  return `${ANALYSIS_ALGORITHM_VERSION}-${cutoff}-n${count}-${inputHash}`;
}

export async function analysisInputHash(draws:VerifiedResult[]) {
  const input = draws.map(({drawDate,last2,firstPrize}) => [drawDate,last2,firstPrize].join(":")).join("\n");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2,"0")).join("");
}

export function computePublicAnalysis(draws:VerifiedResult[]) {
  const digitCandidate = runDigitAblation(draws);
  const targetDate = nextDrawDate(draws.at(-1)!.drawDate) ?? undefined;
  return {
    digitCandidate,
    digitFirst: digitCandidate ? analyzeDigitFirst(draws,{...digitCandidate.selectedConfig,targetDate}) : null,
    patternLab: digitCandidate ? runPatternLab(draws,digitCandidate) : null,
    statistics: analyzeNumbers(draws),
  };
}

export async function prepareAnalysis(draws:VerifiedResult[]) {
  const selected = selectWeights(draws);
  return {
    inputHash: await analysisInputHash(draws),
    algorithmVersion: ANALYSIS_ALGORITHM_VERSION,
    selected,
    stats: analyzeNumbers(draws,selected.weights),
    backtest: walkForwardBacktest(draws,MIN_HISTORY),
    publicAnalysis: computePublicAnalysis(draws),
  };
}

export type PreparedAnalysis = Awaited<ReturnType<typeof prepareAnalysis>>;
