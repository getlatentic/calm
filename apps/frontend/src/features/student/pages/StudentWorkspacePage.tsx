"use client";

import { useState } from "react";

import StudentContextSummary from "@/features/student/components/StudentContextSummary";
import SubjectFilterPills from "@/features/student/components/SubjectFilterPills";
import LessonSyllabusList from "@/features/student/components/LessonSyllabusList";
import { useStudentWorkspace } from "@/features/student/hooks/useStudentWorkspace";
import { useStudentSyllabus } from "@/features/student/hooks/useStudentSyllabus";
import { useStudentAuth } from "@/features/student/context/StudentContext";

export default function StudentWorkspacePage() {
  const { student, studentId, logout } = useStudentAuth();
  const { packs } = useStudentWorkspace(studentId);
  const { subjects, lessonsQuery } = useStudentSyllabus(student?.grade, studentId, packs);

  const [activeSubject, setActiveSubject] = useState<string | null>(null);
  const currentSubject = activeSubject ?? subjects[0]?.subject ?? null;
  const lessons = subjects.find((s) => s.subject === currentSubject)?.lessons ?? [];
  const subjectOptions = subjects.map((s) => ({
    value: s.subject,
    label: s.subject,
    count: s.lessons.length,
  }));

  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 pb-16 pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
            Student workspace
          </p>
          <h1 className="mt-1 text-3xl font-semibold text-(--ink)">
            Welcome back, {student?.full_name?.split(" ")[0]}
          </h1>
          <p className="mt-2 text-sm text-(--muted)">
            Pick a subject and open a lesson to take its assessment and read your review note.
          </p>
        </div>
        <button
          onClick={logout}
          className="border border-(--line-2) px-3 py-1.5 text-sm text-(--ink-2) transition-colors hover:bg-(--sunken)"
        >
          Log out
        </button>
      </div>

      <div className="mt-8">
        <StudentContextSummary student={student} loading={false} />
      </div>

      {/* Subjects → the selected subject's lessons (syllabus map). */}
      {subjectOptions.length > 0 ? (
        <nav className="mt-10">
          <SubjectFilterPills
            options={subjectOptions}
            active={currentSubject ?? ""}
            onSelect={setActiveSubject}
          />
        </nav>
      ) : null}

      <div className="mt-6">
        {lessonsQuery.isError && (
          <div className="mb-4 border border-(--danger-tint) bg-(--danger-tint) px-5 py-4 text-sm text-(--danger-ink)">
            We couldn&rsquo;t load your lessons right now. Please refresh in a moment.
          </div>
        )}
        <LessonSyllabusList lessons={lessons} loading={lessonsQuery.isLoading} />
      </div>
    </main>
  );
}
