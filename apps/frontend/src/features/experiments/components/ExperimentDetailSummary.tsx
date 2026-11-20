import { Card, CardContent } from "@/shared/components/ui/card";

import { ExperimentSummary, experimentSubtitle, experimentTitle } from "../lib/experiments";

type ExperimentDetailSummaryProps = {
  experiment: ExperimentSummary;
  executionCount: number;
};

const ReadinessPill = ({
  label,
  ready,
}: {
  label: string;
  ready: boolean;
}) => (
  <span
    className={`rounded-none px-3 py-1 text-xs font-semibold ${
      ready ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
    }`}
  >
    {label}: {ready ? "ready" : "blocked"}
  </span>
);

const StatCard = ({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) => (
  <Card><CardContent className="space-y-1">
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
      {label}
    </p>
    <p className="text-lg font-semibold text-foreground">{value}</p>
  </CardContent></Card>
);

/** Renders the primary experiment summary with labels first and IDs second. */
export function ExperimentDetailSummary({
  experiment,
  executionCount,
}: ExperimentDetailSummaryProps) {
  return (
    <Card><CardContent className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
            Experiment detail
          </div>
          <div>
            <h1 className="text-3xl font-semibold text-foreground">
              {experimentTitle(experiment)}
            </h1>
            <p className="mt-2 text-sm font-semibold text-primary">
              {experiment.experiment_code}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {experimentSubtitle(experiment) || experiment.workspace_name}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ReadinessPill label="Lesson" ready={experiment.readiness.lesson_approved} />
          <ReadinessPill label="H1" ready={experiment.readiness.h1_ready} />
          <ReadinessPill label="H2" ready={experiment.readiness.h2_ready} />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Workspace" value={experiment.workspace_name ?? "—"} />
        <StatCard label="Baseline" value={experiment.baseline_version_label ?? "—"} />
        <StatCard label="Executions" value={executionCount} />
        <StatCard label="Teacher" value={experiment.teacher_name ?? "—"} />
      </div>

      <Card size="sm"><CardContent>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Research details
        </p>
        <div className="mt-3 grid gap-2 text-sm text-muted-foreground md:grid-cols-2">
          <p>Experiment ID: {experiment.experiment_id}</p>
          <p>Workspace ID: {experiment.teacher_workspace_id}</p>
          <p>Plan version ID: {experiment.plan_version_id ?? "Not yet authored"}</p>
          <p>Lesson period ID: {experiment.lesson_period_id ?? "—"}</p>
        </div>
      </CardContent></Card>
    </CardContent></Card>
  );
}
