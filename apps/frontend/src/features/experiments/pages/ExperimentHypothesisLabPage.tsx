"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentConditionGrid } from "../components/ExperimentConditionGrid";
import { ExperimentCurrentExecutionCard } from "../components/ExperimentCurrentExecutionCard";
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

  // Counts for the compact header strip — match the Overview's language so a
  // researcher reading both pages doesn't context-switch.
  const conditionCount = selectedExecution?.condition_runs?.length ?? 0;
  const packetCount = selectedExecution?.packets?.length ?? 0;
  const focalCount =
    hypothesis === "H2" ? (selectedExecution?.focal_cases?.length ?? 0) : null;

  return (
    <div className="flex w-full flex-col gap-3 py-2">
      {/* Compact KPI strip mirroring the Overview's pattern — one line,
          three-to-four signals, no big glass card. */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-(--line) pb-2 text-xs text-(--muted)">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1 text-(--ink)">
          <span className="font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
            {hypothesis} lab
          </span>
          <span>{executions.length} execution{executions.length === 1 ? "" : "s"}</span>
          <span>
            {conditionCount} condition{conditionCount === 1 ? "" : "s"} this run
          </span>
          <span>
            {packetCount} packet{packetCount === 1 ? "" : "s"}
          </span>
          {focalCount !== null ? (
            <span>
              {focalCount} focal case{focalCount === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
        <span className="max-w-[42ch] truncate">
          {hypothesis === "H1"
            ? "Curriculum alignment — C0–C3 vs the approved baseline."
            : "Personalisation — P0 base vs P1 per focal learner."}
        </span>
      </div>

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
          refreshHref={`/research/experiments/${experiment.experiment_id}/${hypothesis.toLowerCase()}`}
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
        backHref="/research/experiments"
        executions={executions}
        onSelect={setSelectedExecutionId}
        selectedExecutionId={selectedExecutionId}
        title={`Previous ${hypothesis} executions`}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <ExperimentConditionGrid
          runs={selectedExecution?.condition_runs ?? []}
          experimentBaseHref={`/research/experiments/${experiment.experiment_id}`}
        />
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
    </div>
  );
}
