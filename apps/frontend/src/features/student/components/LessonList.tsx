"use client";

import Link from "next/link";

import {
  StudyPackSummary,
  formatLessonSubtitle,
  formatLessonTitle,
  formatSubject,
  formatTermWeek,
} from "@/features/student/lib/studentLessons";

type LessonListProps = {
  packs: StudyPackSummary[];
  loading?: boolean;
};

export default function LessonList({ packs, loading = false }: LessonListProps) {
  return (
    <div className="rounded-[1.5rem] border border-[color:var(--line)] bg-white/85 p-5 shadow-[0_18px_40px_rgba(18,16,22,0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[color:var(--ink)]">Available lessons</h3>
          <p className="mt-1 text-sm text-[color:var(--muted)]">
            Pick a lesson to continue where you left off.
          </p>
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          {packs.length} lesson{packs.length === 1 ? "" : "s"}
        </p>
      </div>

      {loading && <p className="mt-4 text-sm text-[color:var(--muted)]">Loading lessons…</p>}

      {!loading && packs.length === 0 && (
        <p className="mt-4 text-sm text-[color:var(--muted)]">
          No lessons are ready yet. Check back soon.
        </p>
      )}

      {!loading && packs.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
            <thead className="text-[color:var(--muted)]">
              <tr>
                <th className="px-3">Lesson</th>
                <th className="px-3">Subject</th>
                <th className="px-3">Term · Week</th>
                <th className="px-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {packs.map((pack) => (
                <tr
                  key={pack.pack_id}
                  className="rounded-[1rem] bg-white/90 shadow-[0_10px_24px_rgba(18,16,22,0.06)]"
                >
                  <td className="px-3 py-3">
                    <div className="font-semibold text-[color:var(--ink)]">
                      {formatLessonTitle(pack)}
                    </div>
                    <div className="text-xs text-[color:var(--muted)]">
                      {formatLessonSubtitle(pack)}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs text-[color:var(--muted)]">
                    {formatSubject(pack.subject)}
                  </td>
                  <td className="px-3 py-3 text-xs text-[color:var(--muted)]">
                    {formatTermWeek(pack)}
                  </td>
                  <td className="px-3 py-3">
                    <Link
                      href={`/student/pack-runner?pack_id=${pack.pack_id}`}
                      className="rounded-full border border-[color:var(--line)] px-4 py-2 text-xs font-semibold text-[color:var(--ink)] transition hover:border-[color:var(--accent)]"
                    >
                      Open lesson
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
