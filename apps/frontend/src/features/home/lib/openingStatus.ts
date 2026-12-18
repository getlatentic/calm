import { assertNever } from "@/shared/lib/assertNever";

/**
 * Where a visitor's free class stands on /app/chat: still being checked, waiting on their click,
 * open and loading, or stopped.
 */
export type OpeningStage =
  | { kind: "checking" }
  | { kind: "click" }
  | { kind: "opening" }
  | { kind: "slow" }
  | { kind: "stuck"; problem: string };

/** After this long without a class, the line says it is slower than usual. */
export const SLOW_CHECK_MS = 8000;

export type OpeningFacts = {
  /** Cloudflare is waiting for the visitor to tick its box. */
  asking: boolean;
  /** The class exists and the visitor is signed in to it; its Home is loading. */
  opened: boolean;
  /** Why the check or the class stopped, if one did. */
  problem: null | string;
  slow: boolean;
};

/** One stage from what is known; a stop comes first, then a click the visitor owes. */
export function openingStage(facts: OpeningFacts): OpeningStage {
  if (facts.problem !== null) {
    return { kind: "stuck", problem: facts.problem };
  }
  if (facts.asking) {
    return { kind: "click" };
  }
  if (facts.opened) {
    return { kind: "opening" };
  }
  return { kind: facts.slow ? "slow" : "checking" };
}

/** The line under the box: what is happening, or what the visitor must do; none after a stop. */
export function openingStatus(stage: OpeningStage): null | string {
  switch (stage.kind) {
    case "checking":
      return "Getting your free day ready…";
    case "click":
      return "Tick the box to show you're a person.";
    case "opening":
      return "Opening your class…";
    case "slow":
      return "Still getting it ready…";
    case "stuck":
      return null;
    default:
      return assertNever(stage);
  }
}
