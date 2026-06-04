"use client";

import Link from "next/link";

import StudentContextSummary from "@/features/student/components/StudentContextSummary";
import SubjectFilterPills from "@/features/student/components/SubjectFilterPills";
import LessonList from "@/features/student/components/LessonList";
import { useStudentWorkspace } from "@/features/student/hooks/useStudentWorkspace";
import { useStudentAuth } from "@/features/student/context/StudentContext";

export default function StudentWorkspacePage() {
  const { student, studentId, logout } = useStudentAuth();

  const { packsQuery, packs, subjectOptions, subjectFilter, setSubjectFilter } =
    useStudentWorkspace(studentId);

  return (
    <main className="min-h-[70vh] w-full">
      <section className="mx-auto w-full max-w-[92%] pb-16 pt-10">
        <div className="flex justify-between items-start mb-8">
          <div className="max-w-[75%]">
            <div className="inline-flex rounded-none bg-accent-soft px-4 py-2 text-xs font-semibold uppercase tracking-wider text-accent-deep">
              Student workspace
            </div>
            <h1 className="mt-4 text-3xl font-semibold text-ink">
              Welcome back, {student?.full_name?.split(" ")[0]}
            </h1>
            <p className="mt-3 text-sm text-muted">
              Your personalized learning plan is ready.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/student/exit-assessment" className="btn btn--sm btn--primary">
              Take exit assessment
            </Link>
            <button
              onClick={logout}
              className="btn btn--sm btn--ghost text-muted hover:text-(--danger)"
            >
              Log out
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[100%]">
          {/* We simplify layout since we don't need selector anymore */}
          <StudentContextSummary
            student={student} // Adapt profile type to summary type if needed
            loading={false}
          />
        </div>

        <div className="mt-8 rounded-3xl border border-line bg-(--surface) p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Subjects
          </p>
          <p className="mt-2 text-sm text-muted">
            Filter the lessons by subject to stay focused.
          </p>
          <div className="mt-4">
            <SubjectFilterPills
              options={subjectOptions}
              active={subjectFilter}
              onSelect={setSubjectFilter}
            />
          </div>
        </div>

        <div className="mt-6">
          {packsQuery.isError && (
            <div className="mb-4 rounded-3xl border border-(--danger-tint) bg-(--danger-tint) px-5 py-4 text-sm text-(--danger-ink)">
              We couldn’t load lessons right now. Please refresh in a moment.
            </div>
          )}
          <LessonList artefacts={packs} loading={packsQuery.isLoading} />
        </div>
      </section>
    </main>
  );
}
