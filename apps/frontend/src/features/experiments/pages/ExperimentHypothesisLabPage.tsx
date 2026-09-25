import { Link } from "@/shared/router";
import { useMemo } from "react";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentConditionGrid } from "../components/ExperimentConditionGrid";
import { ExperimentExecutionHistory } from "../components/ExperimentExecutionHistory";
import { ExperimentFocalLearnerPicker } from "../components/ExperimentFocalLearnerPicker";
import { ExperimentGenerationPanel } from "../components/ExperimentGenerationPanel";
import { ExperimentPlanGate } from "../components/ExperimentPlanGate";
import { ExperimentPacketTable } from "../components/ExperimentPacketTable";
import { H2LearnerTable } from "../components/H2LearnerTable";
import { StudyDraws } from "../components/StudyDraws";
import {
  useExperiment,
  useExportExperimentPackets,
  useLaunchExperimentExecution,
  useRetryExperimentCondition,
  useUpdateExperimentFocalLearners,
} from "../hooks/useExperiments";
import { useDownloadPackPdf } from "../hooks/useDownloadLessonPlanPdf";
import { useSyntheticProgress } from "../hooks/useSyntheticProgress";
import { Hypothesis } from "../lib/experiments";
import { studyDraws, studyRunOf } from "../lib/studyRecord";

type ExperimentHypothesisLabPageProps = {
  experimentId: string;
  hypothesis: Hypothesis;
};

/**
 * One researcher lab lane (H1 or H2). Reframed around the *generation flow*:
 * one canonical generation (latest attempt), its teacher-gate state, and the
 * produced condition packs — not a repeatable "launch" button that piles up
 * attempts. Prior attempts are demoted to a collapsed history.
 */
