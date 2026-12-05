import type { LessonPeriod, SchemeOfWork } from "../hooks/useSchemeOfWork";

/** What the teacher picks when they open a lesson of the syllabus. */
export type SessionPick = {
  existingPlanId?: string;
  /** The lesson period's id. */
  session_id: string;
  subtopic_title: string;
  term: string;
  topic: string;
  week: number;
};

type PlanOfSession = { plan_id: string; session_id: string };

/** The plan of each lesson that has one: the first listed for the lesson. */
export function planBySession(plans: readonly PlanOfSession[] | undefined): Map<string, string> {
  const withLesson = (plans ?? []).filter((plan) => plan.session_id);
  const byLesson = Map.groupBy(withLesson, (plan) => plan.session_id);
  return new Map(Array.from(byLesson, ([lesson, listed]) => [lesson, listed[0].plan_id]));
}

/** The week a person last opened or closed, for the lesson that was selected then. */
export type WeekChoice = { session: null | string | undefined; week: null | number };

export function weekOfSession(
  weeks: readonly SchemeOfWork[],
  sessionId: null | string | undefined,
): number | undefined {
  return weeks.find((week) => week.lesson_periods.some((day) => day.id === sessionId))?.week_number;
}

/** The open week: the person's choice for this lesson, else the lesson's week, else week 1. */
export function openWeek(
  weeks: readonly SchemeOfWork[],
  selectedSessionId: string | undefined,
  choice: null | WeekChoice,
): null | number {
  if (choice && choice.session === selectedSessionId) {
    return choice.week;
  }
  return weekOfSession(weeks, selectedSessionId) ?? 1;
}

export function sessionPick(
  term: string,
  week: SchemeOfWork,
  day: LessonPeriod,
  existingPlanId: string | undefined,
): SessionPick {
  const pick: SessionPick = {
    term,
    week: week.week_number,
    session_id: day.id,
    topic: week.title || "",
    subtopic_title: day.subtopic_title ?? "",
  };
  return existingPlanId ? { ...pick, existingPlanId } : pick;
}

/** How a lesson's row looks. Rows that are being edited show neither. */
export type RowState = { open: boolean; planned: boolean };

export function rowState(input: { hasPlan: boolean; isEditable: boolean; isSelected: boolean }): RowState {
  return {
    open: input.isSelected && !input.isEditable,
    planned: input.hasPlan && !input.isEditable,
  };
}
