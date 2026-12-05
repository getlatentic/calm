import type { TriggerConfig } from "./config";
import type { GazeFeatures } from "./events";

/** A proposal to offer a neutral check-in. It is never a claim about what the learner is thinking. */
export type Verdict = {
  propose: boolean;
  /** The decider's own probability that a check-in is appropriate, or null for a rule with no score. */
  score: null | number;
};

/**
 * Proposes check-ins from a gaze window. The trigger controller still applies every gate (consent,
 * calibration, cooldown, rate limit, prompts on screen), so a decider can only propose.
 * `verdict` is synchronous: a slow decider answers from its latest completed result and null until then.
 */
export type Decider = {
  /** Logged with every decision, so an export says which rule or model produced it. */
  readonly id: string;
  verdict(nowMs: number, features: GazeFeatures): null | Verdict;
};

type HeuristicThresholds = Pick<TriggerConfig, "minOutsideProportion" | "minValidProportion" | "thresholdVersion">;

/** Gaze outside the lesson for most of a window with enough valid samples. Abstains on poor tracking. */
export class HeuristicDecider implements Decider {
  readonly id: string;

  constructor(private readonly thresholds: HeuristicThresholds) {
    this.id = thresholds.thresholdVersion;
  }

  verdict(_nowMs: number, f: GazeFeatures): Verdict {
    const propose =
      f.quality === "valid" &&
      f.validProportion >= this.thresholds.minValidProportion &&
      f.outsideProportion >= this.thresholds.minOutsideProportion;
    return { propose, score: null };
  }
}
