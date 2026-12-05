import type { AddLessonPeriodPayload, UpdateLessonPeriodPayload } from "../hooks/useSyllabusMutations";

/** A lesson of the syllabus as the edit dialog receives it. */
export type EditableDay = { id: string; subtopic_title: string | null; period_number: number };

/** What the day dialog is for: adding to a week, or editing one lesson. */
export type DayForm = { mode: "ADD" | "EDIT"; weekId?: string; day?: EditableDay };

export type DayFields = { subtopicId: string; dayNumber: number };

export type DaySubmission =
  | { kind: "add"; weekId: string; payload: AddLessonPeriodPayload }
  | { kind: "update"; dayId: string; payload: UpdateLessonPeriodPayload };

const UNORDERED_DAY_NUMBER = 99;

/** The fields the dialog opens with: the lesson's own when editing, blank when adding. */
export function initialDayFields(form: DayForm): DayFields {
  if (form.mode === "EDIT" && form.day) {
    return { subtopicId: form.day.subtopic_title || "", dayNumber: form.day.period_number };
  }
  return { subtopicId: "", dayNumber: 1 };
}

export function parseDayNumber(text: string): number {
  return Number.parseInt(text, 10) || 0;
}

/** The request the dialog sends, or null when it lacks the week or lesson it needs. */
export function daySubmission(form: DayForm, fields: DayFields): DaySubmission | null {
  if (form.mode === "ADD") {
    if (!form.weekId) return null;
    const payload = { period_number: fields.dayNumber || UNORDERED_DAY_NUMBER, subtopic_id: fields.subtopicId };
    return { kind: "add", weekId: form.weekId, payload };
  }
  if (!form.day) return null;
  const payload = { subtopic_id: fields.subtopicId, period_number: fields.dayNumber };
  return { kind: "update", dayId: form.day.id, payload };
}
