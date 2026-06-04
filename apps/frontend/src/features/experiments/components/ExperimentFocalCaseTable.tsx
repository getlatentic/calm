"use client";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentFocalCase } from "../lib/experiments";

type ExperimentFocalCaseTableProps = {
  focalCases: ExperimentFocalCase[];
};

export function ExperimentFocalCaseTable({ focalCases }: ExperimentFocalCaseTableProps) {
  if (focalCases.length === 0) {
    return (
      <Card padding="lg">
        <p className="text-sm text-[color:var(--muted)]">
          No focal cases were selected for this execution.
        </p>
      </Card>
    );
  }

  return (
    <Card padding="lg">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
            H2 focal cases
          </p>
          <h3 className="text-lg font-semibold text-[color:var(--ink)]">
            Learner selection and state snapshots
          </h3>
        </div>
        <span className="text-sm text-[color:var(--muted)]">{focalCases.length} cases</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
          <thead className="text-[color:var(--muted)]">
            <tr>
              <th className="px-3 py-2">Learner</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Selection</th>
              <th className="px-3 py-2">State</th>
            </tr>
          </thead>
          <tbody>
            {focalCases.map((focalCase) => (
              <tr key={focalCase.focal_case_id} className="rounded-2xl bg-(--surface)">
                <td className="px-3 py-3 font-medium text-[color:var(--ink)]">
                  <div>{focalCase.learner_name ?? focalCase.learner_id}</div>
                  <div className="text-xs text-[color:var(--muted)]">
                    {focalCase.learner_id}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <span className="rounded-none bg-[color:var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[color:var(--accent-deep)]">
                    {focalCase.focal_type}
                  </span>
                </td>
                <td className="px-3 py-3 text-[color:var(--muted)]">
                  {focalCase.selection_metadata
                    ? JSON.stringify(focalCase.selection_metadata)
                    : "—"}
                </td>
                <td className="px-3 py-3 text-[color:var(--muted)]">
                  {focalCase.learner_state_snapshot
                    ? JSON.stringify(focalCase.learner_state_snapshot)
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

