"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentConditionRun } from "../lib/experiments";

type ExperimentConditionGridProps = {
  runs: ExperimentConditionRun[];
  /** Used to build per-pack preview drill-in links (e.g. `/research/experiments/{id}/c0`). */
  experimentBaseHref: string;
  /** Research-admin retry of one FAILED condition. Omit to hide retry (e.g. teacher view). */
  onRetry?: (conditionCode: string) => void;
  /** The condition currently retrying (its button shows a spinner/disabled). */
  retryingCode?: string | null;
  /** Export one pack's PDF. Omit to hide per-pack export. */
  onExportPack?: (artefactId: string) => void;
  /** The artefact currently exporting (its button shows a spinner/disabled). */
  exportingArtefactId?: string | null;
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

/** Short id (`AT-xxxxxx…xxxx`), kept on one line; full id on hover via `title`. */
function shortId(id: string | null | undefined): string {
  if (!id) return "—";
  if (id.length <= 13) return id;
  return `${id.slice(0, 7)}…${id.slice(-4)}`;
}

/**
 * One card per condition run (C0–C4), in a single full-width responsive row.
 * Shows status + the produced pack's id (truncated, never wrapping) + a
 * drill-in to the read-only pack preview for previewable conditions.
 */
export function ExperimentConditionGrid({
  runs,
  experimentBaseHref,
  onRetry,
  retryingCode,
  onExportPack,
  exportingArtefactId,
}: ExperimentConditionGridProps) {
  if (runs.length === 0) {
    return (
      <Card padding="lg">
        <p className="text-sm text-[color:var(--muted)]">
          No condition runs yet — generate C0–C4 to populate this.
        </p>
      </Card>
    );
  }

  // One card per condition code — keep the most recent run for each (a re-run or
  // retry can leave more than one run per code; the latest is the current state).
  const byCode = new Map<string, ExperimentConditionRun>();
  for (const run of runs) byCode.set(run.condition_code, run);
  const uniqueRuns = [...byCode.values()];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {uniqueRuns.map((run) => {
        const code = run.condition_code;
        const isFailed = run.status.toLowerCase().includes("fail");
        // C4 is not a generated pack — it's C3 put to the teacher to review/approve.
        // Badge it as the gate (neutral), not a green "succeeded" generation.
        const isC4 = code.toUpperCase() === "C4";
        const previewHref = PREVIEWABLE.has(code.toUpperCase())
          ? `${experimentBaseHref}/${code.toLowerCase()}`
          : null;
        return (
          <Card key={run.condition_run_id} padding="md" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-semibold tracking-tight text-[color:var(--ink)]">
                {code}
              </span>
              <span
                className={`shrink-0 rounded-none px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${isC4 && !isFailed ? "bg-(--warning-tint) text-(--warning-ink)" : toneClass(run.status)}`}
              >
                {isC4 && !isFailed ? "Teacher gate" : run.status}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
                Pack
              </p>
              <p
                className="truncate font-mono text-xs text-[color:var(--ink-2)]"
                title={run.artefact_id ?? undefined}
              >
                {shortId(run.artefact_id)}
              </p>
            </div>
            {isFailed && onRetry ? (
              <button
                type="button"
                onClick={() => onRetry(code)}
                disabled={retryingCode === code}
                className="mt-auto inline-flex items-center justify-center rounded-none border border-(--danger-ink)/40 bg-(--danger-tint) px-2.5 py-1.5 text-xs font-semibold text-(--danger-ink) transition hover:bg-(--danger-ink) hover:text-white disabled:opacity-60"
              >
                {retryingCode === code ? "Retrying…" : `Retry ${code}`}
              </button>
            ) : previewHref ? (
              <Link
                href={previewHref}
                className="mt-auto inline-flex items-center justify-center rounded-none border border-(--accent-soft) bg-(--accent-soft)/40 px-2.5 py-1.5 text-xs font-semibold text-(--accent-deep) transition hover:bg-(--accent) hover:text-white"
              >
                Preview {code} →
              </Link>
            ) : (
              <span className="mt-auto text-[11px] italic text-[color:var(--muted)]">
                Teacher-gated · review on Results
              </span>
            )}
            {onExportPack && run.artefact_id && !isFailed ? (
              <button
                type="button"
                onClick={() => onExportPack(run.artefact_id as string)}
                disabled={exportingArtefactId === run.artefact_id}
                className="text-[11px] text-(--muted) underline hover:text-(--ink) disabled:opacity-60"
              >
                {exportingArtefactId === run.artefact_id ? "Exporting…" : "Export PDF"}
              </button>
            ) : null}
            {run.error_message ? (
              <p className="text-[11px] text-(--danger-ink)">{run.error_message}</p>
            ) : null}
          </Card>
        );
      })}
    </div>
  );
}
