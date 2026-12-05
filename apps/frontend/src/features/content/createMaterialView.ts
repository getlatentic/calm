import type { ExpertSources } from "./types";

import { failureLine } from "./failure";

export const REFUSED = "Couldn't create it. Try again.";

/** Why creating stopped: the reason the server gave, or that the request was refused; none while nothing went wrong. */
export function failureOf(serverFailure: null | string, refused: boolean): null | string {
  return serverFailure ?? (refused ? REFUSED : null);
}

/** Creating has stopped short: it is not running and it has a reason. */
export const isStopped = (pending: boolean, failure: null | string): boolean => !pending && failure !== null;

export function createButtonLabel(pending: boolean, stopped: boolean): string {
  if (pending) {
    return "Creating…";
  }
  return stopped ? "Try again" : "Create it";
}

export function optionsToggleLabel(open: boolean, takesInstructions: boolean): string {
  if (open) {
    return "Hide options";
  }
  return takesInstructions ? "Add instructions" : "Options";
}

/** What the lesson note's part in a revision note is, for the source chosen. */
export function sourcesHint(value: ExpertSources, noteApproved: boolean): string {
  if (value === "textbook") {
    return "The lesson note is not read.";
  }
  return noteApproved
    ? "Your approved lesson note is read; a step it does not cover uses the textbook."
    : "Your lesson note is not approved yet, so the textbook is used until it is.";
}

/** What the row shows below its options: the agent's work, why it stopped, or nothing. */
export type MaterialWork =
  | { footer: string; kind: "live"; stopped: boolean; title: string }
  | { kind: "failure"; line: string }
  | { kind: "none" };

export function materialWork({
  takesInstructions,
  pending,
  failure,
  progressCount,
  label,
}: {
  failure: null | string;
  label: string;
  pending: boolean;
  progressCount: number;
  takesInstructions: boolean;
}): MaterialWork {
  const stopped = isStopped(pending, failure);
  if (takesInstructions && (pending || (stopped && progressCount > 0))) {
    return stopped
      ? {
          kind: "live",
          stopped,
          title: `The agent could not finish the ${label}`,
          footer: failureLine(failure ?? REFUSED),
        }
      : {
          kind: "live",
          stopped,
          title: `The agent is writing the ${label}`,
          footer: "It takes a few minutes. When it is made, keep talking to the same agent from its page.",
        };
  }
  if (stopped) {
    return { kind: "failure", line: failureLine(failure ?? REFUSED) };
  }
  return { kind: "none" };
}
