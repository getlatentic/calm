"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentDetailSummary } from "../components/ExperimentDetailSummary";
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

const LaneCard = ({
  href,
  label,
  title,
  body,
  ready,
  executionCount,
  latestStatus,
}: {
  href: string;
  label: string;
  title: string;
  body: string;
  ready: boolean;
  executionCount: number;
  latestStatus?: string | null;
}) => (
  <Card variant="glass" padding="lg" className="space-y-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          {label}
        </p>
        <h2 className="mt-1 text-xl font-semibold text-[color:var(--ink)]">{title}</h2>
      </div>
      <span
        className={`rounded-full px-3 py-1 text-xs font-semibold ${
          ready ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"
        }`}
      >
        {ready ? "ready" : "blocked"}
      </span>
    </div>
    <p className="text-sm leading-relaxed text-[color:var(--muted)]">{body}</p>
    <div className="rounded-3xl border border-[color:var(--line)] bg-white/70 p-4 text-sm text-[color:var(--muted)]">
      <p>{executionCount} executions recorded</p>
      <p className="mt-1">Latest status: {latestStatus ?? "No execution yet"}</p>
    </div>
    <Link
      href={href}
      className="inline-flex rounded-full bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[color:var(--accent-deep)]"
    >
      Open {label}
    </Link>
  </Card>
);

/** Renders the neutral experiment container overview before H1/H2 branching. */
export function ExperimentOverviewPage({ experimentId }: ExperimentOverviewPageProps) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;

  if (experimentQuery.isLoading) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <p className="text-sm text-[color:var(--muted)]">Loading experiment baseline…</p>
      </main>
    );
  }

  if (experimentQuery.isError || !experiment) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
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
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <ExperimentDetailSummary
        experiment={experiment}
        executionCount={experiment.executions?.length ?? 0}
      />

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Learners" value={experiment.learner_count} />
        <Stat label="Learner evidence" value={experiment.diagnostic_count} />
        <Stat label="Saved focal learners" value={experiment.focal_learner_count} />
        <Stat label="Baseline" value={experiment.baseline_version_label ?? "—"} />
      </div>

      <Card variant="glass" padding="lg" className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          Baseline workflow
        </p>
        <h2 className="text-lg font-semibold text-[color:var(--ink)]">
          This experiment container is neutral until you enter an H1 or H2 lane.
        </h2>
        <p className="text-sm leading-relaxed text-[color:var(--muted)]">
          H1 measures curriculum alignment from the approved baseline across C0-C3. H2 measures
          personalization quality after learner evidence and focal selections are ready.
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <LaneCard
          body="Launch or inspect baseline-alignment executions and exported packets for the C0-C3 condition set."
          executionCount={experiment.h1_summary.execution_count}
          href={`/research/h1/${experiment.experiment_id}`}
          label="H1"
          latestStatus={experiment.h1_summary.latest_execution_status}
          ready={experiment.h1_summary.ready}
          title="Curriculum-alignment lane"
        />
        <LaneCard
          body="Review learner evidence, save focal learners, and run the P0/P1 personalization comparison."
          executionCount={experiment.h2_summary.execution_count}
          href={`/research/h2/${experiment.experiment_id}`}
          label="H2"
          latestStatus={experiment.h2_summary.latest_execution_status}
          ready={experiment.h2_summary.ready}
          title="Personalization lane"
        />
      </div>

      <Card variant="glass" padding="lg" className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          Research view
        </p>
        <p className="text-sm text-[color:var(--muted)]">
          Replay the experiment and compare rater scores across conditions (H1 C0-C3 and
          H2 P0/P1) with the reproducible per-run provenance.
        </p>
        <Link
          href={`/research/experiments/${experiment.experiment_id}/results`}
          className="inline-flex rounded-full bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[color:var(--accent-deep)]"
        >
          Open results &amp; replay
        </Link>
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
