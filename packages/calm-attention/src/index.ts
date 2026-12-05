/** CALM's adaptive attention agent, for any host that can supply gaze samples and draw a few prompts. */

export { AdaptiveDecider } from "./adaptive";
export { calibrationPoints, MIN_SAMPLES_PER_POINT, meanErrorPx, qualityFor, verificationPoints, type VerificationRun } from "./calibration";
export { DEFAULT_PROBES, DEFAULT_TRIGGER, type ProbeConfig, type TriggerConfig } from "./config";
export { HeuristicDecider, type Decider } from "./decider";
export { evaluate, observationsOf, type Evaluation } from "./evaluate";
export type { AnySessionEvent, EventKind, GazeFeatures, GazeQuality, InteractionType, PauseReason, ProbeOrigin, SupportKind, ThoughtState } from "./events";
export { center, classify, noopSensor, type GazeSample, type GazeSensor, type Point, type Rect } from "./gaze";
export type { ApprovedAction } from "./catalog";
export { LearnerModel } from "./learner";
export { plannedDurationMs, type ItemAnsweredDetail, type LessonManifest } from "./lesson";
export { poseFromLandmarks, type FacePose } from "./pose";
export { emptyProfile, parseProfile, type LearnerProfile } from "./profile";
export { freshSeed, seeded, type Random } from "./random";
export { MemoryStore } from "./memory-store";
export { type EventStore, type SessionExport } from "./recorder";
export { REPLAYS, ReplaySensor, type ReplayName } from "./replay";
export { Session } from "./session";
export { TRAIL_SPAN_MS, type GazeSlot } from "./trail";
export type { Intent, Overlay, SessionDeps, SessionState, SessionSummary } from "./session-types";
export type { SupportOption } from "./support";
export type { Suggestion } from "./suggestions";
