"use client";

import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Card } from "@/shared/components/ui/Card";

import { useExperiments } from "../hooks/useExperiments";
import { useInvestigations } from "../hooks/useInvestigations";

const cards = [
  {
    href: "/research/h1",
    eyebrow: "H1",
    title: "Curriculum-alignment experiments",
    body: "Inspect experiments and review the C0–C4 condition set once the teacher freezes the plan.",
  },
  {
    href: "/research/h2",
    eyebrow: "H2",
    title: "Personalization experiments",
    body: "Track learner evidence, focal selections, and P0/P1 personalization runs.",
  },
  {
    href: "/research/setup",
    eyebrow: "Setup",
    title: "School onboarding",
    body: "Create schools, configure workspaces, and assign learners before running studies.",
  },
  {
    href: "/research/learners",
    eyebrow: "Learners",
    title: "Study roster",
    body: "Review learner cohorts and evidence context without entering the teacher roster flow.",
  },
];

/** One summary stat tile on the research dashboard. */
function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="border border-(--line) bg-(--surface) p-4">
      <p className="text-2xl font-semibold text-(--ink)">{value}</p>
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-(--muted)">{label}</p>
    </div>
  );
}

/** Top-level research dashboard: summary stats + active studies + actions. */
export function ResearchLandingPage() {
  const investigationsQuery = useInvestigations();
  const experimentsQuery = useExperiments({});

  const investigations = investigationsQuery.data ?? [];
  const experiments = experimentsQuery.data ?? [];
  const active = investigations.filter((investigation) => investigation.status !== "ended");
  const endedStudies = investigations.length - active.length;

  return (
    <main className="flex w-full flex-col gap-6 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
            Research
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-(--ink)">Research workspace</h1>
          <p className="text-sm leading-relaxed text-(--muted)">
            Create a study (a shared hypothesis), then add experiments to it — each experiment is one
            lesson in one class, and a study can span schools. The teacher authors + freezes each
            plan, then you branch into H1 or H2.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Link
            href="/research/investigations/new"
            className="inline-flex rounded-none bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[color:var(--accent-deep)]"
          >
            New study
          </Link>
          <Link
            href="/research/experiments/new"
            className="text-sm font-semibold text-(--accent-deep) hover:underline"
          >
            Single experiment
          </Link>
        </div>
      </header>

      {/* Summary stats. */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Active studies" value={active.length} />
        <Stat label="Studies total" value={investigations.length} />
        <Stat label="Experiments" value={experiments.length} />
        <Stat label="Ended studies" value={endedStudies} />
      </div>

      {/* Active studies. */}
      <Card padding="lg" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-(--ink)">Active studies</h2>
          <Link
            href="/research/investigations"
            className="text-sm font-semibold text-(--accent-deep) hover:underline"
          >
            All studies →
          </Link>
        </div>
        {investigationsQuery.isLoading ? (
          <p className="text-sm text-(--muted)">Loading studies…</p>
        ) : active.length === 0 ? (
          <p className="text-sm text-(--muted)">
            No active studies yet.{" "}
            <Link href="/research/investigations/new" className="font-semibold text-(--accent-deep) hover:underline">
              Start one →
            </Link>
          </p>
        ) : (
          <ul className="divide-y divide-(--line)">
            {active.slice(0, 6).map((investigation) => (
              <li key={investigation.investigation_id}>
                <Link
                  href={`/research/investigations/${investigation.investigation_id}`}
                  className="flex items-center justify-between gap-4 py-2.5 transition hover:text-(--accent-deep)"
                >
                  <span className="flex items-center gap-2">
                    <span className="font-medium text-(--ink)">{investigation.title}</span>
                    <Badge variant="accent">{investigation.status}</Badge>
                  </span>
                  <span className="shrink-0 text-xs text-(--muted)">
                    {investigation.experiment_count} experiment
                    {investigation.experiment_count === 1 ? "" : "s"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Navigation cards. */}
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <Link key={card.href} href={card.href}>
            <Card
              variant="glass"
              padding="lg"
              className="h-full space-y-3 border transition hover:border-[color:var(--accent)]"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                {card.eyebrow}
              </p>
              <h2 className="text-xl font-semibold text-(--ink)">{card.title}</h2>
              <p className="text-sm leading-relaxed text-(--muted)">{card.body}</p>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}
