import { Section } from "@/shared/components/ui/Section";
import { assertNever } from "@/shared/lib/assertNever";
import { formatRelativeTime } from "@/shared/utils/relativeTime";

import { ConcludedRecordCard } from "../components/ConcludedRecordCard";
import { ProvenanceSection } from "../components/ProvenanceSection";
import { WorkflowChecklist } from "../components/WorkflowChecklist";
import { evaluationStreams, lastActivityIso, setupSignals } from "./experimentOverview";
import {
  DetailSections,
  ExperimentNotFound,
  NextActionBanner,
  OverviewLayout,
  OverviewSkeleton,
  SandboxToggle,
  SetupSignals,
  StreamGrid,
} from "./parts/OverviewParts";
import { type ExperimentOverview, useExperimentOverview } from "./useExperimentOverview";

type ReadyOverview = Extract<ExperimentOverview, { kind: "ready" }>;

function ReadyExperimentOverview({ overview }: { overview: ReadyOverview }) {
  const { experiment, stats, snapshot } = overview;
  const isEnded = experiment.lifecycle_status === "ended";
  const isLive = !isEnded;
  const base = `/research/experiments/${experiment.experiment_id}`;
  const phases = snapshot?.phases ?? [];
  const summary = snapshot?.summary;

  return (
    <OverviewLayout>
      {isLive && (
        <SetupSignals
          lastActivity={formatRelativeTime(lastActivityIso(experiment))}
          signals={setupSignals(experiment)}
        />
      )}

      {isEnded && <ConcludedRecordCard base={base} experiment={experiment} />}

      {isLive && (
        <>
          <NextActionBanner base={base} snapshot={snapshot} />
          <StreamGrid streams={evaluationStreams(experiment, stats, base)} />
          <WorkflowChecklist base={base} phases={phases} summary={summary} />
        </>
      )}

      <DetailSections>
        <ProvenanceSection experimentId={experiment.experiment_id} />
        {isLive && (
          <Section title="Settings">
            <SandboxToggle
              experimentId={experiment.experiment_id}
              isSandbox={Boolean(experiment.is_sandbox)}
            />
          </Section>
        )}
      </DetailSections>
    </OverviewLayout>
  );
}

/** Renders the experiment Overview as a workflow + next-action command center. */
export function ExperimentOverviewPage({ experimentId }: { experimentId: string }) {
  const overview = useExperimentOverview(experimentId);

  switch (overview.kind) {
    case "loading":
      return <OverviewSkeleton />;
    case "missing":
      return <ExperimentNotFound />;
    case "ready":
      return <ReadyExperimentOverview overview={overview} />;
    default:
      return assertNever(overview);
  }
}
