"use client";

import Link from "next/link";

import { SyllabusLesson } from "@/features/student/hooks/useStudentSyllabus";

type LessonSyllabusListProps = {
  lessons: SyllabusLesson[];
  loading?: boolean;
};

/**
 * The selected subject's lessons (syllabus map). Each lesson offers its exit assessment
 * and, once a pack has been generated for the student, a link to view that review pack —
 * the take-assessment → view-pack flow per lesson.
 */
export default function LessonSyllabusList({ lessons, loading = false }: LessonSyllabusListProps) {
  if (loading) {
    return <p className="text-sm text-(--muted)">Loading lessons…</p>;
  }
  if (lessons.length === 0) {
    return (
      <p className="border border-dashed border-(--line) bg-(--surface) px-5 py-8 text-center text-sm text-(--muted)">
        No lessons are ready in this subject yet. Check back soon.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-(--line) border border-(--line) bg-(--surface)">
      {lessons.map((lesson) => (
        <li key={lesson.versionId} className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-(--faint)">
              Week {lesson.week ?? "—"}
            </p>
            <p className="mt-1 font-semibold text-(--ink)">{lesson.title}</p>
            <p className="mt-1 text-xs text-(--muted)">
              {lesson.pack
                ? "Your review pack is ready."
                : "Take the exit assessment to unlock your personalized pack."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/student/exit-assessment?plan_version_id=${lesson.versionId}`}
              className="border border-(--line-2) px-3 py-1.5 text-sm text-(--ink) transition-colors hover:bg-(--sunken)"
            >
              Take assessment
            </Link>
            {lesson.pack ? (
              <Link
                href={`/student/pack-runner?artefact_id=${lesson.pack.artefact_id}`}
                className="bg-(--accent) px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-(--accent-bright)"
              >
                View review pack →
              </Link>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
