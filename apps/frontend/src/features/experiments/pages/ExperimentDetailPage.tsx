"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Card } from "@/shared/components/ui/Card";

import { ExperimentConditionGrid } from "../components/ExperimentConditionGrid";
import { ExperimentCurrentExecutionCard } from "../components/ExperimentCurrentExecutionCard";
import { ExperimentDetailSummary } from "../components/ExperimentDetailSummary";
import { ExperimentExecutionHistory } from "../components/ExperimentExecutionHistory";
import { ExperimentExecutionLauncher } from "../components/ExperimentExecutionLauncher";
import { ExperimentFocalCaseTable } from "../components/ExperimentFocalCaseTable";
import { ExperimentFocalLearnerPicker } from "../components/ExperimentFocalLearnerPicker";
import { ExperimentPacketTable } from "../components/ExperimentPacketTable";
import {
  useExportExperimentPackets,
  useExperiment,
  useExperimentExecution,
  useLaunchExperimentExecution,
  useUpdateExperimentFocalLearners,
} from "../hooks/useExperiments";

type ExperimentDetailPageProps = {
  experimentId: string;
};

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <Card padding="md">
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
      {label}
    </p>
    <p className="mt-1 text-lg font-semibold text-[color:var(--ink)]">{value}</p>
  </Card>
);

/** Renders the full experiment detail workspace. */
export function ExperimentDetailPage({ experimentId }: ExperimentDetailPageProps) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;
  const [selectedExecutionId, setSelectedExecutionId] = useState<string | null>(null);
  const selectedExecutionQuery = useExperimentExecution(selectedExecutionId);
  const launchMutation = useLaunchExperimentExecution(experimentId);
  const exportMutation = useExportExperimentPackets(selectedExecutionId);
  const focalLearnerMutation = useUpdateExperimentFocalLearners(experimentId);

  const executions = useMemo(() => experiment?.executions ?? [], [experiment]);
  const selectedExecution = selectedExecutionQuery.data ?? null;
  const selectedFocalLearnerIds = useMemo(
    () => (experiment?.selected_focal_learners ?? []).map((learner) => learner.learner_id),
    [experiment?.selected_focal_learners]
  );

  useEffect(() => {
    if (!selectedExecutionId && executions.length > 0) {
      setSelectedExecutionId(executions[executions.length - 1].execution_id);
    }
  }, [executions, selectedExecutionId]);

  if (experimentQuery.isLoading) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <p className="text-sm text-[color:var(--muted)]">Loading experiment…</p>
      </main>
    );
  }

  if (experimentQuery.isError || !experiment) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <Card padding="lg">
          <h1 className="text-2xl font-semibold text-[color:var(--ink)]">Experiment not found</h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            We could not load the requested experiment.
          </p>
          <Link
            className="mt-4 inline-flex text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
            href="/research"
          >
            Back to experiments
          </Link>
        </Card>
      </main>
    );
  }

  const packets = selectedExecution?.packets ?? [];

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <ExperimentDetailSummary experiment={experiment} executionCount={executions.length} />

      <div className="flex justify-end">
        <Link
          className="inline-flex rounded-full border border-[color:var(--line)] px-4 py-2 text-sm font-semibold text-[color:var(--ink)] transition hover:border-[color:var(--accent)]"
          href={`/research/experiments/${experiment.experiment_id}/results`}
        >
          Results dashboard →
        </Link>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Executions" value={executions.length} />
        <Stat label="Learners" value={experiment.learner_count} />
        <Stat label="Evidence" value={experiment.diagnostic_count} />
        <Stat label="Focal learners" value={experiment.focal_learner_count} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <ExperimentExecutionLauncher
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
          refreshHref={`/research/experiments/${experiment.experiment_id}`}
        />
      </div>

      <ExperimentFocalLearnerPicker
        candidates={experiment.focal_learner_candidates ?? []}
        isSaving={focalLearnerMutation.isPending}
        onSave={(learnerIds) => focalLearnerMutation.mutateAsync(learnerIds).then(() => undefined)}
        selectedLearnerIds={selectedFocalLearnerIds}
      />

      <ExperimentExecutionHistory
        executions={executions}
        selectedExecutionId={selectedExecutionId}
        onSelect={setSelectedExecutionId}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <ExperimentConditionGrid runs={selectedExecution?.condition_runs ?? []} />
        <ExperimentFocalCaseTable focalCases={selectedExecution?.focal_cases ?? []} />
      </div>

      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
              Evaluation packets
            </p>
            <h3 className="text-lg font-semibold text-[color:var(--ink)]">
              Blinded result exports and drilldown links
            </h3>
          </div>
          <span className="text-sm text-[color:var(--muted)]">{packets.length} packets</span>
        </div>
        <ExperimentPacketTable packets={packets} />
      </Card>
    </main>
  );
}
