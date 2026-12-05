import { useGenerateContent } from "@/features/content/hooks/useContent";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { ExperimentSummary } from "../lib/experiments";

import { assertNever } from "../lib/assertNever";
import { resolveLessonNoteGate } from "../lib/teacherGates";
import { ErrorNote } from "./ExperimentText";
import { GateCard, GateText } from "./GateCard";

/**
 * The step between the accepted plan and the class revision note: the teacher creates the
 * lesson note (what is taught in each step), then reads and accepts it on its review page.
 * The class revision note is grounded in the accepted note, so it waits for this.
 */
export function ExperimentLessonNoteGate({ experiment }: { experiment: ExperimentSummary }) {
  const create = useGenerateContent(experiment.plan_version_id, "lesson-note");
  const view = resolveLessonNoteGate(experiment);
  const createLabel = create.isPending ? "Writing the lesson note…" : "Create the lesson note";

  switch (view.kind) {
    case "create":
      return (
        <GateCard eyebrow="Lesson note · ready to create" eyebrowTone="warning" tone="warning">
          <GateText>
            Create the note for each step of your accepted plan. You&apos;ll review and accept it
            next; the class revision note is built from it.
          </GateText>
          {create.isError && <ErrorNote>Couldn&apos;t create it — please try again.</ErrorNote>}
          <Button isLoading={create.isPending} onClick={() => create.create({})}>
            {createLabel}
          </Button>
        </GateCard>
      );
    case "hidden":
      return null;
    case "review":
      return (
        <GateCard eyebrow="Lesson note · awaiting you" eyebrowTone="warning" tone="warning">
          <GateText>
            Read the note for each step, refine it if you&apos;d like, and accept it when you&apos;re
            satisfied.
          </GateText>
          <Link className={buttonVariants()} href={`/app/content/${view.noteId}`}>
            Review the lesson note →
          </Link>
        </GateCard>
      );
    default:
      return assertNever(view);
  }
}
