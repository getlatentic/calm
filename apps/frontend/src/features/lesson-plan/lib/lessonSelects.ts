/** Stands for "nothing chosen" in a select, whose values cannot be empty. */
export const NONE = "none";

type Workspace = {
  teacher_workspace_id: string;
  class_name: string;
  subject_name: string;
  term: string;
  academic_year: string;
};

type Lesson = {
  lesson_period_id: string;
  week_number: number;
  period_number: number;
  lesson_title: string;
};

type Option = { value: string; label: string };

export type LessonSelectsInput = {
  workspaces: readonly Workspace[] | undefined;
  workspaceId: string | null;
  lessons: { isLoading: boolean; withPlans: readonly Lesson[] };
  lessonId: string;
};

export type LessonSelects = {
  workspaceValue: string;
  workspaceOptions: Option[];
  lessonValue: string;
  lessonOptions: Option[];
  lessonsDisabled: boolean;
};

/** The class and lesson selects: what each holds, what it offers, and whether the lesson one waits. */
export function lessonSelectsOf(input: LessonSelectsInput): LessonSelects {
  const { workspaces, workspaceId, lessons, lessonId } = input;
  const noPlans = Boolean(workspaceId) && !lessons.isLoading && lessons.withPlans.length === 0;
  const noLessonLabel = noPlans ? "No lesson here has an approved plan" : "Choose a lesson";
  return {
    workspaceValue: workspaceId ?? NONE,
    workspaceOptions: [
      { value: NONE, label: "Choose a class" },
      ...(workspaces ?? []).map((workspace) => ({
        value: workspace.teacher_workspace_id,
        label: `${workspace.class_name} · ${workspace.subject_name} · ${workspace.term} ${workspace.academic_year}`,
      })),
    ],
    lessonValue: lessonId || NONE,
    lessonOptions: [
      { value: NONE, label: noLessonLabel },
      ...lessons.withPlans.map((lesson) => ({
        value: lesson.lesson_period_id,
        label: `Week ${lesson.week_number}, period ${lesson.period_number}: ${lesson.lesson_title}`,
      })),
    ],
    lessonsDisabled: workspaceId === null,
  };
}

/** The class a select value stands for; none when nothing is chosen. */
export const workspaceIdOfSelect = (value: string): string | null => (value === NONE ? null : value);

/** The lesson a select value stands for; the empty string when nothing is chosen. */
export const lessonIdOfSelect = (value: string): string => (value === NONE ? "" : value);
