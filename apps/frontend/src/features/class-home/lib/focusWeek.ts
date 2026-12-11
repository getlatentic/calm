import type { WeekRow } from "@/features/class-landing/lib/weeks";

/** The query parameter that holds the week Home is about. */
export const WEEK_PARAM = "week";

/** The query parameter that holds the lesson the ask box is about, within that week. */
export const LESSON_PARAM = "lesson";

/** What the ask box is about: the term's weeks, the one shown and taught, and the lesson it names. */
export type AskFocus = {
  /** The lesson an ask that names no week or topic is about. */
  shownLesson: null | ShownLesson;
  /** The week "this week", or an ask naming no week, is about. */
  shownWeek: null | WeekRow;
  teachingWeek: null | WeekRow;
  weeks: WeekRow[];
};

/** A lesson the ask box can be about. */
export type ShownLesson = { id: string; title: string; weekNumber: number };

/** The lesson the ask box is about: the one chosen in the week shown, else that week's first. */
export function focusLesson(week: null | WeekRow, chosen: null | string): null | ShownLesson {
  const lesson = week?.lessons.find((item) => item.id === chosen) ?? week?.lessons[0];
  return week && lesson ? { id: lesson.id, title: lesson.title, weekNumber: week.number } : null;
}

/** The week Home is about: the one the teacher chose, else the one they are teaching. */
export function focusWeek(weeks: WeekRow[], chosen: null | string, teachingWeek: null | WeekRow): null | WeekRow {
  return weeks.find((week) => String(week.number) === chosen) ?? teachingWeek;
}

/** Home's address with ``week`` chosen; the teaching week needs no parameter. */
export function weekHref(
  pathname: string,
  params: URLSearchParams,
  week: WeekRow,
  teachingWeek: null | WeekRow,
): string {
  const next = new URLSearchParams(params);
  next.delete(LESSON_PARAM);
  if (week.number === teachingWeek?.number) {
    next.delete(WEEK_PARAM);
  } else {
    next.set(WEEK_PARAM, String(week.number));
  }
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Home's address with ``lessonId`` chosen in ``week``; a week's first lesson needs no parameter. */
export function lessonHref(
  pathname: string,
  params: URLSearchParams,
  chosen: { lessonId: string; week: WeekRow },
  teachingWeek: null | WeekRow,
): string {
  const next = new URLSearchParams(weekHref(pathname, params, chosen.week, teachingWeek).split("?")[1] ?? "");
  if (chosen.week.lessons[0]?.id !== chosen.lessonId) {
    next.set(LESSON_PARAM, chosen.lessonId);
  }
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** How a week is named in the picker: its number, topic and, when the term has dates, its start. */
export function weekLabel(week: WeekRow): string {
  const starts = week.startsOn ? ` · ${week.startsOn}` : "";
  return `Week ${week.number} · ${week.title}${starts}`;
}

/** Whether ``week`` is the one the teacher is teaching. */
export const isTeachingWeek = (week: WeekRow, teachingWeek: null | WeekRow): boolean =>
  week.number === teachingWeek?.number;

/** The weeks the lesson picker lists: those with lessons to choose. */
export const weeksWithLessons = (weeks: WeekRow[]): WeekRow[] => weeks.filter((week) => week.lessons.length > 0);
