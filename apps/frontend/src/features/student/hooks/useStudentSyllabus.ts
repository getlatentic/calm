import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { listLessons } from "@/features/student/api/exitAssessment";
import { ArtefactSummary } from "@/features/student/lib/studentLessons";

/** One lesson in the student's syllabus map, with its review pack if one is ready. */
export type SyllabusLesson = {
  versionId: string;
  subject: string;
  week: number | null;
  title: string;
  pack: ArtefactSummary | null;
};

/** A subject and its ordered lessons. */
export type SubjectSyllabus = {
  subject: string;
  lessons: SyllabusLesson[];
};

/**
 * The student's syllabus, grouped by subject. Lessons come from the approved lesson
 * plans for their grade (deduped per week+title); each lesson is joined to the student's
 * review pack (by plan version) when one is ready. Drives the subject → lesson → take
 * assessment → view pack flow.
 */
export const useStudentSyllabus = (grade: string | undefined, packs: ArtefactSummary[]) => {
  const lessonsQuery = useQuery({
    queryKey: ["studentSyllabus", grade],
    queryFn: () => listLessons(grade),
    enabled: Boolean(grade),
  });

  const packByVersion = useMemo(() => {
    const map = new Map<string, ArtefactSummary>();
    for (const pack of packs) {
      if (pack.plan_version_id) map.set(pack.plan_version_id, pack);
    }
    return map;
  }, [packs]);

  const subjects = useMemo<SubjectSyllabus[]>(() => {
    const approved = (lessonsQuery.data ?? []).filter(
      (lesson) => (lesson.status ?? "").toLowerCase() === "approved"
    );
    const bySubject = new Map<string, Map<string, SyllabusLesson>>();
    for (const lesson of approved) {
      const subject = lesson.subject || "Other";
      const title = lesson.subtopic || lesson.topic || `Week ${lesson.week ?? "?"}`;
      const dedupeKey = `${lesson.week ?? "?"}::${title}`;
      const lessons = bySubject.get(subject) ?? new Map<string, SyllabusLesson>();
      // First approved version per (week, title) wins.
      if (!lessons.has(dedupeKey)) {
        lessons.set(dedupeKey, {
          versionId: lesson.version_id,
          subject,
          week: lesson.week ?? null,
          title,
          pack: packByVersion.get(lesson.version_id) ?? null,
        });
      }
      bySubject.set(subject, lessons);
    }
    return [...bySubject.entries()]
      .map(([subject, lessons]) => ({
        subject,
        lessons: [...lessons.values()].sort((a, b) => (a.week ?? 0) - (b.week ?? 0)),
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [lessonsQuery.data, packByVersion]);

  return { lessonsQuery, subjects };
};
