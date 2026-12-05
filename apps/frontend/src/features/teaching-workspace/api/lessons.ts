import { apiFetch } from "@/shared/api/client";

/** One lesson in the teacher's workspace + whether it needs a plan / is under study. */
export type WorkspaceLesson = {
  approved_version_count: number;
  latest_approved_version_id?: null | string;
  lesson_period_id: string;
  lesson_subtitle?: null | string;
  lesson_title: string;
  period_number: number;
  under_research_study: boolean;
  week_number: number;
};

/** Lists the lessons (subtopics) for a workspace, with plan + research-study state. */
export const listWorkspaceLessons = (
  workspaceId: string,
): Promise<WorkspaceLesson[]> =>
  apiFetch<WorkspaceLesson[]>(`/experiments/workspaces/${workspaceId}/lessons`);
