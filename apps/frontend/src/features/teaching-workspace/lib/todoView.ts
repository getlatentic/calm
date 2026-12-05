import { makePlanPath } from "@/features/lesson-plan/lib/planPaths";

type TodoWorkspace = { name: string; subject_name: string };

type TodoLesson = {
  lesson_period_id: string;
  lesson_title: string;
  period_number: number;
  under_research_study: boolean;
  week_number: number;
};

export type TodoInput = {
  isError: boolean;
  isLoading: boolean;
  lessonCount: number;
  todo: readonly TodoLesson[];
  workspace: null | TodoWorkspace;
  workspaceLoading: boolean;
};

export type TodoRow = { id: string; planPath: string; showBadge: boolean; title: string; when: string; };

export type TodoView = {
  allCaughtUp: boolean;
  hasRows: boolean;
  rows: TodoRow[];
  showError: boolean;
  showLessons: boolean;
  showLoading: boolean;
  showNoWorkspace: boolean;
  subtitle: string;
  summary: string;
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
