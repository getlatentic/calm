"use client";

import Link from "next/link";

type PersonalizationInfoCardsProps = {
  studentCount: number;
  scopeLabel: string;
  studentsLoading: boolean;
};

export default function PersonalizationInfoCards({
  studentCount,
  scopeLabel,
  studentsLoading,
}: PersonalizationInfoCardsProps) {
  return (
    <section className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-3xl border border-[color:var(--line)] bg-white/80 p-5">
        <h3 className="text-lg font-semibold text-[color:var(--ink)]">Students included</h3>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          We’ll personalize one pack per student in this scope.
        </p>
        <div className="mt-4 flex items-baseline gap-3">
          <span className="text-3xl font-semibold text-[color:var(--ink)]">
            {studentsLoading ? "—" : studentCount}
          </span>
          <span className="text-sm text-[color:var(--muted)]">students</span>
        </div>
        <div className="mt-3 text-sm text-[color:var(--muted)]">{scopeLabel}</div>
        <Link
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[color:var(--accent-deep)]"
          href="/teacher/students"
        >
          Manage student profiles →
        </Link>
      </div>

      <div className="rounded-3xl border border-[color:var(--line)] bg-white/80 p-5">
        <h3 className="text-lg font-semibold text-[color:var(--ink)]">What happens next</h3>
        <ul className="mt-3 space-y-2 text-sm text-[color:var(--muted)]">
          <li>We create a personalized pack for each student.</li>
          <li>You can share or run packs after they finish compiling.</li>
          <li>Preview anytime in Lesson Preview.</li>
        </ul>
      </div>
    </section>
  );
}
