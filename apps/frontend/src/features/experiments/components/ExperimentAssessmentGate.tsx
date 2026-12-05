import { Button } from "@/shared/components/ui/button";

import type { ExperimentSummary } from "../lib/experiments";

import { useCreateAssessment, useSendAssessment } from "../hooks/useExperiments";
import { assertNever } from "../lib/assertNever";
import { resolveAssessmentGate } from "../lib/teacherGates";
import { ErrorNote } from "./ExperimentText";
import { GateActions, GateCard, GateText, TextLink } from "./GateCard";

function CreateAssessmentCard({
  experimentId,
  create,
}: {
  create: ReturnType<typeof useCreateAssessment>;
  experimentId: string;
}) {
  return (
    <GateCard eyebrow="Assessment · ready to create" eyebrowTone="primary" tone="plain">
      <GateText>
        Create the short assessment your students will take. Their answers shape each
        student&apos;s personalised revision note.
      </GateText>
      {create.isError && <ErrorNote>Couldn&apos;t create it — please try again.</ErrorNote>}
      <GateActions>
        <Button isLoading={create.isPending} variant="secondary" onClick={() => create.mutate()}>
          Create the assessment
        </Button>
        <TextLink href={`/app/experiment-plans/${experimentId}/classwork`}>
          or enter the real classwork →
        </TextLink>
      </GateActions>
    </GateCard>
  );
}

function SendAssessmentCard({
  experimentId,
  send,
}: {
  experimentId: string;
  send: ReturnType<typeof useSendAssessment>;
}) {
  return (
    <GateCard eyebrow="Assessment · ready to send" eyebrowTone="warning" tone="warning">
      <GateText>
        Your assessment is ready. Send it to your students when you want them to take it —
        until then it stays hidden from them.
      </GateText>
      {send.isError && <ErrorNote>Couldn&apos;t send it — please try again.</ErrorNote>}
      <GateActions>
        <Button isLoading={send.isPending} onClick={() => send.mutate()}>
          Send the assessment to students
        </Button>
        <TextLink href={`/app/experiment-plans/${experimentId}/responses`}>
          or record results on paper →
        </TextLink>
      </GateActions>
    </GateCard>
  );
}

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
  assessment: { ready: boolean; sent: boolean };
  experiment: ExperimentSummary;
}) {
  const create = useCreateAssessment(experiment.plan_version_id);
  const send = useSendAssessment(experiment.experiment_id, experiment.plan_version_id);
  const view = resolveAssessmentGate(experiment, assessment);

  switch (view.kind) {
    case "create":
      return <CreateAssessmentCard create={create} experimentId={experiment.experiment_id} />;
    case "hidden":
      return null;
    case "send":
      return <SendAssessmentCard experimentId={experiment.experiment_id} send={send} />;
    default:
      return assertNever(view);
  }
}
