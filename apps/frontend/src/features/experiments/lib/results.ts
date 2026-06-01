import { apiFetch } from "@/shared/api/client";

/** One condition's aggregated rater scores (a bar in the comparison chart). */
export type ConditionScoreSeries = {
  condition_code: string;
  n_ratings: number;
  mean_overall: number | null;
  criteria: Record<string, number | null>;
};

/** Per-hypothesis score block (the ordered condition series + its criteria). */
export type HypothesisResults = {
  criteria: string[];
  series: ConditionScoreSeries[];
};

/** One condition run's reproducible replay record. */
export type ReplayRecord = {
  experiment_condition_run_id: string;
  hypothesis: string;
  condition_code: string;
  learner_id: string | null;
  status: string;
  artefact_id: string | null;
  model_name: string | null;
  prompt_version: string | null;
  retrieval_corpus_version: string | null;
  condition_profile: Record<string, unknown> | null;
  validation_result: Record<string, unknown> | null;
};

/** The research-view results bundle for one experiment. */
export type ExperimentResults = {
  experiment_id: string;
  experiment_code?: string;
  found: boolean;
  execution_count: number;
  condition_run_count: number;
  packet_count: number;
  rating_count: number;
  h1: HypothesisResults;
  h2: HypothesisResults;
  replay: ReplayRecord[];
};

/** Fetches the research-view results (per-condition scores + replay) for an experiment. */
export const fetchExperimentResults = (experimentId: string) =>
  apiFetch<ExperimentResults>(`/experiments/${experimentId}/results`);
