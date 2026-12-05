import type { ContentSummary } from "@/features/content/types";

const isLearnerRevisionNote = (note: ContentSummary): boolean =>
  note.type === "revision-note" && note.level === "learner" && Boolean(note.student_id);

/** How many students have a revision note of their own, per plan version. */
export function studentsWithNotes(notes: ContentSummary[]): Map<string, number> {
  const students = new Map<string, Set<string>>();
  notes.filter(isLearnerRevisionNote).forEach((note) => {
    const lesson = students.get(note.plan_version_id) ?? new Set<string>();
    if (note.student_id) {
      lesson.add(note.student_id);
    }
    students.set(note.plan_version_id, lesson);
  });
  return new Map([...students].map(([planVersionId, ids]) => [planVersionId, ids.size]));
}
