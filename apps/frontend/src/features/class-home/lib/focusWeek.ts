import type { WeekRow } from "@/features/class-landing/lib/weeks";

/** The query parameter that holds the week Home is about. */
export const WEEK_PARAM = "week";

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
  if (week.number === teachingWeek?.number) {
    next.delete(WEEK_PARAM);
  } else {
    next.set(WEEK_PARAM, String(week.number));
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
