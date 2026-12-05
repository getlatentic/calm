import type { InvestigationDetail } from "./experiments";

/** The lesson plans of a study's experiments that have one, in the experiments' order. */
export function planVersionIdsOf(investigation: InvestigationDetail | undefined): string[] {
  return (investigation?.experiments ?? []).flatMap((experiment) =>
    experiment.plan_version_id ? [experiment.plan_version_id] : [],
  );
}
