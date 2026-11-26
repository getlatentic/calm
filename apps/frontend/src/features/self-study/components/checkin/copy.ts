import type { SupportKind, SupportOption, ThoughtState } from "@calm/attention";

import type { CheckinStart, Helped, OpenCheckin } from "@/shared/lib/attention/checkinRecords";

/** The answers to "what were you thinking about?", in a learner's words. */
export const THOUGHT_CHOICES: readonly { value: ThoughtState; label: string }[] = [
  { value: "task_related", label: "The lesson" },
  { value: "task_unrelated", label: "Something unrelated" },
  { value: "unsure", label: "I’m not sure" },
];

export const HELPED_CHOICES: readonly { value: Helped; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "somewhat", label: "A bit" },
  { value: "no", label: "Not really" },
];

const THOUGHT_SHORT: Record<ThoughtState, string> = {
  task_related: "The lesson",
  task_unrelated: "Something unrelated",
  unsure: "Not sure",
};

/** A check-in's heading by how it began. */
export const START_LABEL: Record<CheckinStart, string> = { gaze: "Check-in", self: "Refocus", scheduled: "Thought check" };

/** The answers given so far, as label and value rows. */
export function answerRows(checkin: Pick<OpenCheckin, "thought" | "noticed">): [string, string][] {
  const rows: [string, string][] = [];
  if (checkin.thought !== null) rows.push(["Thinking about", THOUGHT_SHORT[checkin.thought]]);
  if (checkin.noticed !== null) rows.push(["Had noticed", checkin.noticed ? "Yes" : "No"]);
  return rows;
}

/** What the learner noticed, in one line for the summary. */
export function noticedLine(checkin: Pick<OpenCheckin, "start" | "thought" | "noticed">): string {
  if (checkin.start === "self") return "You asked for help to refocus";
  if (checkin.thought === "task_related") return "Thinking about the lesson";
  if (checkin.thought === "unsure") return "Not sure what you were thinking";
  if (checkin.thought === "task_unrelated") {
    if (checkin.noticed === null) return "Thinking about something else";
    return checkin.noticed ? "Thinking about something else, and had noticed" : "Thinking about something else, and hadn’t noticed";
  }
  return "No answer";
}

/** "section 3", from a section's place in the note. */
export function sectionName(sectionIds: readonly string[], sectionId: string | null): string | null {
  const index = sectionId === null ? -1 : sectionIds.indexOf(sectionId);
  return index < 0 ? null : `section ${index + 1}`;
}

const TRIED: Record<SupportKind, string> = {
  continue: "Carrying on",
  reread_section: "Rereading",
  worked_example: "A worked example",
  practice: "A practice question",
  hint: "A hint",
  noticing: "A short pause",
};

/** What the learner tried, for the summary: "A worked example in section 3". */
export function triedLine(support: SupportKind, where: string | null): string {
  return where === null || support === "continue" || support === "noticing" ? TRIED[support] : `${TRIED[support]} in ${where}`;
}

/** A support option as a learner picks it: what it is, and what happens when chosen. */
export function optionCopy(option: SupportOption, where: string | null): { title: string; detail: string } {
  const at = where ?? "the lesson";
  switch (option.support) {
    case "worked_example":
      return { title: "Show me a worked example", detail: `Step by step, in ${at}` };
    case "reread_section":
      return { title: "Reread this section", detail: `${at[0]?.toUpperCase()}${at.slice(1)}, at your own pace` };
    case "practice":
      return { title: "Try a practice question", detail: `In ${at}` };
    case "hint":
      return { title: "Get a hint", detail: `In ${at}` };
    case "noticing":
      return { title: "Take a short pause", detail: "Notice where your attention is" };
    case "continue":
      return { title: "Just carry on", detail: "Closes the check-in" };
  }
}

/** What the learner is asked to do once a support has opened in the note. */
export function underwayLine(support: SupportKind, where: string | null): string {
  const at = where ?? "the lesson";
  if (support === "practice" || support === "hint") return `I’ve opened it in ${at}. Answer it there when you’re ready.`;
  if (support === "reread_section") return `Take your time with ${at}. Say when you’ve reread it.`;
  return `I’ve marked the worked example in ${at}. Take your time with it.`;
}
