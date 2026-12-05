import { Link } from "@/shared/router";

import { buttonVariants, Button } from "@/shared/components/ui/button";

import { useGenerateContent } from "@/features/content/hooks/useContent";

import { ErrorNote } from "./ExperimentText";
import { GateCard, GateText } from "./GateCard";
import type { ExperimentSummary } from "../lib/experiments";
import { assertNever } from "../lib/assertNever";
import { resolveLessonNoteGate } from "../lib/teacherGates";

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
    case "hidden":
      return null;
    case "create":
      return (
        <GateCard tone="warning" eyebrowTone="warning" eyebrow="Lesson note · ready to create">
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
    case "review":
      return (
        <GateCard tone="warning" eyebrowTone="warning" eyebrow="Lesson note · awaiting you">
          <GateText>
            Read the note for each step, refine it if you&apos;d like, and accept it when you&apos;re
            satisfied.
          </GateText>
          <Link href={`/app/content/${view.noteId}`} className={buttonVariants()}>
            Review the lesson note →
          </Link>
        </GateCard>
      );
    default:
      return assertNever(view);
  }
}
