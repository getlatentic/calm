"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";
import { Modal } from "@/shared/components/ui/Modal";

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
  const [filtersOpen, setFiltersOpen] = useState(false);
  const experimentsQuery = useExperiments(filters);
  const workspacesQuery = useExperimentWorkspaces();

  const experiments = useMemo(() => experimentsQuery.data ?? [], [experimentsQuery.data]);
  const workspaces = useMemo(() => workspacesQuery.data ?? [], [workspacesQuery.data]);
  // Count active filters (other than the quick search + the lane's locked hypothesis).
  const activeFilterCount = [
    filters.schoolId,
    filters.teacherWorkspaceId,
    filters.experimentCode,
    filters.status,
    hypothesis ? "" : filters.hypothesis,
  ].filter(Boolean).length;

  return (
    <main className="flex w-full flex-col gap-4 py-4">
      <header className="max-w-3xl space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--ink)]">
          {hypothesis ? `${title} · ${hypothesis} lane` : title}
        </h1>
        <p className="text-sm text-[color:var(--muted)]">{description}</p>
      </header>

      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={filters.query ?? ""}
            onChange={(event) => setFilters({ ...filters, query: event.target.value })}
            placeholder="Search lesson, school, teacher…"
            className="min-w-[12rem] flex-1 rounded-none border border-[color:var(--line)] bg-white px-4 py-2 text-sm text-[color:var(--ink)] outline-none focus:border-[color:var(--accent)]"
          />
          <Button variant="secondary" size="sm" onClick={() => setFiltersOpen(true)}>
            Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}
          </Button>
          <span className="ml-auto text-sm text-[color:var(--muted)]">
            {experiments.length} {experiments.length === 1 ? "result" : "results"}
          </span>
        </div>

        {experimentsQuery.isLoading && (
          <p className="text-sm text-[color:var(--muted)]">Loading experiments…</p>
        )}
        {experimentsQuery.isError && (
          <p className="text-sm text-(--danger-ink)">Failed to load experiments.</p>
        )}
        {!experimentsQuery.isLoading && experiments.length === 0 && (
          <div className="rounded-3xl border border-dashed border-[color:var(--line)] bg-(--surface) p-8 text-center">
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

      <Modal
        isOpen={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filter experiments"
        maxWidthClassName="max-w-2xl"
      >
        <div className="p-4">
          <ExperimentFilterBar
            filters={filters}
            onChange={setFilters}
            lockedHypothesis={hypothesis}
            onReset={() => setFilters(initialFilters)}
            workspaces={workspaces}
          />
        </div>
      </Modal>
    </main>
  );
}
