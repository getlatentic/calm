import type { ComparePackManifest, LessonStepStructured } from "@calm/react";

/** Supported experiment hypotheses. */
export const EXPERIMENT_HYPOTHESES = ["H1", "H2"] as const;

/**
 * Supported condition codes across H1 and H2 — the single frontend source of truth.
 * H1 conditions are the `C*` codes; H2 conditions are the `P*` codes. Adding/removing a
 * condition is a one-line edit here (everything that lists conditions derives from this).
 */
export const CONDITION_CODES = ["C0", "C1", "C2", "C3", "C4", "P0", "P1"] as const;

/** Known execution status values. */
export const EXECUTION_STATUSES = [
  "draft",
  "queued",
  "running",
  "succeeded",
  "failed",
  "cancelled",
] as const;

/** Hypothesis identifier. */
export type Hypothesis = (typeof EXPERIMENT_HYPOTHESES)[number];

/** Condition identifier. */
export type ConditionCode = (typeof CONDITION_CODES)[number];

/** Execution state identifier. */
export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number];

/** Packet export state. */
export type PacketStatus = "draft" | "exported" | "failed" | "queued" | "ready";

/** Persisted focal-case category. */
export type FocalCaseType =
  | "extend"
  | "mixed_or_misconception"
  | "reinforce"
  | "remediate";

/** Human-facing readiness flags for an experiment. */
export type ExperimentReadiness = {
  base_pack_approved?: boolean;
  /**
   * The class base-pack artefact the teacher reviews + accepts (null before it
   *  has been generated). The teacher's review page links to this id.
   */
  base_pack_artefact_id?: null | string;
  base_pack_ready: boolean;
  baseline_selected: boolean;
  h1_ready: boolean;
  h2_base_approved?: boolean;
  /** H2's base: the first draw's C3 pack, approved programmatically in C4's place. */
  h2_base_pack_artefact_id?: null | string;
  h2_ready: boolean;
  learner_evidence_ready: boolean;
  lesson_approved: boolean;
  lesson_note_approved?: boolean;
  /**
   * The lesson's newest lesson note, and whether the teacher has approved it. The
   *  class revision note is grounded in it, so it waits for the approval.
   */
  lesson_note_artefact_id?: null | string;
};

/** One live progress event streamed over the synthetic-test WebSocket. */
export type SyntheticProgressEvent = {
  done?: number;
  flow: string;
  message?: string;
  phase: string;
  total?: number;
  type: "done" | "error" | "progress" | "start";
};

/** Hypothesis-specific experiment summary used by split H1/H2 pages. */
export type ExperimentHypothesisSummary = {
  execution_count: number;
  latest_attempt_number?: null | number;
  latest_execution_id?: null | string;
  latest_execution_status?: null | string;
  ready: boolean;
};

/** Filter values used by the experiment list page. */
export type ExperimentFilters = {
  experimentCode?: string;
  hypothesis?: "" | Hypothesis;
  query?: string;
  schoolId?: string;
  status?: string;
  teacherId?: string;
  teacherWorkspaceId?: string;
};

/** Payload used when creating an experiment container. */
export type ExperimentCreateRequest = {
  /** The parent study — every experiment belongs to one. */
  investigation_id: string;
  /** The experiment is created against a lesson; its own plan is authored after. */
  lesson_period_id: string;
  teacher_workspace_id: string;
};

/** Selector option for researcher-facing workspace picking. */
export type ExperimentWorkspaceOption = {
  academic_year: string;
  class_id: string;
  class_name: string;
  grade_level: string;
  is_primary: boolean;
  school_code: string;
  school_id: string;
  school_name: string;
  subject_code: string;
  subject_name: string;
  teacher_id: string;
  teacher_name?: null | string;
  teacher_workspace_id: string;
  term: string;
  term_class_subject_id: string;
  workspace_name: string;
};

/** Selector option for lesson picking inside a workspace. */
export type ExperimentLessonOption = {
  approved_version_count: number;
  latest_approved_version_id?: null | string;
  latest_approved_version_label?: null | string;
  lesson_period_id: string;
  lesson_subtitle?: null | string;
  lesson_title: string;
  period_number: number;
  week_number: number;
};

