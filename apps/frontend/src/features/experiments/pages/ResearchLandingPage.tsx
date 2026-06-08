"use client";

import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";

import { useInvestigations } from "../hooks/useInvestigations";
import { InvestigationSummary } from "../lib/experiments";

/** Secondary entry points that aren't a study (global research utilities). */
const utilities = [
  { href: "/research/experiments", label: "All experiments", body: "Every experiment across studies." },
  { href: "/research/setup", label: "School setup", body: "Schools, workspaces, and learners." },
  { href: "/research/learners", label: "Study roster", body: "Learner cohorts and evidence context." },
];

/** One study row: title, status, description, and its experiment count. */
function StudyRow({ study }: { study: InvestigationSummary }) {
  return (
    <Link
      href={`/research/investigations/${study.investigation_id}`}
      className="flex items-start justify-between gap-4 border border-(--line) bg-(--surface) p-4 transition hover:border-[color:var(--accent)]"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-(--ink)">{study.title}</span>
          <Badge variant={study.status === "ended" ? "outline" : "accent"}>{study.status}</Badge>
        </div>
        {study.description ? (
          <p className="line-clamp-2 max-w-2xl text-sm text-(--muted)">{study.description}</p>
        ) : null}
        <p className="text-xs text-(--muted)">
          <span className="font-mono">{study.investigation_code}</span> ·{" "}
          {study.experiment_count} experiment{study.experiment_count === 1 ? "" : "s"}
        </p>
      </div>
      <span className="shrink-0 text-sm text-(--accent-deep)">Open →</span>
    </Link>
  );
}

/** Research home: the portfolio of studies. A study is the unit you open and work in. */
export function ResearchLandingPage() {
  const investigationsQuery = useInvestigations();
  const studies = investigationsQuery.data ?? [];
  const active = studies.filter((study) => study.status !== "ended");
  const ended = studies.filter((study) => study.status === "ended");

  return (
    <main className="flex w-full flex-col gap-8 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
            Research
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-(--ink)">Studies</h1>
          <p className="text-sm leading-relaxed text-(--muted)">
            Every study you&apos;re running. A study groups experiments under a shared hypothesis and
            can span schools — open one to work in it, or start a new study.
          </p>
        </div>
        <Link
          href="/research/investigations/new"
          className="inline-flex shrink-0 rounded-none bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[color:var(--accent-deep)]"
        >
          New study
        </Link>
      </header>

      <section className="space-y-3">
        {investigationsQuery.isLoading ? (
          <p className="text-sm text-(--muted)">Loading studies…</p>
        ) : investigationsQuery.isError ? (
          <p className="text-sm text-(--danger)">Couldn&apos;t load studies.</p>
        ) : studies.length === 0 ? (
          <div className="border border-dashed border-(--line) bg-(--surface) p-10 text-center">
            <h2 className="font-semibold text-(--ink)">No studies yet</h2>
            <p className="mt-1 text-sm text-(--muted)">
              Create a study to group experiments under a shared hypothesis.
            </p>
            <Link
              href="/research/investigations/new"
              className="mt-4 inline-flex rounded-none bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[color:var(--accent-deep)]"
            >
              New study
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {active.map((study) => (
              <li key={study.investigation_id}>
                <StudyRow study={study} />
              </li>
            ))}
          </ul>
        )}

        {ended.length > 0 ? (
          <details className="pt-2">
            <summary className="cursor-pointer text-sm font-semibold text-(--muted) hover:text-(--ink)">
              Ended studies ({ended.length})
            </summary>
            <ul className="mt-3 space-y-3">
              {ended.map((study) => (
                <li key={study.investigation_id}>
                  <StudyRow study={study} />
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section className="space-y-3 border-t border-(--line) pt-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
          Elsewhere
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {utilities.map((utility) => (
            <Link
              key={utility.href}
              href={utility.href}
              className="border border-(--line) bg-(--surface) p-4 transition hover:border-[color:var(--accent)]"
            >
              <p className="text-sm font-semibold text-(--ink)">{utility.label}</p>
              <p className="mt-1 text-xs text-(--muted)">{utility.body}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
