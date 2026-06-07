"use client";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentFocalCase } from "../lib/experiments";

type ExperimentFocalCaseTableProps = {
  focalCases: ExperimentFocalCase[];
};

/**
 * Pull the headline facts out of the learner-state snapshot — band, top
 * objective hit/miss — without surfacing the full nested blob. If nothing
 * recognisable is in there, the cell stays blank rather than printing JSON.
 */
function readState(snapshot: Record<string, unknown> | null | undefined): {
  band: string | null;
  objectiveCount: number | null;
} {
  if (!snapshot || typeof snapshot !== "object") {
    return { band: null, objectiveCount: null };
  }
  const band = typeof snapshot.band === "string" ? snapshot.band : null;
  const objectives = Array.isArray(snapshot.per_objective)
    ? (snapshot.per_objective as unknown[]).length
    : null;
  return { band, objectiveCount: objectives };
}

/**
 * Pull selection provenance — what picked this learner for the focal slot
 * (e.g. ``selected_focal_learners`` vs ``auto_extreme_band``).
 */
function readSelectionSource(
  selection: Record<string, unknown> | null | undefined,
): string | null {
  if (!selection || typeof selection !== "object") return null;
  return typeof selection.source === "string" ? selection.source : null;
}

/**
 * H2 focal-case roster.
 *
 * Previously the "Selection" and "State" columns dumped the raw nested JSON
 * for each learner, which the researcher couldn't read at a glance. This
 * version surfaces just the headline facts (selection source, learner state
 * band, number of objectives) as chips; the full payload remains
 * inspectable via the row's `title` tooltip if a researcher needs it.
 */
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
              <th className="px-3 py-2">Picked by</th>
              <th className="px-3 py-2">State</th>
            </tr>
          </thead>
          <tbody>
            {focalCases.map((focalCase) => {
              const state = readState(focalCase.learner_state_snapshot);
              const selectionSource = readSelectionSource(focalCase.selection_metadata);
              const stateTitle = focalCase.learner_state_snapshot
                ? JSON.stringify(focalCase.learner_state_snapshot, null, 2)
                : undefined;
              const selectionTitle = focalCase.selection_metadata
                ? JSON.stringify(focalCase.selection_metadata, null, 2)
                : undefined;
              return (
                <tr key={focalCase.focal_case_id} className="bg-(--surface)">
                  <td className="px-3 py-3 font-medium text-[color:var(--ink)]">
                    <div>{focalCase.learner_name ?? focalCase.learner_id}</div>
                    <div
                      className="font-mono text-xs text-[color:var(--muted)]"
                      title={focalCase.learner_id}
                    >
                      {focalCase.learner_id}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-none bg-[color:var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[color:var(--accent-deep)]">
                      {focalCase.focal_type}
                    </span>
                  </td>
                  <td className="px-3 py-3" title={selectionTitle}>
                    {selectionSource ? (
                      <span className="rounded-none border border-(--line) px-2.5 py-1 text-xs text-[color:var(--ink-2)]">
                        {selectionSource}
                      </span>
                    ) : (
                      <span className="text-[color:var(--muted)]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3" title={stateTitle}>
                    <div className="flex flex-wrap gap-1.5">
                      {state.band ? (
                        <span className="rounded-none bg-(--sunken) px-2.5 py-1 text-xs font-semibold text-[color:var(--ink-2)]">
                          band {state.band}
                        </span>
                      ) : null}
                      {state.objectiveCount != null ? (
                        <span className="text-xs text-[color:var(--muted)]">
                          {state.objectiveCount} objective
                          {state.objectiveCount === 1 ? "" : "s"}
                        </span>
                      ) : null}
                      {!state.band && state.objectiveCount == null ? (
                        <span className="text-[color:var(--muted)]">—</span>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
