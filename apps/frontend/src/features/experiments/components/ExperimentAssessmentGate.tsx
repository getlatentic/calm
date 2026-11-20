import { Link } from "@/shared/router";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";

import { useCreateAssessment, useSendAssessment } from "../hooks/useExperiments";
import type { ExperimentSummary } from "../lib/experiments";

/**
 * The teacher's assessment steps, after plan acceptance: first create the short
 * exit assessment (with AI) or enter the real classwork by hand (FD-02), then send
 * (release) it so students can take it. Renders nothing until the plan is accepted
 * or once the assessment has been sent.
 */
export function ExperimentAssessmentGate({
  experiment,
  assessment,
}: {
  experiment: ExperimentSummary;
  assessment: { ready: boolean; sent: boolean };
}) {
  const planFrozen = Boolean(experiment.plan_version_id && experiment.baseline_approved_by);
  const create = useCreateAssessment(experiment.plan_version_id);
  const send = useSendAssessment(experiment.experiment_id, experiment.plan_version_id);

  if (!planFrozen || assessment.sent) return null;

  if (!assessment.ready) {
    return (
      <Card className="border border-border bg-card"><CardContent className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Assessment · ready to create
        </p>
        <p className="text-sm text-foreground">
          Create the short assessment your students will take. Their answers shape each
          student&apos;s personalised revision note.
        </p>
        {create.isError ? (
          <p className="text-sm text-destructive">Couldn&apos;t create it — please try again.</p>
        ) : null}
        <div className="flex items-center gap-4">
          <Button variant="secondary" isLoading={create.isPending} onClick={() => create.mutate()}>
            Create the assessment
          </Button>
          <Link
            href={`/app/experiment-plans/${experiment.experiment_id}/classwork`}
            className="text-sm font-semibold text-primary hover:underline"
          >
            or enter the real classwork →
          </Link>
        </div>
      </CardContent></Card>
    );
  }

  return (
    <Card className="border border-warning/30 bg-warning/30"><CardContent className="space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-warning">
        Assessment · ready to send
      </p>
      <p className="text-sm text-foreground">
        Your assessment is ready. Send it to your students when you want them to take it —
        until then it stays hidden from them.
      </p>
      {send.isError ? (
        <p className="text-sm text-destructive">Couldn&apos;t send it — please try again.</p>
      ) : null}
      <div className="flex items-center gap-4">
        <Button isLoading={send.isPending} onClick={() => send.mutate()}>
          Send the assessment to students
        </Button>
        <Link
          href={`/app/experiment-plans/${experiment.experiment_id}/responses`}
          className="text-sm font-semibold text-primary hover:underline"
        >
          or record results on paper →
        </Link>
      </div>
    </CardContent></Card>
  );
}
