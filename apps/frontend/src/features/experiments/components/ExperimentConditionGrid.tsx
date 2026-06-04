"use client";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentConditionRun } from "../lib/experiments";

type ExperimentConditionGridProps = {
  runs: ExperimentConditionRun[];
};

const toneClass = (status: string) => {
  const value = status.toLowerCase();
  if (value.includes("fail")) return "bg-(--danger-tint) text-(--danger-ink)";
  if (value.includes("run") || value.includes("queue")) return "bg-(--warning-tint) text-(--warning-ink)";
  if (value.includes("succeed") || value.includes("complete")) {
    return "bg-(--success-tint) text-(--success-ink)";
  }
  return "bg-(--sunken) text-(--ink-2)";
};

export function ExperimentConditionGrid({ runs }: ExperimentConditionGridProps) {
  if (runs.length === 0) {
    return (
      <Card padding="lg">
        <p className="text-sm text-[color:var(--muted)]">
          No condition runs have been recorded for this execution yet.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {runs.map((run) => (
        <Card key={run.condition_run_id} padding="lg" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                {run.condition_code}
              </p>
              <h4 className="text-base font-semibold text-[color:var(--ink)]">
                {run.hypothesis}
              </h4>
            </div>
            <span className={`rounded-none px-3 py-1 text-xs font-semibold ${toneClass(run.status)}`}>
              {run.status}
            </span>
          </div>
          <dl className="space-y-1 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[color:var(--muted)]">Artefact plan</dt>
              <dd className="font-medium text-[color:var(--ink)]">{run.artefact_plan_id ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[color:var(--muted)]">Artefact</dt>
              <dd className="font-medium text-[color:var(--ink)]">{run.artefact_id ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[color:var(--muted)]">Build job</dt>
              <dd className="font-medium text-[color:var(--ink)]">
                {run.artefact_build_job_id ?? "—"}
              </dd>
            </div>
          </dl>
          {run.error_message && (
            <p className="text-sm text-(--danger-ink)">{run.error_message}</p>
          )}
        </Card>
      ))}
    </div>
  );
}

