"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { useExperiment } from "../hooks/useExperiments";

type ExperimentOverviewPageProps = {
  experimentId: string;
};

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <Card padding="md" className="space-y-1">
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
      {label}
    </p>
    <p className="text-lg font-semibold text-[color:var(--ink)]">{value}</p>
  </Card>
);

/** Renders the neutral experiment container overview before H1/H2 branching. */
export function ExperimentOverviewPage({ experimentId }: ExperimentOverviewPageProps) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;

  if (experimentQuery.isLoading) {
    return (
      <main className="w-full py-8">
        <p className="text-sm text-[color:var(--muted)]">Loading experiment baseline…</p>
      </main>
    );
  }

  if (experimentQuery.isError || !experiment) {
    return (
      <main className="w-full py-8">
        <Card padding="lg">
          <h1 className="text-2xl font-semibold text-[color:var(--ink)]">Experiment not found</h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            We could not load the requested experiment baseline.
          </p>
          <Link
            className="mt-4 inline-flex text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
            href="/research"
          >
            Back to research
          </Link>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex w-full flex-col gap-6 py-4">
      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Learners" value={experiment.learner_count} />
        <Stat label="Learner evidence" value={experiment.diagnostic_count} />
        <Stat label="Saved focal learners" value={experiment.focal_learner_count} />
        <Stat label="Baseline" value={experiment.baseline_version_label ?? "—"} />
      </div>

      <Card variant="glass" padding="lg" className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          Two hypotheses
        </p>
        <p className="text-sm leading-relaxed text-[color:var(--muted)]">
          H1 (curriculum alignment, C0–C4) and H2 (personalization, P0/P1) each run from the{" "}
          <span className="font-semibold text-[color:var(--ink)]">H1</span> and{" "}
          <span className="font-semibold text-[color:var(--ink)]">H2</span> tabs above.
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="border border-(--line) px-2.5 py-1 text-(--ink-2)">
            H1 {experiment.h1_summary.ready ? "ready" : "blocked"}
          </span>
          <span className="border border-(--line) px-2.5 py-1 text-(--ink-2)">
            H2 {experiment.h2_summary.ready ? "ready" : "blocked"}
          </span>
        </div>
      </Card>

      <Card variant="glass" padding="lg" className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          Study context
        </p>
        <p className="text-sm text-[color:var(--muted)]">
          Need to inspect the cohort before launching H2? Open the study roster filtered by this
          experiment context.
        </p>
        <Link
          href={`/research/learners?experimentId=${experiment.experiment_id}`}
          className="inline-flex text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
        >
          Open study roster
        </Link>
      </Card>
    </main>
  );
}
