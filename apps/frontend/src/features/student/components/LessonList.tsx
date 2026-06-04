"use client";

import Link from "next/link";

import {
  ArtefactSummary,
  formatArtefactSubtitle,
  formatArtefactTitle,
  formatSubject,
  formatTermWeek,
} from "@/features/student/lib/studentLessons";

type LessonListProps = {
  artefacts: ArtefactSummary[];
  loading?: boolean;
};

export default function LessonList({ artefacts, loading = false }: LessonListProps) {
  return (
    <div className="rounded-[1.5rem] border border-[color:var(--line)] bg-(--surface) p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[color:var(--ink)]">Available lessons</h3>
          <p className="mt-1 text-sm text-[color:var(--muted)]">
            Pick a lesson to continue where you left off.
          </p>
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          {artefacts.length} lesson{artefacts.length === 1 ? "" : "s"}
        </p>
      </div>

      {loading && <p className="mt-4 text-sm text-[color:var(--muted)]">Loading lessons…</p>}

      {!loading && artefacts.length === 0 && (
        <p className="mt-4 text-sm text-[color:var(--muted)]">
          No lessons are ready yet. Check back soon.
        </p>
      )}

      {!loading && artefacts.length > 0 && (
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
              {artefacts.map((artefact) => (
                <tr
                  key={artefact.artefact_id}
                  className="rounded-[1rem] bg-(--surface)"
                >
                  <td className="px-3 py-3">
                    <div className="font-semibold text-[color:var(--ink)]">
                      {formatArtefactTitle(artefact)}
                    </div>
                    <div className="text-xs text-[color:var(--muted)]">
                      {formatArtefactSubtitle(artefact)}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs text-[color:var(--muted)]">
                    {formatSubject(artefact.subject)}
                  </td>
                  <td className="px-3 py-3 text-xs text-[color:var(--muted)]">
                    {formatTermWeek(artefact)}
                  </td>
                  <td className="px-3 py-3">
                    <Link
                      href={`/student/pack-runner?artefact_id=${artefact.artefact_id}`}
                      className="rounded-none border border-[color:var(--line)] px-4 py-2 text-xs font-semibold text-[color:var(--ink)] transition hover:border-[color:var(--accent)]"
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
