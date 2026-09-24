import { Link } from "@/shared/router";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentConditionRun, ExperimentFocalCase } from "../lib/experiments";
import { objectiveStates } from "../lib/learnerState";

const succeeded = (run: ExperimentConditionRun | undefined) =>
  Boolean(run && run.artefact_id && /succeed|complete|done/i.test(run.status));

function RunCell({ run }: { run: ExperimentConditionRun | undefined }) {
  if (!run) return <span className="text-(--muted)">—</span>;
  return (
    <span
      className={succeeded(run) ? "text-(--ink-2)" : "text-(--danger-ink)"}
      title={run.artefact_id ?? undefined}
    >
      {run.status}
    </span>
  );
}

/**
 * H2, one row per focal learner: how they stood on each objective, whether both of their
 * revision notes were made, and a way to read the two side by side.
 */
export function H2LearnerTable({
  focalCases,
  runs,
  experimentBaseHref,
}: {
  focalCases: ExperimentFocalCase[];
  runs: ExperimentConditionRun[];
  experimentBaseHref: string;
}) {
  if (focalCases.length === 0) {
    return (
      <Card padding="lg">
        <p className="text-sm text-(--muted)">No focal learners were chosen for this generation.</p>
      </Card>
    );
  }
  const runFor = (learnerId: string, code: string) =>
    runs.find((run) => run.learner_id === learnerId && run.condition_code === code);

  return (
    <Card padding="lg" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
          Focal learners — P0 base vs P1 personalised
        </p>
        <span className="text-sm text-(--muted)">{focalCases.length} learners</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-(--muted)">
            <tr>
              <th className="py-2 pr-3">Learner</th>
              <th className="py-2 pr-3">Case</th>
              <th className="py-2 pr-3">Bands by objective</th>
              <th className="py-2 pr-3">P0</th>
              <th className="py-2 pr-3">P1</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {focalCases.map((focalCase) => {
              const p0 = runFor(focalCase.learner_id, "P0");
              const p1 = runFor(focalCase.learner_id, "P1");
              const bands = objectiveStates(focalCase.learner_state_snapshot)
                .map((state) => state.band ?? "—")
                .join(" · ");
              return (
                <tr key={focalCase.focal_case_id} className="border-t border-(--line) align-top">
                  <td className="py-2 pr-3">
                    {focalCase.learner_name ? (
                      <div className="font-medium text-(--ink)">{focalCase.learner_name}</div>
                    ) : null}
                    <div className="font-mono text-xs text-(--muted)">{focalCase.learner_id}</div>
                  </td>
                  <td className="py-2 pr-3">{focalCase.focal_type}</td>
                  <td className="py-2 pr-3 text-(--ink-2)">{bands || "—"}</td>
                  <td className="py-2 pr-3">
                    <RunCell run={p0} />
                  </td>
                  <td className="py-2 pr-3">
                    <RunCell run={p1} />
                  </td>
                  <td className="py-2 text-right">
                    {succeeded(p0) && succeeded(p1) ? (
                      <Link
                        href={`${experimentBaseHref}/h2/learners/${encodeURIComponent(focalCase.learner_id)}`}
                        className="text-xs font-semibold text-(--accent-deep) hover:underline"
                      >
                        Compare P0 and P1 →
                      </Link>
                    ) : null}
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