/** Selector option for approved baseline version picking. */
export type ExperimentApprovedVersion = {
  approved_at?: null | string;
  approved_by?: null | string;
  lesson_period_id?: null | string;
  lesson_subtitle?: null | string;
  lesson_title: string;
  plan_id: string;
  plan_version_id: string;
  version_label: string;
};

/** Candidate learner that can be saved for H2. */
export type ExperimentFocalLearnerOption = {
  has_evidence: boolean;
  latest_diagnostic_id?: null | string;
  latest_submitted_at?: null | string;
  learner_id: string;
  learner_name: string;
};

/** Summary row shown in the experiments list. */
/** Configured default lesson context for the synthetic harness (a 3rd-term subtopic). */
export type ResearchDefaults = {
  grade: string;
  subject: string;
  subtopic: string;
  term: string;
};

export type ExperimentSummary = {
  academic_year?: null | string;
  baseline_approved_by?: null | string;
  baseline_version_label?: null | string;
  class_id?: null | string;
  class_name?: null | string;
  created_at?: null | string;
  diagnostic_count: number;
  ended_at?: null | string;
  ended_by?: null | string;
  /** Derived from ratings: synthetic, live, mixed, or null (not yet evaluated). */
  evaluation_mode?: "live" | "mixed" | "synthetic" | null;
  execution_count?: null | number;
  experiment_code: string;
  experiment_id: string;
  focal_learner_count: number;
  grade_level?: null | string;
  h1_summary: ExperimentHypothesisSummary;
  h2_summary: ExperimentHypothesisSummary;
  hypothesis?: Hypothesis | null;
  investigation_code?: null | string;
  /** Parent study (containment breadcrumb); null when the lesson is in no investigation. */
  investigation_id?: null | string;
  is_sandbox?: boolean;
  latest_execution_status?: null | string;
  learner_count: number;
  lesson_period_id?: null | string;
  lesson_subtitle?: null | string;
  lesson_title?: null | string;
  lifecycle_status?: string;
  // Null while the experiment awaits its own teacher-authored plan.
  plan_version_id: null | string;
  readiness: ExperimentReadiness;
  school_code?: null | string;
  school_id?: null | string;
  school_name?: null | string;
  status: string;
  subject_code?: null | string;
  subject_name?: null | string;
  teacher_id?: null | string;
  teacher_name?: null | string;
  teacher_workspace_id: string;
  term?: null | string;
  workspace_name?: null | string;
};

/** Per-hypothesis rater-rating progress for a study. */
export type RatingsHypothesisSummary = {
  mean_overall: null | number;
  packet_count: number;
  rating_count: number;
};

/** Synthetic dry-run (proxy) ratings — excluded from the reported expert numbers. */
export type SyntheticRatingsSummary = {
  /** Mean overall per condition code (C0–C4 / P0–P1). */
  by_condition: Record<string, null | number>;
  distinct_raters: number;
  mean_overall: null | number;
  rated_packet_count: number;
  rating_count: number;
};

/**
 * Rater-rating progress for a study (research results dashboard). Top-level fields are
 * expert-only (the reported numbers); `synthetic` carries the dry-run proxy separately.
 */
export type ExperimentRatingsSummary = {
  by_hypothesis: Record<string, RatingsHypothesisSummary>;
  distinct_raters: number;
  experiment_id: string;
  mean_overall: null | number;
  packet_count: number;
  rated_packet_count: number;
  synthetic: null | SyntheticRatingsSummary;
  total_ratings: number;
};

/** One member experiment of a study, projected for the study dashboard. */
export type InvestigationExperimentRow = {
  class_name?: null | string;
  experiment_code: string;
  experiment_id: string;
  grade_level?: null | string;
  is_sandbox?: boolean;
  lesson_period_id?: null | string;
  lesson_subtitle?: null | string;
  lesson_title?: null | string;
  lifecycle_status?: string;
  period_number?: null | number;
  plan_version_id?: null | string;
  school_name?: null | string;
  status: string;
  subject_name?: null | string;
  term?: null | string;
  week_number?: null | number;
};

