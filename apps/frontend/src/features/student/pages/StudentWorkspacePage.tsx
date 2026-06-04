"use client";

import Link from "next/link";

import StudentContextSummary from "@/features/student/components/StudentContextSummary";
import SubjectFilterPills from "@/features/student/components/SubjectFilterPills";
import LessonList from "@/features/student/components/LessonList";
import { useStudentWorkspace } from "@/features/student/hooks/useStudentWorkspace";
import { useStudentAuth } from "@/features/student/context/StudentContext";
import { Button } from "@/shared/components/ui/Button";

export default function StudentWorkspacePage() {
  const { student, studentId, logout } = useStudentAuth();

  const { packsQuery, packs, subjectOptions, subjectFilter, setSubjectFilter } =
    useStudentWorkspace(studentId);

  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 pb-16 pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-(--accent)">
            Student workspace
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-(--ink)">
            Welcome back, {student?.full_name?.split(" ")[0]}
          </h1>
          <p className="mt-2 text-sm text-(--muted)">Your personalized learning plan.</p>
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

      {/* Exit assessment — the diagnostic that personalizes your packs. */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-(--line) bg-(--surface) p-5">
        <div>
          <p className="font-semibold text-(--ink)">Exit assessment</p>
          <p className="mt-1 text-sm text-(--muted)">
            Take the short diagnostic so your review packs can be personalized to you.
          </p>
        </div>
        <Link href="/student/exit-assessment">
          <Button>Take exit assessment →</Button>
        </Link>
      </div>

      {/* Subjects as the primary organizer; lessons for the selected subject below. */}
      {subjectOptions.length > 0 ? (
        <nav className="mt-10">
          <SubjectFilterPills
            options={subjectOptions}
            active={subjectFilter}
            onSelect={setSubjectFilter}
          />
        </nav>
      ) : null}

      <div className="mt-6">
        {packsQuery.isError && (
          <div className="mb-4 border border-(--danger-tint) bg-(--danger-tint) px-5 py-4 text-sm text-(--danger-ink)">
            We couldn&rsquo;t load lessons right now. Please refresh in a moment.
          </div>
        )}
        <LessonList artefacts={packs} loading={packsQuery.isLoading} />
      </div>
    </main>
  );
}
