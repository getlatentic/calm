import type { CheckinRecord, Helped } from "@/shared/lib/attention/checkinRecords";

import { clock } from "@/features/self-study/services/sessionStory";

import { HELPED_CHOICES, noticedLine, START_LABEL, triedLine, underwayLine } from "./copy";

type OutcomeRows = [string, string][];

export type OutcomeView =
  | { closing: null | string; kind: "done"; label: string; meta: string; rows: OutcomeRows }
  | { kind: "closed"; text: string }
  | { kind: "underway"; label: string; prompt: string; rows: OutcomeRows };

const CLOSING: Record<Helped, string> = {
  yes: "You found something that helped. Carry on when you’re ready.",
  somewhat: "Thanks for saying. Carry on when you’re ready, or tap Help me refocus to try something else.",
  no: "Thanks for saying. Carry on when you’re ready, or tap Help me refocus to try something else.",
};

/** What a check-in the learner has answered shows in the chat: a line, a work-in-progress card, or a summary. */
export function outcomeView(
  record: CheckinRecord,
  number: number,
  where: null | string,
  underway: boolean,
): OutcomeView {
  const label = `${START_LABEL[record.start]} ${number}`;
  const { outcome } = record;
  if (outcome.kind !== "chose") {
    return { kind: "closed", text: `${label} · ${outcome.kind === "declined" ? "you said not now" : "skipped"}` };
  }
  if (underway) {
    return {
      kind: "underway",
      label: `${label} · in progress`,
      rows: [
        ["You noticed", noticedLine(record)],
        ["You chose", triedLine(outcome.support, where)],
      ],
      prompt: underwayLine(outcome.support, where),
    };
  }
  const said = HELPED_CHOICES.find((choice) => choice.value === outcome.helped)?.label;
  const rows: OutcomeRows = [
    ["You noticed", noticedLine(record)],
    ["You tried", triedLine(outcome.support, where)],
  ];
  if (said !== undefined) {
    rows.push(["You said", said === "Yes" ? "It helped" : said]);
  }
  return {
    kind: "done",
    label: `${label} · done`,
    meta: clock(record.atMs),
    rows,
    closing: outcome.helped === null ? null : CLOSING[outcome.helped],
  };
}