/** An investigation (study) row in the list — the explicit parent of its experiments. */
export type InvestigationSummary = {
  created_at?: null | string;
  description?: null | string;
  ended_at?: null | string;
  ended_by?: null | string;
  experiment_count: number;
  investigation_code: string;
  investigation_id: string;
  status: string;
  title: string;
};

/** Whether this server holds the study imported from the published datasets. */
export type PublishedStudy = { imported: boolean; investigation_id: string; };

/** Full investigation detail: its member experiments. */
export type InvestigationDetail = InvestigationSummary & {
  experiments: InvestigationExperimentRow[];
};

/** Create-investigation payload (the study is created empty; experiments are added after). */
export type InvestigationCreateRequest = {
  description?: null | string;
  title: string;
};

/** One experiment's rating result within an investigation rollup. */
export type InvestigationExperimentResult = {
  experiment_id: string;
  mean_overall: null | number;
  packet_count: number;
  rated_packet_count: number;
  total_ratings: number;
};

/** Rolled-up rater results across all experiments in an investigation's scope. */
export type InvestigationResultsRollup = {
  distinct_raters: number;
  experiment_count: number;
  investigation_id: string;
  mean_overall: null | number;
  packet_count: number;
  per_experiment: InvestigationExperimentResult[];
  rated_packet_count: number;
  total_ratings: number;
};

/** One row of an offline (bulk) rating import. */
export type RatingImportRow = {
  notes?: string;
  overall_score: number;
  packet_code: string;
  rater_name: string;
  rubric_scores?: Record<string, number>;
};

/** The outcome of an offline rating import. */
export type RatingImportResult = {
  errors: string[];
  imported: number;
  skipped: number;
  updated: number;
};

/** One H1 condition (C0–C4) and its rendered base pack. */
export type CompareConditionPack = {
  artefact_id: null | string;
  condition_code: string;
  manifest: ComparePackManifest | null;
};

/** One band's H2 packs: the shared base (P0) vs the personalised pack (P1). */
export type CompareBandPack = {
  band: string;
  base: ComparePackManifest | null;
  learner_id: string;
  personalised: ComparePackManifest | null;
};

/** The full condition comparison for one experiment/lesson. */
export type ExperimentComparison = {
  experiment_id: string;
  h1: CompareConditionPack[];
  h2_bands: CompareBandPack[];
};

/** One MCQ item shown in the journey diagnostic step (no answers exposed). */
export type DiagnosticQuestionItem = {
  difficulty?: null | string;
  item_id: string;
  options: Record<string, string>;
  stem: string;
};

/** A lesson objective with its MCQ items (the diagnostic the student took). */
export type DiagnosticObjectiveQuestions = {
  items: DiagnosticQuestionItem[];
  lesson_objective_id: string;
  objective_text?: null | string;
};

/** The lesson's per-objective MCQ diagnostic for the journey view. */
export type DiagnosticQuestions = {
  objectives: DiagnosticObjectiveQuestions[];
  plan_version_id: string;
  subject?: null | string;
  subtopic?: null | string;
  topic?: null | string;
};

/** Execution launch payload. */
export type ExperimentExecutionCreateRequest = {
  hypothesis: Hypothesis;
  runtime_snapshot?: Record<string, unknown>;
};

/** Experiment condition run detail. */
export type ExperimentConditionRun = {
  artefact_build_job_id?: null | string;
  artefact_id?: null | string;
  artefact_plan_id?: null | string;
  condition_code: ConditionCode;
  condition_run_id: string;
  error_message?: null | string;
  execution_id: string;
  focal_case_id?: null | string;
  hypothesis: Hypothesis;
  learner_id?: null | string;
  status: string;
};

/** Experiment focal-case detail. */
export type ExperimentFocalCase = {
  execution_id: string;
  focal_case_id: string;
  focal_type: FocalCaseType;
  learner_id: string;
  learner_name?: null | string;
  learner_state_snapshot?: null | Record<string, unknown>;
  selection_metadata?: null | Record<string, unknown>;
};

