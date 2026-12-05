import { apiFetch } from "@/shared/api/client";

export type OnBehalfObjective = {
  lesson_objective_id: string;
  objective_text?: null | string;
};

export type OnBehalfItem = {
  item_id: string;
  lesson_objective_id?: null | string;
  options: Record<string, string>;
  stem: string;
};

export type OnBehalfContext = {
  items: OnBehalfItem[];
  objectives: OnBehalfObjective[];
  plan_version_id: string;
  subject?: null | string;
  submitted_student_ids: string[];
  subtopic?: null | string;
  topic?: null | string;
};

export type ManualObjectiveScore = {
  lesson_objective_id: string;
  max_score: number;
  score: number;
};

export type OnBehalfAnswer = { item_id: string; selected_option: string };

export type Mark = "correct" | "incorrect" | "unmarked";

/** One question of classwork that is not multiple choice, and how a student's work was marked. */
export type MarkedWork = {
  lesson_objective_id: string;
  mark: Mark;
  misconception_code: null | string;
  misconception_why: null | string;
  model_answer: string;
  question: string;
  working: string;
};

export type OnBehalfRequest = {
  answers?: OnBehalfAnswer[];
  marked_work?: MarkedWork[];
  objective_scores?: ManualObjectiveScore[];
  provenance_attachment_id?: null | string;
  student_id: string;
};

export type OnBehalfResult = {
  diagnostic_id: string;
  objectives_scored: number;
  plan_version_id: string;
  student_id: string;
};

export const fetchOnBehalfContext = (planVersionId: string): Promise<OnBehalfContext> =>
  apiFetch<OnBehalfContext>(
    `/assessments/exit-assessment/${encodeURIComponent(planVersionId)}/responses/manual/context`
  );

export const enterOnBehalfResponses = (
  planVersionId: string,
  request: OnBehalfRequest
): Promise<OnBehalfResult> =>
  apiFetch<OnBehalfResult>(
    `/assessments/exit-assessment/${encodeURIComponent(planVersionId)}/responses/manual`,
    { method: "POST", body: JSON.stringify(request) }
  );
