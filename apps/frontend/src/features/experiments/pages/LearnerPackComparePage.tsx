import { Link } from "@/shared/router";
import { useQuery } from "@tanstack/react-query";

import { Card } from "@/shared/components/ui/Card";
import { LearnerClassworkCard } from "@/features/study-classwork/LearnerClassworkCard";
import { StudyRatingsPanel } from "@/features/study-ratings/StudyRatingsPanel";

import { JourneyPack } from "../components/JourneyPack";
import { useExperiment } from "../hooks/useExperiments";
import { getReviewPackManifest } from "../lib/api";
import { ExperimentConditionRun } from "../lib/experiments";
import { objectiveStates } from "../lib/learnerState";

function Pack({ label, run }: { label: string; run: ExperimentConditionRun | undefined }) {
  const artefactId = run?.artefact_id ?? null;
  const manifest = useQuery({
    queryKey: ["pack-manifest", artefactId],
    queryFn: () => getReviewPackManifest(artefactId as string),
    enabled: Boolean(artefactId),
  });
  return (
    <Card padding="lg" className="min-w-0 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          {label}
        </p>
        {artefactId ? <p className="font-mono text-xs text-(--muted)">{artefactId}</p> : null}
      </div>
      {!artefactId ? (
        <p className="text-sm text-(--muted)">Not generated.</p>
      ) : manifest.isLoading ? (
        <p className="text-sm text-(--muted)">Loading…</p>
      ) : manifest.isError || !manifest.data ? (
        <p className="text-sm text-(--danger-ink)">Couldn&apos;t load this revision note.</p>
      ) : (
        <JourneyPack manifest={manifest.data} />
      )}
    </Card>
  );
}

/**
 * One focal learner's two revision notes side by side, read only: the class note (P0) and
 * the note personalised to them (P1), with how they stood on each objective and what the
 * raters judged when comparing the two.
 */
export function LearnerPackComparePage({
  experimentId,
  learnerId,
}: {
  experimentId: string;
  learnerId: string;
}) {
  const experimentQuery = useExperiment(experimentId);
  const execution = (experimentQuery.data?.executions ?? [])
    .filter((item) => item.hypothesis === "H2")
    .sort((a, b) => (b.attempt_number ?? 0) - (a.attempt_number ?? 0))[0];
  const focalCase = execution?.focal_cases?.find((item) => item.learner_id === learnerId);
  const runs = (execution?.condition_runs ?? []).filter((run) => run.learner_id === learnerId);
  const p0 = runs.find((run) => run.condition_code === "P0");
  const p1 = runs.find((run) => run.condition_code === "P1");
  const states = objectiveStates(focalCase?.learner_state_snapshot);

  if (experimentQuery.isLoading) {
    return <p className="py-4 text-sm text-(--muted)">Loading…</p>;
  }
  if (!execution || !focalCase) {
    return (
      <Card padding="lg" className="space-y-2">
        <p className="text-sm text-(--muted)">This learner is not a focal learner of this experiment.</p>
        <Link
          href={`/research/experiments/${experimentId}/h2`}
          className="text-sm font-semibold text-(--accent-deep) hover:underline"
        >
          ← Back to H2
        </Link>
      </Card>
    );
  }

  return (
    <main className="flex w-full flex-col gap-4 py-2">
      <div className="space-y-1 border-b border-(--line) pb-2">
        <Link
          href={`/research/experiments/${experimentId}/h2`}
          className="text-xs font-semibold text-(--accent-deep) hover:underline"
        >
          ← Back to H2
        </Link>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
          P0 vs P1 · read only
        </p>
        <h1 className="text-lg font-semibold text-(--ink)">
          {focalCase.learner_name ?? focalCase.learner_id} · {focalCase.focal_type}
        </h1>
      </div>

      <Card padding="lg" className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
          How they stood on each objective
        </p>
        {states.length === 0 ? (
          <p className="text-sm text-(--muted)">No learner state was recorded.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-(--muted)">
              <tr>
                <th className="py-1 pr-3">Objective</th>
                <th className="py-1 pr-3">Band</th>
                <th className="py-1 pr-3">Evidence</th>
                <th className="py-1">Misconception</th>
              </tr>
            </thead>
            <tbody>
              {states.map((state) => (
                <tr key={state.objectiveId} className="border-t border-(--line) align-top">
                  <td className="py-1 pr-3 font-mono text-xs">{state.objectiveId}</td>
                  <td className="py-1 pr-3 font-semibold">{state.band ?? "—"}</td>
                  <td className="py-1 pr-3 text-(--ink-2)">{state.mastery ?? "—"}</td>
                  <td className="py-1 text-(--ink-2)">{state.misconception ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <LearnerClassworkCard
        planVersionId={experimentQuery.data?.plan_version_id ?? null}
        studentId={learnerId}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Pack label="P0 · the class revision note" run={p0} />
        <Pack label="P1 · personalised to this learner" run={p1} />
      </div>

      {p1?.artefact_id ? <StudyRatingsPanel noteId={p1.artefact_id} noteLabel="P1" /> : null}
    </main>
  );
}