/** Exported evaluation packet detail. */
export type EvaluationPacket = {
  artefact_ids?: null | string[];
  condition_run_ids?: null | string[];
  execution_id: string;
  experiment_focal_case_id?: null | string;
  export_refs?: null | Record<string, unknown>;
  hypothesis: Hypothesis;
  packet_code: string;
  packet_id: string;
  primary_condition_run_id: string;
  status: PacketStatus | string;
};

/** Structured failure category set by the backend worker (null unless failed). */
export type ExecutionErrorCategory =
  | "cancelled"
  | "generation"
  | "inputs_missing"
  | "persistence";

/** Execution detail shown in the experiment page. */
export type ExperimentExecution = {
  attempt_number: number;
  condition_runs?: ExperimentConditionRun[];
  created_at?: null | string;
  /** Why it failed, classified server-side by exception type. */
  error_category?: ExecutionErrorCategory | null | string;
  error_message?: null | string;
  execution_id: string;
  experiment_id: string;
  focal_cases?: ExperimentFocalCase[];
  hypothesis: Hypothesis;
  packets?: EvaluationPacket[];
  runtime_snapshot?: null | Record<string, unknown>;
  status: ExecutionStatus | string;
  updated_at?: null | string;
};

/** Full experiment detail contract. */
export type ExperimentDetail = ExperimentSummary & {
  executions?: ExperimentExecution[];
  focal_learner_candidates?: ExperimentFocalLearnerOption[];
  selected_focal_learners?: ExperimentFocalLearnerOption[];
};

/** Packet export response contract. */
export type ExperimentPacketExportResponse = {
  execution_id: string;
  hypothesis: Hypothesis;
  packet_count: number;
  packets: EvaluationPacket[];
};

/** Builds the query string for the experiment list API. */
export const buildExperimentQuery = (filters: ExperimentFilters) => {
  const params = new URLSearchParams();
  if (filters.schoolId) params.set("school_id", filters.schoolId);
  if (filters.teacherId) params.set("teacher_id", filters.teacherId);
  if (filters.teacherWorkspaceId) {
    params.set("teacher_workspace_id", filters.teacherWorkspaceId);
  }
  if (filters.experimentCode) params.set("experiment_code", filters.experimentCode);
  if (filters.query) params.set("query", filters.query);
  if (filters.hypothesis) params.set("hypothesis", filters.hypothesis);
  if (filters.status) params.set("status", filters.status);
  return params.toString();
};

/** Returns the primary human-facing experiment title. */
export const experimentTitle = (experiment: ExperimentSummary | null) =>
  experiment?.lesson_title?.trim() ||
  experiment?.lesson_subtitle?.trim() ||
  experiment?.experiment_code ||
  "Experiment";

/** Returns the human-facing subtitle shown under experiment titles. */
export const experimentSubtitle = (experiment: ExperimentSummary | null) => {
  const parts = [
    experiment?.school_name,
    experiment?.class_name,
    experiment?.subject_name,
    experiment?.teacher_name,
  ]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));
  return parts.join(" • ");
};

/** Returns the tone token used for status pills. */
export const executionStatusTone = (status: string) => {
  const value = status.toLowerCase();
  if (value.includes("fail")) return "danger";
  if (value.includes("run")) return "warning";
  if (value.includes("succeed") || value.includes("complete")) return "success";
  return "muted";
};

/** Returns the expected condition set for a hypothesis, derived from CONDITION_CODES. */
export const conditionCodesForHypothesis = (hypothesis: Hypothesis): ConditionCode[] =>
  CONDITION_CODES.filter((code) =>
    hypothesis === "H1" ? code.startsWith("C") : code.startsWith("P"),
  );

/** One pipeline step of an experiment, with its generation-log trace (if any). */
export type ExperimentStoryStage = {
  correlation_ids: string[];
  event_count: number;
  key: string;
  llm: boolean;
  note: null | string;
  title: string;
};

