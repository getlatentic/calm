"use client";

import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";

import { InvestigationExperimentRow } from "../lib/experiments";

/** Map an experiment's run status to a badge tone. */
const statusVariant = (status: string): "success" | "warning" | "accent" | "outline" => {
  if (status === "succeeded") return "success";
  if (status === "running") return "warning";
  if (status === "failed") return "outline";
  return "accent";
};

/** A study's member experiments: school · subject · lesson, with run status + open link. */
export function InvestigationExperimentsTable({
  experiments,
}: {
  experiments: InvestigationExperimentRow[];
}) {
  if (experiments.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-(--line) bg-(--surface) p-6 text-center text-sm text-(--muted)">
        No experiments yet. Add one to this study to get started.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
        <thead className="text-(--muted)">
          <tr>
            <th className="px-3">Experiment</th>
            <th className="px-3">School · Subject</th>
            <th className="px-3">Lesson</th>
            <th className="px-3">Status</th>
            <th className="px-3">Action</th>
          </tr>
        </thead>
        <tbody>
          {experiments.map((experiment) => (
            <tr key={experiment.experiment_id} className="rounded-2xl bg-(--surface)">
              <td className="px-3 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-(--ink)">
                    {experiment.experiment_code}
                  </span>
                  {experiment.is_sandbox ? <Badge variant="outline">sandbox</Badge> : null}
                </div>
              </td>
              <td className="px-3 py-3 text-xs text-(--muted)">
                {[experiment.school_name, experiment.subject_name].filter(Boolean).join(" · ") ||
                  "—"}
              </td>
              <td className="px-3 py-3">
                <div className="text-(--ink)">{experiment.lesson_title ?? "—"}</div>
                {experiment.lesson_subtitle ? (
                  <div className="text-xs text-(--muted)">{experiment.lesson_subtitle}</div>
                ) : null}
              </td>
              <td className="px-3 py-3">
                <Badge variant={statusVariant(experiment.status)}>{experiment.status}</Badge>
              </td>
              <td className="px-3 py-3">
                <Link
                  className="rounded-none border border-(--line) px-3 py-1.5 text-xs font-semibold text-(--ink) transition hover:border-(--accent)"
                  href={`/research/experiments/${experiment.experiment_id}`}
                >
                  Open
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
