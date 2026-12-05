import type { GazeFeatures } from "./events";
import type { Recorder } from "./recorder";
import type { SessionState } from "./session-types";
import type { TriggerResult } from "./trigger";

export type Readout = NonNullable<SessionState["gaze"]>;

const round = (n: number): number => Math.round(n * 20) / 20;

/** The window as the optional readout shows it: shares rounded to 5%. */
export function readoutOf(features: GazeFeatures | null): null | Readout {
  return features === null
    ? null
    : {
        validProportion: round(features.validProportion),
        outsideProportion: round(features.outsideProportion),
        quality: features.quality,
      };
}

export function sameReadout(a: null | Readout, b: null | Readout): boolean {
  return (
    a?.validProportion === b?.validProportion &&
    a?.outsideProportion === b?.outsideProportion &&
    a?.quality === b?.quality
  );
}

type Context = {
  /** Whether a quiet window may be logged now. */
  observeWindow: boolean;
  sectionId: string;
  thresholdVersion: string;
};

/** Writes what the trigger decided to the log. "triggered" tells the caller to show the check-in. */
export function recordTriggerResult(
  recorder: Recorder,
  result: TriggerResult,
  { sectionId, thresholdVersion, observeWindow }: Context,
): "none" | "observed" | "triggered" {
  if (result.action === "suppress") {
    if (result.features !== null) {
      recorder.record(
        "checkin_considered",
        { features: result.features, outcome: "suppress", reason: result.reason, thresholdVersion },
        { sectionId },
      );
    }
    recorder.record(
      "checkin_suppressed",
      { reason: result.reason, features: result.features, thresholdVersion },
      { sectionId },
    );
    return "none";
  }
  if (result.action === "trigger") {
    const decider = { id: result.decider, score: result.verdict.score };
    recorder.record(
      "checkin_considered",
      { features: result.features, outcome: "trigger", reason: result.reason, thresholdVersion, decider },
      { sectionId },
    );
    recorder.record(
      "checkin_triggered",
      {
        reason: result.reason,
        features: result.features,
        thresholdVersion,
        cooldownRemainingMs: result.cooldownRemainingMs,
        shown: true,
      },
      { sectionId },
    );
    return "triggered";
  }
  if (result.features !== null && observeWindow) {
    recorder.record("gaze_window_observed", result.features, { sectionId });
    return "observed";
  }
  return "none";
}
