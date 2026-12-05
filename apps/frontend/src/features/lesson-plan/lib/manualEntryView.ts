import type { ManualPlanContext } from "../api/manualCreate";

export type ManualEntryLoad =
  | { kind: "failed" }
  | { kind: "loading" }
  | { kind: "ready"; lesson: ManualPlanContext };

export function manualEntryLoadOf(context: {
  data: ManualPlanContext | undefined;
  isError: boolean;
  isLoading: boolean;
}): ManualEntryLoad {
  if (context.isLoading) return { kind: "loading" };
  if (context.isError || !context.data) return { kind: "failed" };
  return { kind: "ready", lesson: context.data };
}

export function lessonFacts(lesson: ManualPlanContext): string {
  return [lesson.subject, lesson.grade, lesson.term, `Week ${lesson.week}`]
    .filter(Boolean)
    .join(" · ");
}

export function objectivesToMapNote(count: number): string {
  return `${count} curriculum objective${count === 1 ? "" : "s"} to map your objectives to.`;
}

/** What the bar under the form says: how much is left, or that the plan can be made. */
export function readiness(
  issues: string[],
): { detail: string; left: number; ready: false; } | { ready: true } {
  return issues.length === 0
    ? { ready: true }
    : { ready: false, left: issues.length, detail: issues.join(". ") };
}
