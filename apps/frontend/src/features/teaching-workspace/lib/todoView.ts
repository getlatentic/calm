import { makePlanPath } from "@/features/lesson-plan/lib/planPaths";

type TodoWorkspace = { name: string; subject_name: string };

type TodoLesson = {
  lesson_period_id: string;
  lesson_title: string;
  under_research_study: boolean;
  week_number: number;
  period_number: number;
};

export type TodoInput = {
  workspace: TodoWorkspace | null;
  workspaceLoading: boolean;
  isLoading: boolean;
  isError: boolean;
  todo: readonly TodoLesson[];
  lessonCount: number;
};

export type TodoRow = { id: string; title: string; showBadge: boolean; when: string; planPath: string };

export type TodoView = {
  subtitle: string;
  showNoWorkspace: boolean;
  showError: boolean;
  showLoading: boolean;
  showLessons: boolean;
  summary: string;
  allCaughtUp: boolean;
  hasRows: boolean;
  rows: TodoRow[];
};

const DEFAULT_SUBTITLE = "Subtopics that still need a lesson plan.";

/** What the lessons-to-create page shows, from the workspace and the lessons still without a plan. */
export function resolveTodoView(input: TodoInput): TodoView {
  const { workspace, todo } = input;
  return {
    subtitle: workspace ? `${workspace.name} · ${workspace.subject_name}` : DEFAULT_SUBTITLE,
    showNoWorkspace: !input.workspaceLoading && !workspace,
    showError: input.isError,
    showLoading: input.isLoading,
    showLessons: !input.isLoading && workspace !== null,
    summary: `${todo.length} of ${input.lessonCount} lessons still need a plan.`,
    allCaughtUp: todo.length === 0,
    hasRows: todo.length > 0,
    rows: todo.map((lesson) => ({
      id: lesson.lesson_period_id,
      title: lesson.lesson_title,
      showBadge: lesson.under_research_study,
      when: `Week ${lesson.week_number} · Period ${lesson.period_number}`,
      planPath: makePlanPath(lesson.lesson_period_id),
    })),
  };
}
