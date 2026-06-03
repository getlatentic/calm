"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentConditionGrid } from "../components/ExperimentConditionGrid";
import { ExperimentCurrentExecutionCard } from "../components/ExperimentCurrentExecutionCard";
import { ExperimentDetailSummary } from "../components/ExperimentDetailSummary";
import { ExperimentExecutionHistory } from "../components/ExperimentExecutionHistory";
import { ExperimentFocalCaseTable } from "../components/ExperimentFocalCaseTable";
import { ExperimentFocalLearnerPicker } from "../components/ExperimentFocalLearnerPicker";
import { ExperimentHypothesisLaunchCard } from "../components/ExperimentHypothesisLaunchCard";
import { ExperimentPacketTable } from "../components/ExperimentPacketTable";
import {
  useExperiment,
  useExperimentExecution,
  useExportExperimentPackets,
  useLaunchExperimentExecution,
  useUpdateExperimentFocalLearners,
} from "../hooks/useExperiments";
import { Hypothesis } from "../lib/experiments";

type ExperimentHypothesisLabPageProps = {
  experimentId: string;
  hypothesis: Hypothesis;
};

/** Renders one researcher lab lane at a time so H1 and H2 stay conceptually separate. */
export function ExperimentHypothesisLabPage({
  experimentId,
  hypothesis,
}: ExperimentHypothesisLabPageProps) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;
  const executions = useMemo(
    () => (experiment?.executions ?? []).filter((item) => item.hypothesis === hypothesis),
    [experiment?.executions, hypothesis]
  );
  const [selectedExecutionId, setSelectedExecutionId] = useState<string | null>(null);
  const selectedExecutionQuery = useExperimentExecution(selectedExecutionId);
  const selectedExecution =
    selectedExecutionQuery.data ??
    executions.find((item) => item.execution_id === selectedExecutionId) ??
    null;
  const launchMutation = useLaunchExperimentExecution(experimentId);
  const exportMutation = useExportExperimentPackets(selectedExecutionId);
  const focalMutation = useUpdateExperimentFocalLearners(experimentId);
  const selectedFocalLearnerIds = useMemo(
    () => (experiment?.selected_focal_learners ?? []).map((item) => item.learner_id),
    [experiment?.selected_focal_learners]
  );

  useEffect(() => {
    if (!selectedExecutionId && executions.length > 0) {
      setSelectedExecutionId(executions[0].execution_id);
    }
  }, [executions, selectedExecutionId]);

  if (experimentQuery.isLoading) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <p className="text-sm text-[color:var(--muted)]">Loading {hypothesis} lab…</p>
      </main>
    );
  }

  if (experimentQuery.isError || !experiment) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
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

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <ExperimentDetailSummary
        experiment={experiment}
        executionCount={experiment.executions?.length ?? 0}
      />

      <Card variant="glass" padding="lg" className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          {hypothesis} lab
        </p>
        <h2 className="text-lg font-semibold text-[color:var(--ink)]">
          {hypothesis === "H1"
            ? "Measure curriculum alignment from the approved baseline."
            : "Measure personalization quality from learner evidence and focal cases."}
        </h2>
        <p className="text-sm text-[color:var(--muted)]">
          {hypothesis === "H1"
            ? "This page only shows H1 executions, the C0–C4 condition set, and H1 packet exports."
            : "This page only shows H2 preparation, P0/P1 executions, focal learners, and H2 packet exports."}
        </p>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <ExperimentHypothesisLaunchCard
          hypothesis={hypothesis}
          isLaunching={launchMutation.isPending}
          onLaunch={async (payload) => {
            const execution = await launchMutation.mutateAsync(payload);
            setSelectedExecutionId(execution.execution_id);
          }}
          readiness={experiment.readiness}
          selectedFocalLearnerCount={selectedFocalLearnerIds.length}
        />
        <ExperimentCurrentExecutionCard
          execution={selectedExecution}
          isExporting={exportMutation.isPending}
          onExport={() => exportMutation.mutate()}
          refreshHref={`/research/${hypothesis.toLowerCase()}/${experiment.experiment_id}`}
        />
      </div>

      {hypothesis === "H2" && (
        <ExperimentFocalLearnerPicker
          candidates={experiment.focal_learner_candidates ?? []}
          isSaving={focalMutation.isPending}
          onSave={(learnerIds) => focalMutation.mutateAsync(learnerIds).then(() => undefined)}
          selectedLearnerIds={selectedFocalLearnerIds}
        />
      )}

      <ExperimentExecutionHistory
        backHref={`/research/${hypothesis.toLowerCase()}`}
        executions={executions}
        onSelect={setSelectedExecutionId}
        selectedExecutionId={selectedExecutionId}
        title={`Previous ${hypothesis} executions`}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <ExperimentConditionGrid runs={selectedExecution?.condition_runs ?? []} />
        {hypothesis === "H2" ? (
          <ExperimentFocalCaseTable focalCases={selectedExecution?.focal_cases ?? []} />
        ) : (
          <Card padding="lg">
            <p className="text-sm text-[color:var(--muted)]">
              H1 does not use focal-case selection. Use the packet table below to review blinded
              baseline exports instead.
            </p>
          </Card>
        )}
      </div>

      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
              Evaluation packets
            </p>
            <h3 className="text-lg font-semibold text-[color:var(--ink)]">
              {hypothesis} packet exports
            </h3>
          </div>
          <span className="text-sm text-[color:var(--muted)]">
            {selectedExecution?.packets?.length ?? 0} packets
          </span>
        </div>
        <ExperimentPacketTable packets={selectedExecution?.packets ?? []} />
      </Card>
    </main>
  );
}
