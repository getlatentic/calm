import type { Mode } from "./events";
import type { AttentionEvidence, Evidence, ItemEvidence, ObjectiveEvidence, StrategyEvidence } from "./evidence";

import { assertNever } from "./assert-never";

export type { Mode };

/** S0: the CALM mastery baseline. Objective-level assessment only. */
export type ViewS0 = {
  mode: "S0";
  objectives: ObjectiveEvidence[];
};

/** S1: S0 plus during-task evidence: practice, confidence and strategy. No attention fields. */
export type ViewS1 = {
  items: ItemEvidence[];
  mode: "S1";
  objectives: ObjectiveEvidence[];
  strategies: StrategyEvidence;
};

/** S2: S1 plus thought reports, meta-awareness and gaze check-in context. */
export type ViewS2 = {
  attention: AttentionEvidence;
  items: ItemEvidence[];
  mode: "S2";
  objectives: ObjectiveEvidence[];
  strategies: StrategyEvidence;
};

export type View = ViewS0 | ViewS1 | ViewS2;

export function viewFor(mode: "S0", evidence: Evidence): ViewS0;
export function viewFor(mode: "S1", evidence: Evidence): ViewS1;
export function viewFor(mode: "S2", evidence: Evidence): ViewS2;
export function viewFor(mode: Mode, evidence: Evidence): View;
/**
 * Each mode reads only the fields it is allowed. Fields are picked one by one, never spread,
 * so evidence added later cannot reach a mode that has not been given it.
 */
export function viewFor(mode: Mode, evidence: Evidence): View {
  switch (mode) {
    case "S0":
      return { mode, objectives: evidence.objectives };
    case "S1":
      return { mode, objectives: evidence.objectives, items: evidence.items, strategies: evidence.strategies };
    case "S2":
      return {
        mode,
        objectives: evidence.objectives,
        items: evidence.items,
        strategies: evidence.strategies,
        attention: evidence.attention,
      };
    default:
      return assertNever(mode);
  }
}
