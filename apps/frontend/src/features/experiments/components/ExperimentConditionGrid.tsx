"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentConditionRun } from "../lib/experiments";

type ExperimentConditionGridProps = {
  runs: ExperimentConditionRun[];
  /** Used to build per-pack preview drill-in links (e.g. `/research/experiments/{id}/c0`). */
  experimentBaseHref: string;
};

const toneClass = (status: string) => {
  const value = status.toLowerCase();
  if (value.includes("fail")) return "bg-(--danger-tint) text-(--danger-ink)";
  if (value.includes("run") || value.includes("queue"))
    return "bg-(--warning-tint) text-(--warning-ink)";
  if (value.includes("succeed") || value.includes("complete")) {
    return "bg-(--success-tint) text-(--success-ink)";
  }
  return "bg-(--sunken) text-(--ink-2)";
};

/** Conditions whose pack has a dedicated researcher preview route. */
const PREVIEWABLE = new Set(["C0", "C1", "C2", "C3"]);

/** Short id form for the cramped cards (`AT-xxxxxxxx…` with full id on hover). */
function shortId(id: string | null | undefined): string {
  if (!id) return "—";
  if (id.length <= 14) return id;
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}

/**
 * Renders one card per condition run with its status + artefact id (truncated)
 * + drill-in link to the read-only pack preview when the condition has one
 * (`/c0`–`/c3`).
 */
export function ExperimentConditionGrid({
  runs,
  experimentBaseHref,
}: ExperimentConditionGridProps) {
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
      {runs.map((run) => {
        const code = run.condition_code;
        const previewHref = PREVIEWABLE.has(code.toUpperCase())
          ? `${experimentBaseHref}/${code.toLowerCase()}`
          : null;
        return (
          <Card key={run.condition_run_id} padding="md" className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-base font-semibold tracking-tight text-[color:var(--ink)]">
                {code}
              </p>
              <span
                className={`rounded-none px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] ${toneClass(run.status)}`}
              >
                {run.status}
              </span>
            </div>
            <p className="text-xs text-[color:var(--muted)]">{run.hypothesis} condition</p>
            <dl className="space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[color:var(--muted)]">Artefact</dt>
                <dd
                  className="font-mono text-[color:var(--ink-2)]"
                  title={run.artefact_id ?? undefined}
                >
                  {shortId(run.artefact_id)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[color:var(--muted)]">Build job</dt>
                <dd
                  className="font-mono text-[color:var(--ink-2)]"
                  title={run.artefact_build_job_id ?? undefined}
                >
                  {shortId(run.artefact_build_job_id)}
                </dd>
              </div>
            </dl>
            {previewHref ? (
              <Link
                href={previewHref}
                className="inline-flex w-full items-center justify-center rounded-none border border-(--accent-soft) bg-(--accent-soft)/40 px-3 py-1.5 text-xs font-semibold text-(--accent-deep) transition hover:bg-(--accent) hover:text-white"
              >
                Preview {code} pack →
              </Link>
            ) : null}
            {run.error_message ? (
              <p className="text-xs text-(--danger-ink)">{run.error_message}</p>
            ) : null}
          </Card>
        );
      })}
    </div>
  );
}
