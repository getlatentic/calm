/**
 * Every threshold of the session. All of them are heuristics chosen for a prototype and are
 * labelled with a version, which is logged with each decision. None is a validated classifier.
 */

export const THRESHOLD_VERSION = "heuristic-0.1";

export type TriggerConfig = {
  cooldownMs: number;
  /** The interval the sensor is expected to deliver samples at. */
  expectedSampleIntervalMs: number;
  /** Mean calibration error, in pixels, above which tracking is called poor. */
  maxCalibrationErrorPx: number;
  maxDetectorCheckins: number;
  /** The share of valid samples that must fall outside the content. */
  minOutsideProportion: number;
  /** The share of the window's expected samples that must be valid estimates. */
  minValidProportion: number;
  /** How long gaze must stay out of the content before a neutral check-in is considered. */
  offContentDwellMs: number;
  thresholdVersion: string;
}

export const DEFAULT_TRIGGER: TriggerConfig = {
  offContentDwellMs: 20_000,
  minValidProportion: 0.8,
  minOutsideProportion: 0.9,
  expectedSampleIntervalMs: 50,
  cooldownMs: 120_000,
  maxDetectorCheckins: 2,
  maxCalibrationErrorPx: 150,
  thresholdVersion: THRESHOLD_VERSION,
};

export type ProbeConfig = {
  /** Random thought probes per session. */
  count: number;
  /** Nothing is scheduled this soon after the start or this close to the end. */
  edgeBufferMs: number;
  /** The least time between two probes. */
  minSpacingMs: number;
  /** How long a due probe waits before it is tried again after a deferral. */
  retryMs: number;
}

export const DEFAULT_PROBES: ProbeConfig = {
  count: 3,
  minSpacingMs: 90_000,
  edgeBufferMs: 45_000,
  retryMs: 5_000,
};
