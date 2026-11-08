import type { TermClassSubject } from "@/features/curriculum/hooks/useSchemeOfWork";
import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

export type WeekRow = {
  id: string;
  number: number;
  title: string;
  lessons: { id: string; title: string }[];
};

/** The class's weeks in order, each with its lessons. */
export function weekRows(scheme: TermClassSubject | undefined): WeekRow[] {
  return [...(scheme?.weeks ?? [])]
    .sort((a, b) => a.week_number - b.week_number)
    .map((week) => ({
      id: week.id,
      number: week.week_number,
      title: week.title,
      lessons: [...week.lesson_periods]
        .sort((a, b) => a.period_number - b.period_number)
        .map((period) => ({
          id: period.id,
          title: period.subtopic_title ?? period.title ?? `Lesson ${period.period_number}`,
        })),
    }));
}

export const lessonCountText = (count: number): string => `${count} ${count === 1 ? "lesson" : "lessons"}`;

/** The terms of the class and subject the teacher has open, the open one among them. */
export function termsOf(workspaces: TeachingWorkspace[], current: TeachingWorkspace | null): TeachingWorkspace[] {
  if (!current) return [];
  return workspaces.filter(
    (workspace) => workspace.class_id === current.class_id && workspace.subject_code === current.subject_code,
  );
}
