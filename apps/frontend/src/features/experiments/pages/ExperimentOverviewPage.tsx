"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { useExperiment } from "../hooks/useExperiments";
import type { ExperimentReadiness } from "../lib/experiments";

type ExperimentOverviewPageProps = {
  experimentId: string;
};

const Stat = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) => (
  <Card padding="md" className="min-w-0 space-y-1">
    <p
      className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]"
      title={hint}
    >
      {label}
    </p>
    <p
      className="truncate text-lg font-semibold text-[color:var(--ink)]"
      title={typeof value === "string" ? value : undefined}
    >
      {value}
    </p>
  </Card>
);

/**
 * Translate the per-flag readiness signal into a human list of what's missing for
 * a hypothesis to run. The rater audit explicitly called out that "blocked" alone
 * tells the researcher nothing actionable.
 */
function unmetPreconditions(
  readiness: ExperimentReadiness | undefined,
  hypothesis: "h1" | "h2",
): string[] {
  if (!readiness) return [];
  const missing: string[] = [];
  if (!readiness.lesson_approved) missing.push("lesson plan not approved");
  if (!readiness.baseline_selected) missing.push("baseline version not chosen");
  if (hypothesis === "h2") {
    if (!readiness.base_pack_ready) missing.push("base pack not generated");
    if (readiness.base_pack_approved === false) missing.push("base pack not approved by teacher");
    if (!readiness.learner_evidence_ready) missing.push("learner evidence not collected");
  }
  return missing;
}

function HypothesisChip({
  base,
  letter,
  longLabel,
  ready,
  reasons,
}: {
  base: string;
  letter: "H1" | "H2";
  longLabel: string;
  ready: boolean;
  reasons: string[];
}) {
  const slug = letter === "H1" ? "/h1" : "/h2";
  return (
    <Link
      href={base + slug}
      className={`flex min-w-0 flex-1 flex-col gap-1 border px-3 py-2 text-xs transition hover:bg-(--sunken) ${
        ready
          ? "border-(--accent-soft) bg-(--accent-soft)/30 text-(--accent-deep)"
          : "border-(--line) text-(--muted)"
      }`}
      title={ready ? `${longLabel} — ready to run` : `${longLabel} — missing prerequisites`}
    >
      <span className="font-semibold text-(--ink)">
        {letter} — {longLabel}
      </span>
      {ready ? (
        <span>Ready to run · open {letter} setup →</span>
      ) : reasons.length === 0 ? (
        <span>Not ready yet</span>
      ) : (
        <span className="leading-relaxed">Missing: {reasons.join(", ")}</span>
      )}
    </Link>
  );
}

function SkeletonShell() {
  return (
    <main className="flex w-full flex-col gap-6 py-4">
      <div className="grid gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Card key={index} padding="md" className="space-y-2">
            <div className="h-3 w-20 animate-pulse bg-(--sunken)" />
            <div className="h-5 w-24 animate-pulse bg-(--sunken)" />
          </Card>
        ))}
      </div>
      <Card padding="lg" className="space-y-3">
        <div className="h-3 w-32 animate-pulse bg-(--sunken)" />
        <div className="h-4 w-2/3 animate-pulse bg-(--sunken)" />
      </Card>
    </main>
  );
}

/** Renders the neutral experiment container overview before H1/H2 branching. */
export function ExperimentOverviewPage({ experimentId }: ExperimentOverviewPageProps) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;

  if (experimentQuery.isLoading) {
    return <SkeletonShell />;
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
            href="/research/investigations"
          >
            Back to studies
          </Link>
        </Card>
      </main>
    );
  }

  const base = `/research/experiments/${experiment.experiment_id}`;
  const h1Missing = unmetPreconditions(experiment.readiness, "h1");
  const h2Missing = unmetPreconditions(experiment.readiness, "h2");

  return (
    <main className="flex w-full min-w-0 flex-col gap-6 py-4">
      <div className="grid gap-3 md:grid-cols-4">
        <Stat
          label="Learners"
          value={experiment.learner_count}
          hint="Students enrolled in this experiment's class"
        />
        <Stat
          label="Learner evidence"
          value={experiment.diagnostic_count}
          hint="Diagnostic exit-ticket submissions collected so far"
        />
        <Stat
          label="Focal cases"
          value={experiment.focal_learner_count}
          hint="Learners selected for H2 personalisation rating"
        />
        <Stat
          label="Baseline"
          value={experiment.baseline_version_label ?? "—"}
          hint="The approved lesson-plan version this experiment is anchored to"
        />
      </div>

      <Card variant="glass" padding="lg" className="space-y-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
            Two hypotheses
          </p>
          <p className="text-sm leading-relaxed text-[color:var(--muted)]">
            H1 tests <span className="font-semibold text-(--ink)">curriculum alignment</span>{" "}
            (conditions C0–C4); H2 tests <span className="font-semibold text-(--ink)">
              personalisation
            </span>{" "}
            (P0 base vs P1 personalised). Click a card below to open its setup.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <HypothesisChip
            base={base}
            letter="H1"
            longLabel="Curriculum alignment"
            ready={experiment.h1_summary.ready}
            reasons={h1Missing}
          />
          <HypothesisChip
            base={base}
            letter="H2"
            longLabel="Personalisation"
            ready={experiment.h2_summary.ready}
            reasons={h2Missing}
          />
        </div>
      </Card>
    </main>
  );
}