/** The scheme-of-work context a lesson sits in (the teacher's starting point). */
export type ExperimentStoryCurriculum = {
  grade?: null | string;
  subject?: null | string;
  subtopic?: null | string;
  term?: null | string;
  topic?: null | string;
  week?: null | number | string;
};

/** The teacher's authored lesson plan (subset rendered in the story opener). */
export type ExperimentStoryLessonPlan = {
  curriculum_objectives?: { objective_text?: string }[];
  entry_behaviour?: string[];
  instructional_materials?: string[];
  lesson_plan_objectives?: {
    kc_type?: null | string;
    lesson_objective_id?: string;
    objective_text?: string;
  }[];
  references?: string[];
  steps?: LessonStepStructured[];
  theme?: null | string;
};

/** An experiment's pipeline as an ordered, log-traceable story. */
export type ExperimentStory = {
  curriculum?: ExperimentStoryCurriculum | null;
  experiment_id: string;
  lesson_plan?: ExperimentStoryLessonPlan | null;
  lesson_title: null | string;
  plan_version_id: string;
  stages: ExperimentStoryStage[];
};

/** Summary stats for one condition group (n / mean / sample SD). */
export type GroupStat = { ci?: number; mean: null | number; n: number; std: null | number; };

/** A two-group contrast: mean difference + significance + effect sizes. */
export type StatContrast = {
  cliffs_delta: null | number;
  cohens_d: null | number;
  mann_whitney_p: null | number;
  mean_diff: number;
};

/** An adjacent-condition contrast (e.g. C2 vs C1) for the pairwise effect plot. */
export type ContrastRow = StatContrast & { from: string; to: string };

/** Pass/partial/fail counts per source-grounding criterion + mean composite. */
export type SourceAuditDescriptives = {
  criteria: Record<string, { fail: number; partial: number; pass: number }>;
  mean_score: null | number;
  n_items: number;
  n_ratings: number;
};

/** One lesson/focal-learner P0->P1 paired score for the H2 paired plot. */
export type H2Pair = { label: string; p0: null | number; p1: null | number };

/**
 * Within-rating paired P0 (base/class) vs P1 (candidate/personalised) comparison —
 * each rating scored both packs for the same focal learner, so the contrast is
 * paired (Wilcoxon signed-rank). `by_focal` holds per-focal-learner paired means.
 */
export type H2PairedComparison = {
  by_focal: H2Pair[];
  cliffs_delta: null | number;
  mean_diff: null | number;
  n_pairs: number;
  p0: GroupStat;
  p1: GroupStat;
  wilcoxon_p: null | number;
};

/** H1/H2 hypothesis tests + chart aggregations over an experiment's ratings. */
export type ExperimentStatistics = {
  experiment_id: string;
  h1: {
    c0_vs_strongest: null | StatContrast;
    conditions: Record<string, GroupStat>;
    contrasts: ContrastRow[];
    dimensions: Record<string, Record<string, null | number>>;
    kruskal_p: null | number;
    n_ratings: number;
  };
  h2: {
    conditions: Record<string, GroupStat>;
    n_ratings: number;
    p1_vs_p0: null | StatContrast;
    /** Within-rating paired base-vs-personalised contrast (the personalisation test). */
    paired_p0_p1: H2PairedComparison;
    pairs: H2Pair[];
  };
  inter_rater: { krippendorff_alpha: null | number; n_items: number; n_raters: number; };
  notes: string[];
  source_audit: SourceAuditDescriptives;
  /** True when the figures are computed from synthetic dry-run ratings (no expert data yet). */
  synthetic?: boolean;
};

/** How many filters narrow the list, beyond the search box and a hypothesis the lane locks. */
export const activeExperimentFilterCount = (filters: ExperimentFilters, lockedHypothesis?: Hypothesis) =>
  [
    filters.schoolId,
    filters.teacherWorkspaceId,
    filters.experimentCode,
    filters.status,
    lockedHypothesis ? "" : filters.hypothesis,
  ].filter(Boolean).length;
