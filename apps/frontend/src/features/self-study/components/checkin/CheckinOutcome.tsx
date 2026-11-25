import { Button } from "@/shared/components/ui/button";
import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";
import { AgentSaid } from "@/features/self-study/components/ChatLines";
import { clock } from "@/features/self-study/services/sessionStory";

import { CheckinFrame } from "./CheckinFrame";
import { HELPED_CHOICES, noticedLine, START_LABEL, triedLine, underwayLine } from "./copy";

interface Props {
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
  const label = `${START_LABEL[record.start]} ${number}`;
  const { outcome } = record;
  if (outcome.kind !== "chose") {
    return (
      <p className="text-xs text-ink-2" data-testid="checkin-outcome">
        {label} · {outcome.kind === "declined" ? "you said not now" : "skipped"}
      </p>
    );
  }
  if (underway) {
    return (
      <>
        <CheckinFrame label={`${label} · in progress`} testId="checkin-underway" active={false} rows={[["You noticed", noticedLine(record)], ["You chose", triedLine(outcome.support, where)]]} />
        <AgentSaid>{underwayLine(outcome.support, where)}</AgentSaid>
      </>
    );
  }
  const said = HELPED_CHOICES.find((choice) => choice.value === outcome.helped)?.label;
  const rows: [string, string][] = [["You noticed", noticedLine(record)], ["You tried", triedLine(outcome.support, where)]];
  if (said !== undefined) rows.push(["You said", said === "Yes" ? "It helped" : said]);
  return (
    <>
      <CheckinFrame label={`${label} · done`} meta={clock(record.atMs)} testId="checkin-outcome" active={false} rows={rows}>
        <Button size="sm" variant="outline" className="justify-self-start" onClick={onSeeHow} data-testid="see-how-calm-decided">
          See how CALM decided ›
        </Button>
      </CheckinFrame>
      {outcome.helped === "yes" ? <AgentSaid>You found something that helped. Carry on when you’re ready.</AgentSaid> : null}
      {outcome.helped === "somewhat" || outcome.helped === "no" ? <AgentSaid>Thanks for saying. Carry on when you’re ready, or tap Help me refocus to try something else.</AgentSaid> : null}
    </>
  );
}
