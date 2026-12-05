import { useExperiment } from "../hooks/useExperiments";
import { useExperimentStatistics } from "../hooks/useExperimentResults";
import { useExperimentWorkflow } from "../hooks/useExperimentWorkflow";
import type { ExperimentDetail, ExperimentStatistics } from "../lib/experiments";
import type { WorkflowSnapshot } from "../lib/workflow";

export type ExperimentOverview =
  | { kind: "loading" }
  | { kind: "missing" }
  | {
      kind: "ready";
      experiment: ExperimentDetail;
      stats: ExperimentStatistics | undefined;
      snapshot: WorkflowSnapshot | undefined;
    };

/**
 * Which one thing the overview shows. The four-streams cards are worked out here from the
 * experiment; the workflow checklist, next action and attention list come from the `/workflow`
 * endpoint.
 */
export function useExperimentOverview(experimentId: string): ExperimentOverview {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;
  const stats = useExperimentStatistics(experiment?.experiment_id ?? null).data ?? undefined;
  const snapshot = useExperimentWorkflow(experiment?.experiment_id ?? null).data;

  if (experimentQuery.isLoading) return { kind: "loading" };
  if (experimentQuery.isError || !experiment) return { kind: "missing" };
  return { kind: "ready", experiment, stats, snapshot };
}
