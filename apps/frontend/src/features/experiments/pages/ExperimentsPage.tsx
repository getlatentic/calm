"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentFilterBar } from "../components/ExperimentFilterBar";
import { ExperimentTable } from "../components/ExperimentTable";
import { useExperiments, useExperimentWorkspaces } from "../hooks/useExperiments";
import { ExperimentFilters, Hypothesis } from "../lib/experiments";

type ExperimentsPageProps = {
  title?: string;
  description?: string;
  hypothesis?: Hypothesis;
  actionLabel?: string;
  actionPathPrefix?: string;
  /** Appended after the experiment id, e.g. "/results" to open the synthetic harness. */
  actionPathSuffix?: string;
};

/** Renders the researcher experiment list with label-driven filters. */
export function ExperimentsPage({
  title = "Experiments, executions, and result drilldown.",
  description = "Track lesson-scoped experiments by school, workspace, and approved baseline instead of raw internal IDs.",
  hypothesis,
  actionLabel,
  actionPathPrefix,
  actionPathSuffix = "",
}: ExperimentsPageProps) {
  const initialFilters = useMemo<ExperimentFilters>(
    () => ({
      schoolId: "",
      teacherWorkspaceId: "",
      experimentCode: "",
      query: "",
      hypothesis: hypothesis ?? "",
      status: "",
    }),
    [hypothesis]
  );
  const [filters, setFilters] = useState<ExperimentFilters>(initialFilters);
  const experimentsQuery = useExperiments(filters);
  const workspacesQuery = useExperimentWorkspaces();

  const experiments = useMemo(() => experimentsQuery.data ?? [], [experimentsQuery.data]);
  const workspaces = useMemo(() => workspacesQuery.data ?? [], [workspacesQuery.data]);

  return (
    <main className="flex w-full flex-col gap-6 py-8">
      <header className="max-w-3xl space-y-3">
        <div className="inline-flex rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent-deep)]">
          {hypothesis ? `${hypothesis} lane` : "Research workspace"}
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)] md:text-5xl">
          {title}
        </h1>
        <p className="text-base leading-relaxed text-[color:var(--muted)] md:text-lg">
          {description}
        </p>
      </header>

      <ExperimentFilterBar
        filters={filters}
        onChange={setFilters}
        lockedHypothesis={hypothesis}
        onReset={() => setFilters(initialFilters)}
        workspaces={workspaces}
      />

      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
              Experiment list
            </p>
            <h2 className="text-lg font-semibold text-[color:var(--ink)]">
              Current experiment containers
            </h2>
          </div>
          <span className="text-sm text-[color:var(--muted)]">{experiments.length} results</span>
        </div>

        {experimentsQuery.isLoading && (
          <p className="text-sm text-[color:var(--muted)]">Loading experiments…</p>
        )}
        {experimentsQuery.isError && (
          <p className="text-sm text-rose-700">Failed to load experiments.</p>
        )}
        {!experimentsQuery.isLoading && experiments.length === 0 && (
          <div className="rounded-3xl border border-dashed border-[color:var(--line)] bg-white/70 p-8 text-center">
            <h3 className="text-lg font-semibold text-[color:var(--ink)]">No experiments yet.</h3>
            <p className="mt-2 text-sm text-[color:var(--muted)]">
              Start with school setup, then choose a workspace lesson and an approved baseline.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Link
                className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
                href="/research/setup"
              >
                Open school setup
              </Link>
              <Link
                className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
                href="/research/experiments/new"
              >
                New experiment
              </Link>
            </div>
          </div>
        )}

        {experiments.length > 0 && (
          <ExperimentTable
            actionLabel={actionLabel}
            experiments={experiments}
            openHref={
              actionPathPrefix
                ? (experiment) =>
                    `${actionPathPrefix}/${experiment.experiment_id}${actionPathSuffix}`
                : undefined
            }
          />
        )}
      </Card>
    </main>
  );
}
