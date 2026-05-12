import { apiFetch } from "@/shared/api/client";

import {
  ExperimentApprovedVersion,
  ExperimentConditionRun,
  ExperimentCreateRequest,
  ExperimentDetail,
  ExperimentExecution,
  ExperimentExecutionCreateRequest,
  ExperimentFocalCase,
  ExperimentFocalLearnerOption,
  ExperimentFilters,
  ExperimentLessonOption,
  ExperimentPacketExportResponse,
  ExperimentSummary,
  ExperimentWorkspaceOption,
  EvaluationPacket,
  buildExperimentQuery,
} from "./experiments";

type ExperimentConditionRunPayload = {
  experiment_condition_run_id: string;
  hypothesis: ExperimentConditionRun["hypothesis"];
  condition_code: ExperimentConditionRun["condition_code"];
  learner_id?: string | null;
  artefact_plan_id?: string | null;
  artefact_build_job_id?: string | null;
  artefact_id?: string | null;
  status: string;
  error_message?: string | null;
};

type ExperimentFocalCasePayload = {
  experiment_focal_case_id: string;
  learner_id: string;
  focal_case_type: ExperimentFocalCase["focal_type"];
  learner_state_snapshot?: Record<string, unknown> | null;
  selection_metadata?: Record<string, unknown> | null;
};

type EvaluationPacketPayload = {
  evaluation_packet_id: string;
  packet_code: string;
  hypothesis: ExperimentConditionRun["hypothesis"];
  status: string;
  primary_condition_run_id: string;
  experiment_focal_case_id?: string | null;
  export_refs?: Record<string, unknown> | null;
  condition_run_ids?: string[];
};

type ExperimentExecutionPayload = Omit<
  ExperimentExecution,
  "condition_runs" | "focal_cases" | "packets"
> & {
  condition_runs?: ExperimentConditionRunPayload[];
  focal_cases?: ExperimentFocalCasePayload[];
  packets?: EvaluationPacketPayload[];
};

type ExperimentDetailPayload = {
  experiment: ExperimentSummary;
  executions?: ExperimentExecutionPayload[];
  focal_learner_candidates?: ExperimentFocalLearnerOption[];
  selected_focal_learners?: ExperimentFocalLearnerOption[];
};

type ExperimentFocalLearnerSelectionPayload = {
  experiment_id: string;
  learner_ids: string[];
  candidates?: ExperimentFocalLearnerOption[];
};

type ExperimentPacketExportPayload = {
  execution_id: string;
  hypothesis: ExperimentExecution["hypothesis"];
  packet_count: number;
  packets?: EvaluationPacketPayload[];
};

const normalizeConditionRun = (
  executionId: string,
  run: ExperimentConditionRunPayload
): ExperimentConditionRun => ({
  condition_run_id: run.experiment_condition_run_id,
  execution_id: executionId,
  condition_code: run.condition_code,
  hypothesis: run.hypothesis,
  status: run.status,
  artefact_plan_id: run.artefact_plan_id ?? null,
  artefact_build_job_id: run.artefact_build_job_id ?? null,
  artefact_id: run.artefact_id ?? null,
  learner_id: run.learner_id ?? null,
  focal_case_id: null,
  error_message: run.error_message ?? null,
});

const normalizeFocalCase = (
  executionId: string,
  focalCase: ExperimentFocalCasePayload
): ExperimentFocalCase => ({
  focal_case_id: focalCase.experiment_focal_case_id,
  execution_id: executionId,
  learner_id: focalCase.learner_id,
  focal_type: focalCase.focal_case_type,
  learner_state_snapshot: focalCase.learner_state_snapshot ?? null,
  selection_metadata: focalCase.selection_metadata ?? null,
});

const normalizePacket = (
  executionId: string,
  packet: EvaluationPacketPayload
): EvaluationPacket => ({
  packet_id: packet.evaluation_packet_id,
  packet_code: packet.packet_code,
  execution_id: executionId,
  hypothesis: packet.hypothesis,
  status: packet.status,
  primary_condition_run_id: packet.primary_condition_run_id,
  experiment_focal_case_id: packet.experiment_focal_case_id ?? null,
  condition_run_ids: packet.condition_run_ids ?? [],
  export_refs: packet.export_refs ?? null,
  artefact_ids: null,
});

