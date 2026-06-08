"use client";

import Link from "next/link";

import { ExperimentSummary, experimentTitle } from "../lib/experiments";

type ExperimentTableProps = {
  experiments: ExperimentSummary[];
  actionLabel?: string;
  openHref?: (experiment: ExperimentSummary) => string;
};

const toneClass = (status?: string | null) => {
  const value = (status ?? "").toLowerCase();
  if (value.includes("fail")) return "bg-(--danger-tint) text-(--danger-ink)";
  if (value.includes("run") || value.includes("queue")) return "bg-(--warning-tint) text-(--warning-ink)";
  if (value.includes("succeed") || value.includes("complete")) {
    return "bg-(--success-tint) text-(--success-ink)";
  }
  return "bg-(--sunken) text-(--ink-2)";
};

// Provenance of an experiment's ratings: synthetic = dry-run proxy only (not really
// evaluated); live = scored by expert raters; mixed = both (expert numbers reported).
const MODE_BADGE: Record<string, { label: string; className: string }> = {
  synthetic: { label: "Rehearsed", className: "bg-(--warning-tint) text-(--warning-ink)" },
  live: { label: "Evaluated", className: "bg-(--success-tint) text-(--success-ink)" },
  mixed: { label: "Evaluated + proxy", className: "bg-(--info-tint) text-(--info-ink)" },
};

const join = (parts: (string | null | undefined)[]) =>
  parts.map((p) => p?.trim()).filter(Boolean).join(" · ") || "—";

/** Renders the researcher experiment table with human-readable metadata. */
export function ExperimentTable({
  experiments,
  actionLabel = "Open",
  openHref,
}: ExperimentTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-y-3 text-left text-sm">
        <thead className="text-[color:var(--muted)]">
          <tr>
            <th className="px-4 py-2">Experiment</th>
            <th className="px-4 py-2">Workspace</th>
            <th className="px-4 py-2">Ready</th>
            <th className="px-4 py-2">Status</th>
            <th className="px-4 py-2">Action</th>
          </tr>
        </thead>
        <tbody>
          {experiments.map((experiment) => (
            <tr
              key={experiment.experiment_id}
              className="rounded-2xl bg-(--surface)"
            >
              <td className="px-4 py-4 align-top">
                <div className="line-clamp-2 max-w-[18rem] font-semibold text-[color:var(--ink)]">
                  {experimentTitle(experiment)}
                </div>
                {experiment.evaluation_mode && MODE_BADGE[experiment.evaluation_mode] ? (
                  <span
                    className={`mt-1 inline-block rounded-none px-2 py-0.5 text-[10px] font-semibold ${
                      MODE_BADGE[experiment.evaluation_mode].className
                    }`}
                  >
                    {MODE_BADGE[experiment.evaluation_mode].label}
                  </span>
                ) : null}
              </td>
              <td className="px-4 py-4 align-top text-[color:var(--muted)]">
                <div className="text-[color:var(--ink)]">{experiment.school_name ?? "—"}</div>
                <div className="text-xs">
                  {join([experiment.grade_level, experiment.subject_name, experiment.term])}
                </div>
              </td>
              <td className="px-4 py-4 align-top">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-none bg-(--sunken) px-3 py-1 text-xs font-semibold text-(--ink-2)">
                    H1 {experiment.readiness.h1_ready ? "ready" : "blocked"}
                  </span>
                  <span className="rounded-none bg-(--sunken) px-3 py-1 text-xs font-semibold text-(--ink-2)">
                    H2 {experiment.readiness.h2_ready ? "ready" : "blocked"}
                  </span>
                </div>
              </td>
              <td className="px-4 py-4">
                <span
                  className={`rounded-none px-3 py-1 text-xs font-semibold ${toneClass(
                    experiment.status
                  )}`}
                >
                  {experiment.status ?? "created"}
                </span>
              </td>
              <td className="px-4 py-4">
                <Link
                  className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
                  href={
                    openHref
                      ? openHref(experiment)
                      : `/research/experiments/${experiment.experiment_id}`
                  }
                >
                  {actionLabel}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
