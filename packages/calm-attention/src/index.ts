/** CALM's adaptive attention agent, for any host that can supply gaze samples and draw a few prompts. */

export { AdaptiveDecider } from "./adaptive";
export {
  calibrationPoints,
  meanErrorPx,
  MIN_SAMPLES_PER_POINT,
  qualityFor,
  verificationPoints,
  type VerificationRun,
} from "./calibration";
export type { ApprovedAction } from "./catalog";
export { DEFAULT_PROBES, DEFAULT_TRIGGER, type ProbeConfig, type TriggerConfig } from "./config";
export { type Decider, HeuristicDecider } from "./decider";
export { evaluate, type Evaluation, observationsOf } from "./evaluate";
export type {
  AnySessionEvent,
  EventKind,
  GazeFeatures,
  GazeQuality,
  InteractionType,
  PauseReason,
  ProbeOrigin,
  SupportKind,
  ThoughtState,
} from "./events";
export { center, classify, type GazeSample, type GazeSensor, noopSensor, type Point, type Rect } from "./gaze";
export { LearnerModel } from "./learner";
export { type ItemAnsweredDetail, type LessonManifest, plannedDurationMs } from "./lesson";
export { MemoryStore } from "./memory-store";
export { type FacePose, poseFromLandmarks } from "./pose";
export { emptyProfile, type LearnerProfile, parseProfile } from "./profile";
export { freshSeed, type Random, seeded } from "./random";
export { type EventStore, type SessionExport } from "./recorder";
export { type ReplayName, REPLAYS, ReplaySensor } from "./replay";
export { Session } from "./session";
export type { Intent, Overlay, SessionDeps, SessionState, SessionSummary } from "./session-types";
export type { Suggestion } from "./suggestions";
export type { SupportOption } from "./support";
export { type GazeSlot, TRAIL_SPAN_MS } from "./trail";
