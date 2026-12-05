import type { SyllabusLesson } from "../hooks/useStudentSyllabus";
import type { LearnerToday } from "./studentLessons";

/** What the to-do tab draws: an empty note, or the lesson to act on with its notes and earlier tests. */
export type ToDoView =
  | { kind: "nothing" }
  | {
      kind: "now";
      now: SyllabusLesson;
      notes: SyllabusLesson[];
      showNotes: boolean;
      earlier: SyllabusLesson[];
      showEarlier: boolean;
      earlierCount: number;
    };

export function resolveToDoView(today: LearnerToday): ToDoView {
  if (!today.now) return { kind: "nothing" };
  return {
    kind: "now",
    now: today.now,
    notes: today.notes,
    showNotes: today.notes.length > 0,
    earlier: today.earlier,
    showEarlier: today.earlier.length > 0,
    earlierCount: today.earlier.length,
  };
}
