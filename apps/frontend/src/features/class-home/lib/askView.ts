import type { LessonMatch, Making } from "./askIntent";

/** What the box shows under itself after a send: lessons to choose from, or why nothing opened. */
export type AskOutcome =
  | { kind: "idle" }
  | { kind: "empty" }
  | { kind: "none" }
  | { kind: "choose"; lessons: LessonMatch[]; making: Making };

const SAY = {
  empty: "Say what you want to make, such as “slides for this week”.",
  none: "Nothing in the scheme of work matches that. Try a topic or a week, such as “fractions” or “week 4”.",
} as const;

/** What the ask box shows: the problem with the ask, the lessons to choose from, and how the send button looks. */
export function askView(outcome: AskOutcome, text: string, hintId: string) {
  const problem = outcome.kind === "empty" || outcome.kind === "none" ? SAY[outcome.kind] : null;
  return {
    problem,
    describedBy: problem ? hintId : undefined,
    invalid: problem ? true : undefined,
    choice: outcome.kind === "choose" ? outcome : null,
    sendVariant: text.trim() ? ("default" as const) : ("secondary" as const),
  };
}
