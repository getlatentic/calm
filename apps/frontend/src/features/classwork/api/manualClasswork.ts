import { apiFetch } from "@/shared/api/client";

export type ManualClassworkObjective = {
  curriculum_objective_id?: null | string;
  lesson_objective_id: string;
  objective_text?: null | string;
};

export type KnowledgeComponentOption = {
  description: string;
  id: string;
  kc_code: string;
};

export type ExistingClassworkItem = {
  correct_option: string;
  difficulty?: null | string;
  item_id: string;
  knowledge_component_id?: null | string;
  lesson_objective_id?: null | string;
  option_misconceptions?: null | Record<string, string>;
  options: Record<string, string>;
  stem: string;
};

/**
 * Form prerequisites for entering classwork: the frozen plan's objectives, the
 *  subtopic's knowledge components, any items already entered, and the frozen flag.
 */
export type ManualClassworkContext = {
  items: ExistingClassworkItem[];
  knowledge_components: KnowledgeComponentOption[];
  objectives: ManualClassworkObjective[];
  plan_version_id: string;
  released: boolean;
  subject?: null | string;
  subtopic?: null | string;
  topic?: null | string;
};

export type ClassworkObjectiveCoverage = {
  has_items: boolean;
  item_count: number;
  lesson_objective_id: string;
  objective_text?: null | string;
};

export type ClassworkCoverage = {
  objectives: ClassworkObjectiveCoverage[];
  objectives_without_items: string[];
  plan_version_id: string;
  total_items: number;
};

export type ClassworkItemPayload = {
  correct_option: string;
  difficulty: null | string;
  knowledge_component_id: null | string;
  lesson_objective_id: string;
  option_misconceptions: Record<string, string>;
  options: Record<string, string>;
  stem: string;
};

/** One item to derive distractor misconceptions for (FD-03). */
export type DeriveMisconceptionsItem = {
  correct_option: string;
  lesson_objective_id: null | string;
  options: Record<string, string>;
  stem: string;
};

export type DeriveMisconceptionsResponse = {
  items: { option_misconceptions: Record<string, string> }[];
};

export const fetchClassworkContext = (planVersionId: string): Promise<ManualClassworkContext> =>
  apiFetch<ManualClassworkContext>(
    `/assessments/exit-assessment/${encodeURIComponent(planVersionId)}/classwork/context`
  );

export const fetchClassworkCoverage = (planVersionId: string): Promise<ClassworkCoverage> =>
  apiFetch<ClassworkCoverage>(
    `/assessments/exit-assessment/${encodeURIComponent(planVersionId)}/classwork/coverage`
  );

/**
 * Persist the experiment lesson's hand-entered classwork (replaces the set).
 *  Returns the items-per-objective coverage report.
 */
export const createExperimentManualClasswork = (
  experimentId: string,
  items: ClassworkItemPayload[]
): Promise<ClassworkCoverage> =>
  apiFetch<ClassworkCoverage>(
    `/experiments/${encodeURIComponent(experimentId)}/classwork/manual`,
    { method: "POST", body: JSON.stringify({ items }) }
  );

/** Suggest a misconception code per wrong option for the entered items (FD-03). */
export const deriveMisconceptions = (
  planVersionId: string,
  items: DeriveMisconceptionsItem[]
): Promise<DeriveMisconceptionsResponse> =>
  apiFetch<DeriveMisconceptionsResponse>(
    `/assessments/exit-assessment/${encodeURIComponent(planVersionId)}/classwork/derive-misconceptions`,
    { method: "POST", body: JSON.stringify({ items }) }
  );
