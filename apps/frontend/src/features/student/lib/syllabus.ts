import type { LessonVersionSummary } from "@/features/student/api/exitAssessment";

import { firstText } from "@/shared/lib/firstText";

import type { ArtefactSummary } from "./studentLessons";

/** Where a lesson sits in the student's flow. */
export type LessonStatus = "awaiting_review" | "generating" | "not_released" | "open" | "ready";

/** One lesson in the student's syllabus map, with its assessment + pack state. */
export type SyllabusLesson = {
  pack: ArtefactSummary | null;
  status: LessonStatus;
  subject: string;
  title: string;
  versionId: string;
  week: null | number;
};

/** A subject and its ordered lessons. */
export type SubjectSyllabus = {
  lessons: SyllabusLesson[];
  subject: string;
};

/** What is known about the student's progress, by lesson version. */
export type SyllabusFacts = {
  packByVersion: ReadonlyMap<string, ArtefactSummary>;
  packStatusByVersion: ReadonlyMap<string, string>;
  releasedVersions: ReadonlySet<string>;
  submittedVersions: ReadonlySet<string>;
};

/**
 * A lesson's status from its progress:
 *   not_released    -> the teacher hasn't released the assessment yet
 *   open            -> assessment released, not yet taken
 *   generating      -> assessment submitted, pack not created yet
 *   awaiting_review -> pack created but pending teacher approval
 *   ready           -> approved review pack available
 */
export function lessonStatus(versionId: string, pack: ArtefactSummary | null, facts: SyllabusFacts): LessonStatus {
  const packStatus = facts.packStatusByVersion.get(versionId);
  if (pack || packStatus === "approved") {
    return "ready";
  }
  if (packStatus) {
    return "awaiting_review";
  }
  if (facts.submittedVersions.has(versionId)) {
    return "generating";
  }
  return facts.releasedVersions.has(versionId) ? "open" : "not_released";
}

function syllabusLesson(lesson: LessonVersionSummary, facts: SyllabusFacts): SyllabusLesson {
  const pack = facts.packByVersion.get(lesson.version_id) ?? null;
  return {
    versionId: lesson.version_id,
    subject: lesson.subject || "Other",
    week: lesson.week ?? null,
    title: firstText(lesson.subtopic, lesson.topic) ?? `Week ${lesson.week ?? "?"}`,
    status: lessonStatus(lesson.version_id, pack, facts),
    pack,
  };
}

/**
 * The approved lessons of the student's class, grouped by subject and ordered by week. A lesson
 * repeated for the same week and title appears once.
 */
export function buildSubjects(lessons: readonly LessonVersionSummary[], facts: SyllabusFacts): SubjectSyllabus[] {
  const bySubject = lessons
    .filter((lesson) => (lesson.status ?? "").toLowerCase() === "approved")
    .map((lesson) => syllabusLesson(lesson, facts))
    .reduce((subjects, lesson) => {
      const found = subjects.get(lesson.subject) ?? new Map<string, SyllabusLesson>();
      const key = `${lesson.week ?? "?"}::${lesson.title}`;
      if (!found.has(key)) {
        found.set(key, lesson);
      }
      return subjects.set(lesson.subject, found);
    }, new Map<string, Map<string, SyllabusLesson>>());
  return [...bySubject.entries()]
    .map(([subject, found]) => ({
      subject,
      lessons: [...found.values()].sort((a, b) => (a.week ?? 0) - (b.week ?? 0)),
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
}
