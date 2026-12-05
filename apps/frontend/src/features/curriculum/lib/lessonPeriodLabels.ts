import { nonEmpty } from "@/shared/lib/nonEmpty";

import type { LessonPeriod } from "../hooks/useSchemeOfWork";

type Labelled = Pick<LessonPeriod, "subtopic_id" | "subtopic_title" | "title">;

const sameText = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** A lesson period's name: its own title, else its curriculum subtopic's title, else the subtopic's id. */
export function lessonPeriodName(period: Labelled): null | string {
  if (period.title) {
    return period.title;
  }
  if (period.subtopic_title) {
    return period.subtopic_title;
  }
  return period.subtopic_id;
}

/**
 * The line under a lesson period's name: the curriculum subtopic it teaches, when that says
 * something the name does not. The scheme of work and the curriculum often spell one lesson
 * with different capitals, and that is the same lesson, not a second one.
 */
export function lessonPeriodSubtitle(period: Labelled): null | string {
  if (period.title && period.subtopic_title) {
    return sameText(period.title, period.subtopic_title) ? null : period.subtopic_title;
  }
  return nonEmpty(period.subtopic_id) ?? "No subtopic assigned";
}
