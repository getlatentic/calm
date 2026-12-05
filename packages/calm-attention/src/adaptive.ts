import type { Decider, Verdict } from "./decider";
import type { GazeFeatures } from "./events";
import type { LearnerModel } from "./learner";

import { featureVector, probability } from "./logistic";

const ADAPTIVE_VERSION = "adaptive-0.1";

/**
 * Proposes a check-in from a model that starts as a rule of thumb and is refitted to the learner's
 * own probe answers, so it adapts to how this learner's attention drift shows in the window
 * (turning the head, leaving the frame, scattering gaze) rather than assuming one pattern.
 */
export class AdaptiveDecider implements Decider {
  readonly id: string;

  constructor(
    private readonly learner: LearnerModel,
    private readonly proposeAbove = 0.5,
  ) {
    this.id = `${ADAPTIVE_VERSION}+${learner.profile.examples.length}labels`;
  }

  verdict(_nowMs: number, features: GazeFeatures): Verdict {
    const score = probability(
      this.learner.model(),
      featureVector(features),
      this.learner.profile.preferences.sensitivity,
    );
    return { propose: score >= this.proposeAbove, score };
  }
}
