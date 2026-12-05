import type { SubjectSyllabus, SyllabusLesson } from "@/features/student/hooks/useStudentSyllabus";

import { lessonStages, type Stage } from "@/features/student/lib/lessonStages";

export type LessonPageView =
  | { eyebrow: string; kind: "lesson"; stages: Stage[]; title: string; }
  | { kind: "loading" }
  | { kind: "missing" };

export function findLesson(subjects: readonly SubjectSyllabus[], planVersionId: string): SyllabusLesson | undefined {
  return subjects.flatMap((subject) => subject.lessons).find((lesson) => lesson.versionId === planVersionId);
}

/** What a student's lesson page shows: a skeleton while the syllabus loads, a note when the lesson is not in it, else the lesson. */
export function resolveLessonPage(lesson: SyllabusLesson | undefined, isLoading: boolean): LessonPageView {
  if (!lesson) {
    return isLoading ? { kind: "loading" } : { kind: "missing" };
  }
  return {
    kind: "lesson",
    eyebrow: `${lesson.subject} · Week ${lesson.week ?? "—"}`,
    title: lesson.title,
    stages: lessonStages(lesson),
  };
}
