import { ContentBlock } from "@calm/react";

import { apiFetch } from "@/shared/api/client";

/** One objective the lesson plan set for the lesson. */
export type ReviewLessonObjective = {
  lesson_objective_id?: null | string;
  objective_text?: null | string;
};

/** One authored teaching step (intro / core / evaluation) with its content blocks. */
export type ReviewLessonStep = {
  blocks: ContentBlock[];
  lesson_objective_id?: null | string;
  step_kind?: null | string;
  step_role?: null | string;
  title?: null | string;
};

/** The authored lesson plan, as needed to compare against the generated revision note. */
export type ReviewLessonPlan = {
  lesson_plan_objectives: ReviewLessonObjective[];
  steps: ReviewLessonStep[];
  subtopic?: null | string;
  topic?: null | string;
};

type LessonPlanResponse = { session_plan: ReviewLessonPlan };

/**
 * Fetch the authored lesson plan for a revision note's plan version, so the teacher
 * can compare the plan against the generated note. Accepts a plan id or version id.
 */
export const getReviewLessonPlan = async (
  planVersionId: string,
): Promise<ReviewLessonPlan> => {
  const data = await apiFetch<LessonPlanResponse>(
    `/artefacts/lesson-plans/${encodeURIComponent(planVersionId)}`,
  );
  return data.session_plan;
};
