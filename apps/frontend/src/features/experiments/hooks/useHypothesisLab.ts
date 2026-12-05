import type {
  ExperimentConditionRun,
  ExperimentDetail,
  ExperimentExecution,
  Hypothesis,
} from "../lib/experiments";
import { failedConditionCodes } from "../lib/conditionRuns";
import { type ConditionsView, type Lane, conditionsViewOf, executionsOf, laneOf } from "../lib/hypothesisLab";
import { useDownloadPackPdf } from "./useDownloadLessonPlanPdf";
import {
  useExperiment,
  useExportExperimentPackets,
  useFollowExecution,
  useLaunchExperimentExecution,
  useRetryExperimentCondition,
  useUpdateExperimentFocalLearners,
} from "./useExperiments";
import { useSyntheticProgress } from "./useSyntheticProgress";
import type { GenerationPanelProps } from "../components/generation/types";

export type HypothesisLab =
  | { kind: "loading" }
  | { kind: "missing" }
  | {
      kind: "ready";
      experiment: ExperimentDetail;
      baseHref: string;
      lane: Lane;
      conditions: ConditionsView;
      executions: ExperimentExecution[];
      latest: ExperimentExecution | null;
      generation: GenerationPanelProps;
      focal: {
        selectedLearnerIds: string[];
        isSaving: boolean;
        save: (learnerIds: string[]) => Promise<void>;
      };
      retry: { retryingCode: string | null; retry: (code: string) => void };
      packs: { exportingArtefactId: string | null; exportPack: (artefactId: string) => void };
    };

type ReadyLab = Extract<HypothesisLab, { kind: "ready" }>;

type LabActions = Pick<ReadyLab, "retry" | "packs"> & {
  focal: Omit<ReadyLab["focal"], "selectedLearnerIds">;
  generation: (conditionRuns: ExperimentConditionRun[], experiment: ExperimentDetail) => GenerationPanelProps;
};

/** The mutations and live streams a lane acts through, shaped for the parts that show them. */
function useLabActions(
  experimentId: string,
  hypothesis: Hypothesis,
  latest: ExperimentExecution | null,
  baseHref: string,
): LabActions {
  const latestId = latest?.execution_id ?? null;
  const launch = useLaunchExperimentExecution(experimentId);
  const exportPackets = useExportExperimentPackets(latestId);
  const retry = useRetryExperimentCondition(experimentId);
  const packDownload = useDownloadPackPdf();
  const focal = useUpdateExperimentFocalLearners(experimentId);
  // The page learns that generation ended from its job, so it refreshes even when the socket cannot connect.
  const liveProgress = useSyntheticProgress(experimentId).generation;
  useFollowExecution(experimentId, latestId);

  return {
    generation: (conditionRuns, experiment) => ({
      hypothesis,
      readiness: experiment.readiness,
      latest,
      baseHref,
      isGenerating: launch.isPending,
      isExporting: exportPackets.isPending,
      exportedPackets: exportPackets.data?.packet_count ?? null,
      exportFailed: exportPackets.isError,
      liveProgress,
      failedConditions: failedConditionCodes(conditionRuns),
      onGenerate: () => launch.mutate({ hypothesis }),
      onExport: () => exportPackets.mutate(),
    }),
    focal: {
      isSaving: focal.isPending,
      save: (learnerIds) => focal.mutateAsync(learnerIds).then(() => undefined),
    },
    retry: {
      retryingCode: retry.isPending ? (retry.variables ?? null) : null,
      retry: (code) => retry.mutate(code),
    },
    packs: {
      exportingArtefactId: packDownload.isPending ? (packDownload.variables ?? null) : null,
      exportPack: (artefactId) => packDownload.mutate(artefactId),
    },
  };
}

/**
 * Everything one lab lane (H1 or H2) shows and does: the experiment, its latest
 * execution for the hypothesis, the generation panel's props, and the lane's actions.
 */
export function useHypothesisLab(experimentId: string, hypothesis: Hypothesis): HypothesisLab {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;
  const executions = executionsOf(experiment?.executions, hypothesis);
  const latest = executions[0] ?? null;
  const baseHref = `/research/experiments/${experimentId}`;
  const actions = useLabActions(experimentId, hypothesis, latest, baseHref);

  if (experimentQuery.isLoading) return { kind: "loading" };
  if (experimentQuery.isError || !experiment) return { kind: "missing" };

  const conditionRuns = latest?.condition_runs ?? [];
  return {
    kind: "ready",
    experiment,
    baseHref,
    lane: laneOf(hypothesis, experiment, latest),
    conditions: conditionsViewOf(hypothesis, executions, conditionRuns),
    executions,
    latest,
    generation: actions.generation(conditionRuns, experiment),
    focal: {
      ...actions.focal,
      selectedLearnerIds: (experiment.selected_focal_learners ?? []).map((item) => item.learner_id),
    },
    retry: actions.retry,
    packs: actions.packs,
  };
}
