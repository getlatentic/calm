import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";

import { AgentSaid } from "@/features/self-study/components/ChatLines";
import { SmallHint } from "@/features/self-study/components/Text";
import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";

import { CheckinFrame } from "./CheckinFrame";
import { outcomeView } from "./outcomeView";

type Props = {
  number: number;
  onSeeHow: () => void;
  record: CheckinRecord;
  /** True while the chosen support is still being worked through in the note. */
  underway: boolean;
  /** Where the chosen support sits in the note, such as "section 3". */
  where: null | string;
};

/**
 * A check-in once the learner has answered it, kept in the chat as a short summary: what they
 * noticed, what they tried and what they said about it. A declined one is a single line.
 */
export function CheckinOutcome({ record, number, where, underway, onSeeHow }: Props) {
  const view = outcomeView(record, number, where, underway);
  switch (view.kind) {
    case "closed":
      return <SmallHint testId="checkin-outcome">{view.text}</SmallHint>;
    case "done":
      return (
        <>
          <CheckinFrame
            active={false}
            header={{ label: view.label, meta: view.meta }}
            rows={view.rows}
            testId="checkin-outcome"
          >
            <Button
              className="justify-self-start"
              data-testid="see-how-calm-decided"
              size="sm"
              variant="outline"
              onClick={onSeeHow}
            >
              See how CALM decided ›
            </Button>
          </CheckinFrame>
          {view.closing && <AgentSaid>{view.closing}</AgentSaid>}
        </>
      );
    case "underway":
      return (
        <>
          <CheckinFrame active={false} header={{ label: view.label }} rows={view.rows} testId="checkin-underway" />
          <AgentSaid>{view.prompt}</AgentSaid>
        </>
      );
    default:
      return assertNever(view);
  }
}
