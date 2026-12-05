import type {
  ExperimentConditionRun,
  ExperimentDetail,
  ExperimentExecution,
  ExperimentFocalCase,
  Hypothesis,
} from "./experiments";
import type { ConditionsView, Lane } from "./hypothesisLab";

export type LabLayout = {
  showIntro: boolean;
  showFocalPicker: boolean;
  showLearnerTable: boolean;
  candidates: NonNullable<ExperimentDetail["focal_learner_candidates"]>;
  focalCases: ExperimentFocalCase[];
  runs: ExperimentConditionRun[];
  packets: NonNullable<ExperimentExecution["packets"]>;
  showPackets: boolean;
  packetsTitle: string;
  packetsAside: string;
  showPreviousAttempts: boolean;
  olderAttempts: ExperimentExecution[];
};

type LabLayoutInput = {
  hypothesis: Hypothesis;
  lane: Lane;
  conditions: ConditionsView;
  executions: ExperimentExecution[];
  latest: ExperimentExecution | null;
  experiment: ExperimentDetail;
};

const learnerSections = (
  hypothesis: Hypothesis,
  concluded: boolean,
  latest: ExperimentExecution | null,
) => ({
  showFocalPicker: hypothesis === "H2" && !concluded,
  showLearnerTable: hypothesis === "H2" && latest !== null,
});

/** Which sections of a lab lane are drawn, and the lists each one is given. */
export function labLayout({
  hypothesis,
  lane,
  conditions,
  executions,
  latest,
  experiment,
}: LabLayoutInput): LabLayout {
  const concluded = lane.kind === "concluded";
  const packets = latest?.packets ?? [];
  return {
    showIntro: !concluded,
    ...learnerSections(hypothesis, concluded, latest),
    candidates: experiment.focal_learner_candidates ?? [],
    focalCases: latest?.focal_cases ?? [],
    runs: latest?.condition_runs ?? [],
    packets,
    showPackets: packets.length > 0,
    packetsTitle: `${hypothesis} evaluation packets`,
    packetsAside: `${packets.length} packets`,
    showPreviousAttempts: executions.length > 1 && conditions.kind !== "study",
    olderAttempts: executions.slice(1),
  };
}
