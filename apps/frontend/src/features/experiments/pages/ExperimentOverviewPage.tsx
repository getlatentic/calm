"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { WorkflowChecklist } from "../components/WorkflowChecklist";
import { useExperiment } from "../hooks/useExperiments";
import { useExperimentStatistics } from "../hooks/useExperimentResults";
import type { ExperimentDetail, ExperimentStatistics } from "../lib/experiments";
import {
  attentionItems,
  buildExperimentWorkflow,
  nextAction,
} from "../services/workflow";

type ExperimentOverviewPageProps = {
  experimentId: string;
};

/**
 * `baseline_version_label` arrives as `LPV-<uuid> · approved <date>`. Strip the
 * UUID prefix and the leading "approved" word for display.
 */
function friendlyBaselineLabel(label: string | null | undefined): string {
  if (!label) return "Not selected";
  const idx = label.indexOf(" · ");
  if (idx > 0 && /^lpv-/i.test(label)) {
    return label.slice(idx + 3).replace(/^approved\s+/i, "");
  }
  return label;
}

function lastActivityIso(experiment: ExperimentDetail): string | undefined {
  const candidates = (experiment.executions ?? [])
    .flatMap((execution) => [execution.finished_at, execution.started_at])
    .filter((value): value is string => Boolean(value));
  if (candidates.length === 0) return undefined;
  return candidates.sort().slice(-1)[0];
}

function formatRelativeTime(iso: string | undefined): string | undefined {
  if (!iso) return undefined;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return undefined;
  const deltaSec = Math.floor((Date.now() - ts) / 1000);
  if (deltaSec < 60) return "just now";
  if (deltaSec < 3600) return `${Math.floor(deltaSec / 60)} min ago`;
  if (deltaSec < 86400) return `${Math.floor(deltaSec / 3600)} hr ago`;
  const days = Math.floor(deltaSec / 86400);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(ts).toLocaleDateString();
}

function quickStats(experiment: ExperimentDetail, stats: ExperimentStatistics | undefined) {
  const conditionsDone =
    stats?.h1 != null
      ? (["C0", "C1", "C2", "C3"] as const).filter((code) =>
          (experiment.executions ?? [])
            .filter((execution) => execution.hypothesis === "H1")
            .flatMap((execution) => execution.condition_runs ?? [])
            .some(
              (run) => run.condition_code === code && /succeed|complete|done/i.test(run.status),
            ),
        ).length
      : 0;
  return [
    {
      label: "Class",
      value: `${experiment.learner_count} student${experiment.learner_count === 1 ? "" : "s"}`,
    },
    {
      label: "Evidence",
      value:
        experiment.learner_count === 0
          ? `${experiment.diagnostic_count}`
          : `${experiment.diagnostic_count} / ${experiment.learner_count}`,
    },
    {
      label: "Focal cases",
      value: `${experiment.focal_learner_count}`,
    },
    {
      label: "H1 conditions",
      value: `${conditionsDone} / 4`,
    },
    {
      label: "Baseline",
      value: friendlyBaselineLabel(experiment.baseline_version_label),
    },
  ];
}

function NextActionBanner({
  base,
  experiment,
  stats,
}: {
  base: string;
  experiment: ExperimentDetail;
  stats: ExperimentStatistics | undefined;
}) {
  const phases = buildExperimentWorkflow(experiment, stats);
  const next = nextAction(phases);
  const attention = attentionItems(phases);
  if (!next && attention.length === 0) {
    return (
      <Card padding="md" className="flex flex-wrap items-baseline gap-2">
        <p className="text-sm font-semibold text-emerald-700">
          ✓ Every workflow step is in progress or complete.
        </p>
      </Card>
    );
  }
  return (
    <Card padding="md" className="flex flex-wrap items-baseline justify-between gap-3">
      {next ? (
        <p className="text-sm text-(--ink)">
          <span className="font-semibold text-(--accent-deep)">Next:</span> {next.label}
          {next.href ? (
            <Link className="ml-2 font-semibold text-(--accent-deep) hover:underline" href={base + next.href}>
              open →
            </Link>
          ) : null}
        </p>
      ) : (
        <p className="text-sm text-(--muted)">No clear next action.</p>
      )}
      {attention.length > 0 ? (
        <p className="text-sm font-semibold text-rose-700">
          ⚠ {attention.length} item{attention.length === 1 ? "" : "s"} need attention
        </p>
      ) : null}
    </Card>
  );
}

function ReproDownloadsFooter({ base }: { base: string }) {
  return (
    <details className="rounded-none border border-dashed border-(--line) bg-(--sunken)/30 px-4 py-2 text-sm text-(--muted)">
      <summary className="cursor-pointer font-semibold text-(--ink)">
        Outputs &amp; reproducibility
      </summary>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-(--muted)">
            Downloads
          </p>
          <ul className="mt-2 space-y-1">
            <li>
              <Link className="text-(--accent-deep) hover:underline" href={base + "/results"}>
                Rater statistics + CSVs (Results tab)
              </Link>
            </li>
            <li>
              <Link className="text-(--accent-deep) hover:underline" href={base + "/compare"}>
                Side-by-side rendered packs (Compare tab)
              </Link>
            </li>
            <li>
              <span className="italic text-(--muted)">
                Audit pack PDF, lesson-plan PDF, raw ratings CSV — surfaced as direct links here
                once the exports endpoint lands.
              </span>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-(--muted)">
            Reproducibility
          </p>
          <ul className="mt-2 space-y-1">
            <li>
              <span className="italic text-(--muted)">
                DSPy model · seed · git SHA · prompt-config version: TBD (needs backend exposure).
              </span>
            </li>
          </ul>
        </div>
      </div>
    </details>
  );
}

function SkeletonShell() {
  return (
    <main className="flex w-full flex-col gap-3 py-2">
      {[0, 1].map((index) => (
        <Card key={index} padding="md">
          <div className="h-4 w-2/3 animate-pulse bg-(--sunken)" />
        </Card>
      ))}
      <Card padding="lg" className="space-y-3">
        <div className="h-3 w-32 animate-pulse bg-(--sunken)" />
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-4 w-full animate-pulse bg-(--sunken)/60" />
        ))}
      </Card>
    </main>
  );
}

/** Renders the experiment Overview as a workflow + next-action command center. */
export function ExperimentOverviewPage({ experimentId }: ExperimentOverviewPageProps) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;
  const statsQuery = useExperimentStatistics(experiment?.experiment_id ?? null);
  const stats: ExperimentStatistics | undefined = statsQuery.data ?? undefined;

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
  const phases = buildExperimentWorkflow(experiment, stats);
  const lastActivity = formatRelativeTime(lastActivityIso(experiment));
  const kpis = quickStats(experiment, stats);

  return (
    <main className="flex w-full min-w-0 flex-col gap-3 py-2">
      {/* Quick-glance strip: KPIs + last activity, one line on desktop. */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-(--line) pb-2 text-xs">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
          {kpis.map((kpi) => (
            <span key={kpi.label} className="text-(--muted)">
              <span className="font-semibold uppercase tracking-[0.14em]">{kpi.label}</span>{" "}
              <span className="text-(--ink)">{kpi.value}</span>
            </span>
          ))}
        </div>
        {lastActivity ? (
          <span className="text-(--muted)">Last activity {lastActivity}</span>
        ) : (
          <span className="text-(--muted)">No activity yet</span>
        )}
      </div>

      <NextActionBanner base={base} experiment={experiment} stats={stats} />

      <WorkflowChecklist phases={phases} base={base} />

      <ReproDownloadsFooter base={base} />
    </main>
  );
}