const normalizeExecution = (
  execution: ExperimentExecutionPayload
): ExperimentExecution => ({
  ...execution,
  condition_runs: (execution.condition_runs ?? []).map((run) =>
    normalizeConditionRun(execution.execution_id, run)
  ),
  focal_cases: (execution.focal_cases ?? []).map((focalCase) =>
    normalizeFocalCase(execution.execution_id, focalCase)
  ),
  packets: (execution.packets ?? []).map((packet) =>
    normalizePacket(execution.execution_id, packet)
  ),
});

/** Lists experiments using the active filter state. */
export const listExperiments = async (filters: ExperimentFilters) => {
  const query = buildExperimentQuery(filters);
  return apiFetch<ExperimentSummary[]>(`/experiments${query ? `?${query}` : ""}`);
};

/** Creates a new lesson-scoped experiment container. */
export const createExperiment = async (payload: ExperimentCreateRequest) =>
  apiFetch<ExperimentSummary>("/experiments", {
    method: "POST",
    body: JSON.stringify(payload),
  });

/** Fetches a single experiment detail payload. */
export const getExperiment = async (experimentId: string) => {
  const response = await apiFetch<ExperimentDetailPayload>(`/experiments/${experimentId}`);
  return {
    ...response.experiment,
    executions: (response.executions ?? []).map(normalizeExecution),
    focal_learner_candidates: response.focal_learner_candidates ?? [],
    selected_focal_learners: response.selected_focal_learners ?? [],
  } satisfies ExperimentDetail;
};

/** Launches an experiment execution. */
export const launchExperimentExecution = async (
  experimentId: string,
  payload: ExperimentExecutionCreateRequest
) =>
  apiFetch<ExperimentExecution>(`/experiments/${experimentId}/executions`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

/** Fetches a single execution detail payload. */
export const getExperimentExecution = async (executionId: string) => {
  const response = await apiFetch<ExperimentExecutionPayload>(
    `/experiments/executions/${executionId}`
  );
  return normalizeExecution(response);
};

/** Exports evaluation packets for an execution. */
export const exportExperimentPackets = async (
  executionId: string
): Promise<ExperimentPacketExportResponse> => {
  const response = await apiFetch<ExperimentPacketExportPayload>(
    `/experiments/executions/${executionId}/packets/export`,
    { method: "POST" }
  );
  return {
    execution_id: response.execution_id,
    hypothesis: response.hypothesis,
    packet_count: response.packet_count,
    packets: (response.packets ?? []).map((packet) =>
      normalizePacket(response.execution_id, packet)
    ),
  };
};

/** Lists researcher-facing workspace options. */
export const listExperimentWorkspaces = async (schoolId?: string) =>
  apiFetch<ExperimentWorkspaceOption[]>(
    `/experiments/workspaces${schoolId ? `?school_id=${schoolId}` : ""}`
  );

/** Lists lessons available inside a selected workspace. */
export const listExperimentWorkspaceLessons = async (workspaceId: string) =>
  apiFetch<ExperimentLessonOption[]>(
    `/experiments/workspaces/${workspaceId}/lessons`
  );

/** Lists approved baseline versions for a selected workspace lesson. */
export const listExperimentApprovedVersions = async (
  workspaceId: string,
  lessonPeriodId: string
) =>
  apiFetch<ExperimentApprovedVersion[]>(
    `/experiments/workspaces/${workspaceId}/lessons/${lessonPeriodId}/approved-versions`
  );

/** Persists focal learners for H2 generation. */
export const updateExperimentFocalLearners = async (
  experimentId: string,
  learnerIds: string[]
) =>
  apiFetch<ExperimentFocalLearnerSelectionPayload>(
    `/experiments/${experimentId}/focal-learners`,
    {
      method: "PUT",
      body: JSON.stringify({ learner_ids: learnerIds }),
    }
  );
