import { Button } from "@/shared/components/ui/button";
import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";
import { AgentSaid } from "@/features/self-study/components/ChatLines";
import { SmallHint } from "@/features/self-study/components/Text";
import { assertNever } from "@/shared/lib/assertNever";

import { CheckinFrame } from "./CheckinFrame";
import { outcomeView } from "./outcomeView";

type Props = {
  record: CheckinRecord;
  number: number;
  /** Where the chosen support sits in the note, such as "section 3". */
  where: string | null;
  /** True while the chosen support is still being worked through in the note. */
  underway: boolean;
  onSeeHow: () => void;
}

/**
 * A check-in once the learner has answered it, kept in the chat as a short summary: what they
 * noticed, what they tried and what they said about it. A declined one is a single line.
 */
export function CheckinOutcome({ record, number, where, underway, onSeeHow }: Props) {
  const view = outcomeView(record, number, where, underway);
  switch (view.kind) {
    case "closed":
      return <SmallHint testId="checkin-outcome">{view.text}</SmallHint>;
    case "underway":
      return (
        <>
          <CheckinFrame header={{ label: view.label }} testId="checkin-underway" active={false} rows={view.rows} />
          <AgentSaid>{view.prompt}</AgentSaid>
        </>
      );
    case "done":
      return (
        <>
          <CheckinFrame header={{ label: view.label, meta: view.meta }} testId="checkin-outcome" active={false} rows={view.rows}>
            <Button size="sm" variant="outline" className="justify-self-start" onClick={onSeeHow} data-testid="see-how-calm-decided">
              See how CALM decided ›
            </Button>
          </CheckinFrame>
          {view.closing && <AgentSaid>{view.closing}</AgentSaid>}
        </>
      );
    default:
      return assertNever(view);
  }
}
