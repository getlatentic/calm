import type { SyllabusLesson } from "@/features/student/hooks/useStudentSyllabus";

export type SyllabusListView = { kind: "empty" } | { kind: "lessons"; lessons: SyllabusLesson[] } | { kind: "loading" };

/** What the syllabus list shows: the wait, the empty notice, or the lessons. */
export function resolveSyllabusList(lessons: SyllabusLesson[], loading: boolean): SyllabusListView {
  if (loading) {
    return { kind: "loading" };
  }
  if (lessons.length === 0) {
    return { kind: "empty" };
  }
  return { kind: "lessons", lessons };
}
