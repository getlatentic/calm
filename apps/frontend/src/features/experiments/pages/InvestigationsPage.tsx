"use client";

import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { useInvestigations } from "../hooks/useInvestigations";

/** Lists research investigations (multi-lesson studies). */
export default function InvestigationsPage() {
  const { data: investigations, isLoading, isError } = useInvestigations();

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Research workspace
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">Studies</h1>
          <p className="text-sm text-(--muted)">
            A study (investigation) scopes one class across several lessons and groups their
            experiments.
          </p>
        </div>
        <Link href="/research/investigations/new">
          <Button>New study</Button>
        </Link>
      </header>

      <div className="mb-6 flex flex-wrap items-center gap-4 text-sm">
        <Link href="/research/experiments" className="text-(--accent-deep) hover:underline">
          All experiments →
        </Link>
        <Link href="/research/experiments/new" className="text-(--accent-deep) hover:underline">
          New baseline experiment →
        </Link>
      </div>

      {isError ? (
        <p className="mb-4 text-sm text-(--danger)">Couldn&apos;t load investigations.</p>
      ) : null}
      {isLoading ? <p className="text-sm text-(--muted)">Loading…</p> : null}

      {!isLoading && (investigations?.length ?? 0) === 0 ? (
        <div className="rounded-2xl border border-dashed border-(--line) bg-(--surface) p-8 text-center">
          <h3 className="font-semibold text-(--ink)">No investigations yet</h3>
          <p className="mt-1 text-sm text-(--muted)">
            Create one to scope a corpus of lessons for a research run.
          </p>
        </div>
      ) : null}

      <ul className="space-y-3">
        {(investigations ?? []).map((investigation) => (
          <li key={investigation.investigation_id}>
            <Link
              href={`/research/investigations/${investigation.investigation_id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-(--line) bg-(--surface) p-4 transition hover:border-(--accent)"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-(--ink)">{investigation.title}</span>
                  <Badge variant={investigation.status === "ended" ? "success" : "accent"}>
                    {investigation.status}
                  </Badge>
                </div>
                <p className="text-xs text-(--muted)">
                  <span className="font-mono">{investigation.investigation_code}</span> ·{" "}
                  {investigation.lesson_count} lesson
                  {investigation.lesson_count === 1 ? "" : "s"}
                </p>
              </div>
              <span className="text-sm text-(--accent-deep)">Open →</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
