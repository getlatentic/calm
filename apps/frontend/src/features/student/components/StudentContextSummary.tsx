"use client";

import { summarizeStudentContext, StudentSummary } from "@/features/student/lib/studentLessons";

type StudentContextSummaryProps = {
  student: StudentSummary | null;
  loading?: boolean;
};

export default function StudentContextSummary({
  student,
  loading = false,
}: StudentContextSummaryProps) {
  const items = student ? summarizeStudentContext(student) : [];
  return (
    <div className="rounded-[1.5rem] border border-[color:var(--line)] bg-(--surface) p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--muted)]">
        Learning context
      </p>
      {loading && <p className="mt-3 text-sm text-[color:var(--muted)]">Loading context…</p>}
      {!loading && items.length === 0 && (
        <p className="mt-3 text-sm text-[color:var(--muted)]">
          Select a student to see the lesson context.
        </p>
      )}
      {!loading && items.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.label}
              className="rounded-[1rem] border border-[color:var(--line)] bg-(--surface) px-4 py-3"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                {item.label}
              </p>
              <p className="mt-1 text-sm font-semibold text-[color:var(--ink)]">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
