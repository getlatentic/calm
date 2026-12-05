import { Link } from "@/shared/router";

import { buttonVariants, Button } from "@/shared/components/ui/button";

import { ErrorNote, Note } from "./ExperimentText";
import { GateCard, GateText } from "./GateCard";
import { useCreateReviewNote, useFollowExecution } from "../hooks/useExperiments";
import type { ExperimentSummary } from "../lib/experiments";
import { assertNever } from "../lib/assertNever";
import { basePackBuilding, resolveBasePackGate } from "../lib/teacherGates";

const CREATE_COPY = {
  failed: {
    eyebrow: "Class revision note · needs another try",
    body: (
      <GateText>
        The last attempt to build the class revision note didn&apos;t finish. Run it again to
        regenerate it from your accepted lesson.
      </GateText>
    ),
    action: "Try again",
  },
  fresh: {
    eyebrow: "Class revision note · ready to create",
    body: (
      <GateText>
        Create the class revision note from your accepted plan and lesson note. You&apos;ll
        review and accept it next, before your students&apos; personalised notes are built
        from it.
      </GateText>
    ),
    action: "Create the class revision note",
  },
} as const;

type CreateGateProps = { create: ReturnType<typeof useCreateReviewNote>; failed: boolean };

function CreateGate({ create, failed }: CreateGateProps) {
  const copy = CREATE_COPY[failed ? "failed" : "fresh"];
  return (
    <GateCard tone="warning" eyebrowTone="warning" eyebrow={copy.eyebrow}>
      {copy.body}
      {create.isError && <ErrorNote>Couldn&apos;t start it — please try again.</ErrorNote>}
      <Button isLoading={create.isPending} onClick={() => create.mutate()}>
        {copy.action}
      </Button>
    </GateCard>
  );
}

/**
 * The teacher gate that follows plan acceptance: the teacher explicitly creates
 * the class revision note (which runs the background build), then reviews and
 * accepts it. Accepting unlocks the personalised student revision notes (this is
 * the "C4" teacher-validation gate, but no internal codes surface to the teacher).
 *
 * States: nothing until the plan and its lesson note are accepted; a "Create" action while no note
 * exists; a "preparing" note while the build runs; the review link once it's
 * ready; nothing once accepted (so the lesson advances).
 */
export function ExperimentBasePackGate({ experiment }: { experiment: ExperimentSummary }) {
  const create = useCreateReviewNote(experiment.experiment_id);
  useFollowExecution(
    experiment.experiment_id,
    basePackBuilding(experiment) ? (experiment.h1_summary.latest_execution_id ?? null) : null,
  );
  const view = resolveBasePackGate(experiment);

  switch (view.kind) {
    case "hidden":
      return null;
    case "create":
      return <CreateGate create={create} failed={view.failed} />;
    case "preparing":
      return (
        <GateCard tone="plain" eyebrowTone="muted" eyebrow="Class revision note · preparing" tight>
          <Note>
            The revision note for your class is being prepared from your accepted lesson. It
            will appear here for your review when it is ready, in a minute or two.
          </Note>
        </GateCard>
      );
    case "review":
      return (
        <GateCard tone="warning" eyebrowTone="warning" eyebrow="Class revision note · awaiting you">
          <GateText>
            The revision note generated from your lesson is ready. Read it through, refine it
            if you&apos;d like, and accept it when you&apos;re satisfied — your students&apos;
            personalised revision notes are built from the note you accept.
          </GateText>
          <Link href={`/app/pack-reviews/${view.artefactId}`} className={buttonVariants()}>
            Review the revision note →
          </Link>
        </GateCard>
      );
    default:
      return assertNever(view);
  }
}
