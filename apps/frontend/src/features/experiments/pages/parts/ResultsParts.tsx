import { Panel } from "./Panel";
import { MutedText } from "./Text";

/** Said when a lesson has not run, so there is nothing to show yet. */
export function NothingYet() {
  return (
    <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-8 text-center text-sm text-muted-foreground">
      Nothing to show yet. Start a run on the <span className="font-semibold">Run</span> tab —
      generation summary, expert ratings, and statistics appear here once it has run.
    </p>
  );
}

const CONCLUDED_NOTE = "No expert ratings were recorded before this experiment ended.";
const OPEN_NOTE =
  "No expert raters have scored this experiment. Invite raters, or import offline ratings below. These are the only numbers reported in the study.";

/** Said when no expert has rated the lesson, and what to do about it. */
export function NotYetEvaluated({ concluded }: { concluded: boolean }) {
  const explanation = concluded ? CONCLUDED_NOTE : OPEN_NOTE;
  return (
    <Panel className="text-center">
      <p className="text-sm font-medium text-foreground">Not yet evaluated</p>
      <MutedText className="mt-1">
        {explanation}
      </MutedText>
    </Panel>
  );
}
