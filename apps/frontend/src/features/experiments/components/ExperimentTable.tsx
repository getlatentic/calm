"use client";

import Link from "next/link";

import {
  ExperimentSummary,
  experimentSubtitle,
  experimentTitle,
} from "../lib/experiments";

type ExperimentTableProps = {
  experiments: ExperimentSummary[];
  actionLabel?: string;
  openHref?: (experiment: ExperimentSummary) => string;
};

const toneClass = (status?: string | null) => {
  const value = (status ?? "").toLowerCase();
  if (value.includes("fail")) return "bg-rose-100 text-rose-700";
  if (value.includes("run") || value.includes("queue")) return "bg-amber-100 text-amber-800";
  if (value.includes("succeed") || value.includes("complete")) {
    return "bg-emerald-100 text-emerald-700";
  }
  return "bg-slate-100 text-slate-700";
};

const MODE_BADGE: Record<string, { label: string; className: string }> = {
  synthetic: { label: "Synthetic", className: "bg-amber-100 text-amber-800" },
  live: { label: "Live", className: "bg-emerald-100 text-emerald-700" },
  mixed: { label: "Synthetic + live", className: "bg-indigo-100 text-indigo-700" },
};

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
            <th className="px-4 py-2">Baseline</th>
            <th className="px-4 py-2">Ready</th>
            <th className="px-4 py-2">Status</th>
            <th className="px-4 py-2">Action</th>
          </tr>
        </thead>
        <tbody>
          {experiments.map((experiment) => (
            <tr
              key={experiment.experiment_id}
              className="rounded-2xl bg-white/90 shadow-[0_10px_24px_rgba(18,16,22,0.05)]"
            >
              <td className="px-4 py-4">
                <div className="font-semibold text-[color:var(--ink)]">
                  {experimentTitle(experiment)}
                </div>
                <div className="text-xs text-[color:var(--muted)]">
                  {experiment.experiment_code}
                </div>
                <div className="mt-1">
                  {experiment.evaluation_mode && MODE_BADGE[experiment.evaluation_mode] ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        MODE_BADGE[experiment.evaluation_mode].className
                      }`}
                    >
                      {MODE_BADGE[experiment.evaluation_mode].label}
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium text-[color:var(--muted)]">
                      Not evaluated yet
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xs text-[color:var(--muted)]">
                  {experimentSubtitle(experiment)}
                </div>
              </td>
              <td className="px-4 py-4 text-[color:var(--muted)]">
                <div>{experiment.workspace_name ?? "—"}</div>
                <div className="text-xs">
                  {experiment.term ? `${experiment.term} · ${experiment.academic_year}` : "—"}
                </div>
              </td>
              <td className="px-4 py-4 text-[color:var(--muted)]">
                <div>{experiment.baseline_version_label ?? "—"}</div>
                <div className="text-xs">
                  {experiment.diagnostic_count}/{experiment.learner_count} learner evidence
                </div>
              </td>
              <td className="px-4 py-4">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    H1 {experiment.readiness.h1_ready ? "ready" : "blocked"}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    H2 {experiment.readiness.h2_ready ? "ready" : "blocked"}
                  </span>
                </div>
              </td>
              <td className="px-4 py-4">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${toneClass(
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
