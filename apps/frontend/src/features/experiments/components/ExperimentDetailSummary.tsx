import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

import { experimentSubtitle, ExperimentSummary, experimentTitle } from "../lib/experiments";
import { StatusPill } from "./Chip";
import { Eyebrow } from "./ExperimentText";

type ExperimentDetailSummaryProps = {
  executionCount: number;
  experiment: ExperimentSummary;
};

function ReadinessPill({ label, ready }: { label: string; ready: boolean }) {
  const tone = ready ? "success" : "muted";
  const state = ready ? "ready" : "blocked";
  return (
    <StatusPill tone={tone}>
      {label}: {state}
    </StatusPill>
  );
}

function SummaryStat({ label, value }: { label: string; value: number | string }) {
  return (
    <Card>
      <CardContent className="space-y-1">
        <Eyebrow>{label}</Eyebrow>
        <p className="text-lg font-semibold text-foreground">{value}</p>
      </CardContent>
    </Card>
  );
}

function SummaryHeader({ experiment, children }: { children: ReactNode; experiment: ExperimentSummary; }) {
  const subtitle = experimentSubtitle(experiment) || experiment.workspace_name;
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Experiment detail
        </p>
        <div>
          <h1 className="text-3xl font-semibold text-foreground">{experimentTitle(experiment)}</h1>
          <p className="mt-2 text-sm font-semibold text-primary">{experiment.experiment_code}</p>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <ul className="flex flex-wrap gap-2">{children}</ul>
    </header>
  );
}

function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

function ResearchDetails({ experiment }: { experiment: ExperimentSummary }) {
  const planVersionId = experiment.plan_version_id ?? "Not yet authored";
  const lessonPeriodId = experiment.lesson_period_id ?? "—";
  return (
    <Card size="sm">
      <CardContent>
        <Eyebrow>Research details</Eyebrow>
        <ul className="mt-3 grid gap-2 text-sm text-muted-foreground md:grid-cols-2">
          <li>Experiment ID: {experiment.experiment_id}</li>
          <li>Workspace ID: {experiment.teacher_workspace_id}</li>
          <li>Plan version ID: {planVersionId}</li>
          <li>Lesson period ID: {lessonPeriodId}</li>
        </ul>
      </CardContent>
    </Card>
  );
}

/** Renders the primary experiment summary with labels first and IDs second. */
export function ExperimentDetailSummary({
  experiment,
  executionCount,
}: ExperimentDetailSummaryProps) {
  const workspace = experiment.workspace_name ?? "—";
  const baseline = experiment.baseline_version_label ?? "—";
  const teacher = experiment.teacher_name ?? "—";
  return (
    <Card>
      <CardContent className="space-y-5">
        <SummaryHeader experiment={experiment}>
          <li><ReadinessPill label="Lesson" ready={experiment.readiness.lesson_approved} /></li>
          <li><ReadinessPill label="H1" ready={experiment.readiness.h1_ready} /></li>
          <li><ReadinessPill label="H2" ready={experiment.readiness.h2_ready} /></li>
        </SummaryHeader>
        <StatGrid>
          <SummaryStat label="Workspace" value={workspace} />
          <SummaryStat label="Baseline" value={baseline} />
          <SummaryStat label="Executions" value={executionCount} />
          <SummaryStat label="Teacher" value={teacher} />
        </StatGrid>
        <ResearchDetails experiment={experiment} />
      </CardContent>
    </Card>
  );
}
