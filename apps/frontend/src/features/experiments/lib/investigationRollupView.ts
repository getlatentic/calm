import type { InvestigationResultsRollup } from "./experiments";

import { type LoadedView, resolveLoaded } from "./loadedView";

/** A study with no experiments has no results to roll up, so it reads as missing. */
export function resolveRollupView(
  rollup: InvestigationResultsRollup | undefined,
  isLoading: boolean,
): LoadedView<InvestigationResultsRollup> {
  const withExperiments = rollup && rollup.experiment_count > 0 ? rollup : undefined;
  return resolveLoaded(isLoading, withExperiments);
}