export function ExperimentHypothesisLabPage({
  experimentId,
  hypothesis,
}: ExperimentHypothesisLabPageProps) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;

  // Latest-first so [0] is the canonical "current" generation, deterministically.
  const executions = useMemo(
    () =>
      (experiment?.executions ?? [])
        .filter((item) => item.hypothesis === hypothesis)
        .slice()
        .sort((a, b) => (b.attempt_number ?? 0) - (a.attempt_number ?? 0)),
    [experiment?.executions, hypothesis],
  );
  const latest = executions[0] ?? null;

  // Conditions that failed with NO succeeded run for the same code — drives the
  // partial-vs-full failure messaging on the panel (a partial run is recovered
  // per condition, not by re-running the whole set). Computed before any early
  // return so the hook order stays stable.
  const failedConditions = useMemo(() => {
    const succeeded = new Set<string>();
    const failed = new Set<string>();
    for (const run of latest?.condition_runs ?? []) {
      if (/succeed|complete|done/i.test(run.status)) succeeded.add(run.condition_code);
      else if (run.status.toLowerCase().includes("fail")) failed.add(run.condition_code);
    }
    return [...failed].filter((code) => !succeeded.has(code)).sort();
  }, [latest?.condition_runs]);

  const launchMutation = useLaunchExperimentExecution(experimentId);
  const exportMutation = useExportExperimentPackets(latest?.execution_id ?? null);
  const retryMutation = useRetryExperimentCondition(experimentId);
  const packDownload = useDownloadPackPdf();
  // Live per-condition generation progress over the websocket (the same stream
  // the Live tab uses); also auto-refreshes the experiment when generation ends.
  const liveProgress = useSyntheticProgress(experimentId).generation;
  const focalMutation = useUpdateExperimentFocalLearners(experimentId);
  const selectedFocalLearnerIds = useMemo(
    () => (experiment?.selected_focal_learners ?? []).map((item) => item.learner_id),
    [experiment?.selected_focal_learners],
  );

  if (experimentQuery.isLoading) {
    return (
      <main className="w-full py-8">
        <p className="text-sm text-[color:var(--muted)]">Loading {hypothesis} lab…</p>
      </main>
    );
  }

  if (experimentQuery.isError || !experiment) {
    return (
      <main className="w-full py-8">
        <Card padding="lg">
          <h1 className="text-2xl font-semibold text-[color:var(--ink)]">Experiment not found</h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            We could not load the requested {hypothesis} lab.
          </p>
          <Link
            className="mt-4 inline-flex text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
            href="/research"
          >
            Back to research
          </Link>
        </Card>
      </main>
    );
  }

  const baseHref = `/research/experiments/${experiment.experiment_id}`;
  const conditionRuns = latest?.condition_runs ?? [];
  const packets = latest?.packets ?? [];
  // The experiment's own plan must be authored + frozen by the teacher before H1
  // can generate. H2 always follows a frozen plan, so its gate is implicitly met.
  const planFrozen = Boolean(experiment.plan_version_id && experiment.baseline_approved_by);
  // An ended experiment's lesson is concluded: its record is read, never regenerated.
  const concluded = experiment.lifecycle_status === "ended";
  const draws = hypothesis === "H1" ? studyDraws(executions) : null;
  const fromTheStudy = (experiment.executions ?? []).some((item) => studyRunOf(item) !== null);

  const generate = () => {
    void launchMutation.mutateAsync({ hypothesis });
  };

  return (
    <div className="flex w-full flex-col gap-4 py-2">
      {/* Compact context strip. */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-(--line) pb-2 text-xs text-(--muted)">
        <span className="font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          {hypothesis} lab
        </span>
        <span className="max-w-[48ch] truncate text-right">
          {hypothesis === "H1"
            ? "Curriculum alignment — C0–C3 conditions vs the approved baseline; C4 is the teacher-gated class-level pack."
            : "Personalisation — P0 base vs P1 personalised, per focal learner."}
        </span>
      </div>

      {concluded ? (
        <div className="space-y-2 border border-(--line) bg-(--surface) px-4 py-3 text-sm text-(--ink-2)">
          <p>
            This experiment has ended. Its lesson is concluded, so what it generated can be read
            and nothing is generated again.
          </p>
          {hypothesis === "H2" && !latest ? (
            <p className="font-semibold text-(--ink)">
              {fromTheStudy
                ? "The study's Part 2 did not include this lesson, so it has no learner revision notes to compare."
                : "H2 was not run for this lesson before it ended, so it has no learner revision notes."}
            </p>
          ) : null}
        </div>
      ) : hypothesis === "H1" && !planFrozen ? (
        <ExperimentPlanGate
          experimentId={experiment.experiment_id}
          planVersionId={experiment.plan_version_id}
          baselineApprovedBy={experiment.baseline_approved_by}
        />
      ) : (
        <ExperimentGenerationPanel
          hypothesis={hypothesis}
          readiness={experiment.readiness}
          latest={latest}
          baseHref={baseHref}
          isGenerating={launchMutation.isPending}
          isExporting={exportMutation.isPending}
          liveProgress={liveProgress}
          failedConditions={failedConditions}
          onGenerate={generate}
          onExport={() => exportMutation.mutate()}
        />
      )}

      {hypothesis === "H2" && !concluded ? (
        <ExperimentFocalLearnerPicker
          candidates={experiment.focal_learner_candidates ?? []}
          isSaving={focalMutation.isPending}
          onSave={(learnerIds) => focalMutation.mutateAsync(learnerIds).then(() => undefined)}
          selectedLearnerIds={selectedFocalLearnerIds}
        />
      ) : null}

      {hypothesis === "H2" && latest ? (
        <H2LearnerTable
          focalCases={latest.focal_cases ?? []}
          runs={conditionRuns}
          experimentBaseHref={baseHref}
        />
      ) : null}

      {/* H1's condition packs — full width, no wasted column. */}
      {draws ? (
        <StudyDraws
          draws={draws}
          experimentBaseHref={baseHref}
          onExportPack={(artefactId) => packDownload.mutate(artefactId)}
          exportingArtefactId={packDownload.isPending ? packDownload.variables : null}
        />
      ) : hypothesis === "H1" && conditionRuns.length > 0 ? (
        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-(--muted)">
            Conditions — C0–C3 packs + C4 teacher gate
          </p>
          <ExperimentConditionGrid
            runs={conditionRuns}
            experimentBaseHref={baseHref}
            onRetry={(code) => retryMutation.mutate(code)}
            retryingCode={retryMutation.isPending ? retryMutation.variables : null}
            onExportPack={(artefactId) => packDownload.mutate(artefactId)}
            exportingArtefactId={packDownload.isPending ? packDownload.variables : null}
          />
        </section>
      ) : null}

      {packets.length > 0 ? (
        <Card padding="lg" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
              {hypothesis} evaluation packets
            </p>
            <span className="text-sm text-[color:var(--muted)]">{packets.length} packets</span>
          </div>
          <ExperimentPacketTable packets={packets} experimentBaseHref={baseHref} />
        </Card>
      ) : null}

      {/* Prior attempts demoted to a collapsed disclosure (not a prominent list). */}
      {executions.length > 1 && !draws ? (
        <details className="rounded-none border border-dashed border-(--line) px-4 py-2 text-sm">
          <summary className="cursor-pointer font-semibold text-(--ink)">
            Previous attempts ({executions.length - 1})
          </summary>
          <p className="mt-1 mb-2 text-xs text-(--muted)">
            Only the latest attempt is used for results. Older attempts are kept for provenance.
          </p>
          <ExperimentExecutionHistory
            executions={executions.slice(1)}
            onSelect={() => undefined}
            selectedExecutionId={null}
            title="Older attempts"
          />
        </details>
      ) : null}
    </div>
  );
}
