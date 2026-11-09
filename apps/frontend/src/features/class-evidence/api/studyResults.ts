import { apiFetch } from "@/shared/api/client";
import type { ClassBand } from "@/features/learners/types";

/** A lesson of the evaluation whose marked classwork can be brought onto another lesson. */
export type StudySource = {
  plan_version_id: string;
  lesson_title: string;
  learners: number;
};

export type StudyObjectiveResult = {
  lesson_objective_id: string;
  objective_text: string;
  band: ClassBand;
  correct: number;
  out_of: number;
  misconceptions: string[];
};

export type StudyLearnerResult = {
  student_id: string;
  full_name: string;
  /** The total the teacher wrote on the script, such as `1/4`. */
  teacher_total: string;
  band: ClassBand;
  correct: number;
  out_of: number;
  objectives: StudyObjectiveResult[];
};

/** The evaluation's class results on a lesson; empty until they are imported. */
export type StudyResults = {
  imported: boolean;
  learners: StudyLearnerResult[];
};

const lessonPath = (workspaceId: string, lessonPeriodId: string): string =>
  `/teaching/workspaces/${workspaceId}/lessons/${lessonPeriodId}/study-results`;

export const getStudySources = (): Promise<StudySource[]> =>
  apiFetch<StudySource[]>("/teaching/study-results/sources");

export const getStudyResults = (
  workspaceId: string,
  lessonPeriodId: string,
): Promise<StudyResults> =>
  apiFetch<StudyResults>(lessonPath(workspaceId, lessonPeriodId));

export const importStudyResults = (
  workspaceId: string,
  lessonPeriodId: string,
  fromPlanVersionId: string,
): Promise<StudyResults> =>
  apiFetch<StudyResults>(lessonPath(workspaceId, lessonPeriodId), {
    method: "POST",
    body: JSON.stringify({ from_plan_version_id: fromPlanVersionId }),
  });
