/** The event contract of a session: every observation and choice is one SessionEvent. */

/** The evidence a policy mode may read: S0 mastery only, S1 adds during-task support, S2 adds attention. */
export type Mode = "S0" | "S1" | "S2";
export type ProbeOrigin = "detector_triggered" | "random" | "self_caught";
export type ThoughtState = "task_related" | "task_unrelated" | "unsure";
export type GazeQuality = "declined" | "missing" | "poor" | "valid";
export type Confidence = "not_very" | "somewhat" | "very";
export type SupportKind = "continue" | "hint" | "noticing" | "practice" | "reread_section" | "worked_example";

export type SuppressionReason =
  | "answer_entry"
  | "camera_declined"
  | "checkin_on_screen"
  | "cooldown"
  | "gaze_on_content"
  | "insufficient_samples"
  | "no_consent"
  | "poor_quality"
  | "probe_on_screen"
  | "rate_limit"
  | "section_not_visible"
  | "support_paused"
  | "tab_hidden";

/** What a gaze window looked like when the controller evaluated it. */
export type GazeFeatures = {
  /** Face-mesh features, present only when the sensor reports a face pose (a replay does not). */
  face?: FaceFeatures;
  /** Share of the valid samples that fell outside the content section (0 to 1). */
  outsideProportion: number;
  quality: GazeQuality;
  sampleCount: number;
  /** Share of the window's expected samples that were valid estimates (0 to 1). */
  validProportion: number;
  windowMs: number;
};

/** What the face did over a gaze window. Every value is rounded to two decimals. */
export type FaceFeatures = {
  /** Closing and reopening of both eyes, per minute. */
  blinksPerMin: number;
  /** Mean eye openness over the samples with a face. */
  eyeOpenness: number;
  /** Share of the window's expected samples that had a face. */
  faceProportion: number;
  /** Standard deviation of the gaze estimate over the window, in pixels. */
  gazeSpreadPx: number;
  /** Mean head pitch (positive looks down). */
  headPitch: number;
  /** Mean absolute head yaw (0 faces the screen, 0.5 is profile). */
  headTurn: number;
};

/** Which decider proposed a check-in and how strongly. */
type DeciderTrace = {
  id: string;
  score: null | number;
};

/** Why support was paused: the learner chose to, or they left the tab and the camera went off. */
export type PauseReason = "away" | "learner";

/**
 * What the learner did on the page besides reading: switching tabs or windows, typing an answer,
 * going quiet, or scrolling. These are recorded with the session; none of them is gaze.
 */
export type InteractionType =
  "blur_answer" | "focus_answer" | "idle" | "navigate" | "replay_started" | "scroll" | "visibility" | "window";

export type EventPayloads = {
  /** What the learner said they were thinking, with the window it is learned against. */
  attention_label: { features: GazeFeatures | null; learned: boolean; thought: ThoughtState };
  awareness_reported: { priorAwareness: boolean; refersToEventId: string };
  break_response: { choice: "keep_going" | "take_break" };
  break_suggested: { afterMs: number };
  checkin_considered: {
    decider?: DeciderTrace;
    features: GazeFeatures;
    outcome: "suppress" | "trigger";
    reason: string;
    thresholdVersion: string;
  };
  checkin_dismissed: { reason: "not_now" | "timeout" };
  checkin_suppressed: { features: GazeFeatures | null; reason: SuppressionReason; thresholdVersion: string };
  checkin_triggered: {
    cooldownRemainingMs: number;
    features: GazeFeatures;
    reason: string;
    shown: true;
    thresholdVersion: string;
  };
  gaze_window_observed: GazeFeatures;
  /** Legacy fields of v0.2: kept readable, never collected, never used by a decision. */
  goal_set: unknown;
  interaction: { detail?: string; type: InteractionType };
  item_answered: {
    confidence: Confidence | null;
    correct: boolean;
    followsEventId: null | string;
    itemId: string;
    responseMs: number;
  };
  learner_response: { choice: "check_in" | "continue_learning"; to: "checkin" };
  prediction_submitted: unknown;
  probe_deferred: { reason: SuppressionReason; scheduledAtMs: number };
  probe_dismissed: Record<string, never>;
  probe_shown: { actualAtMs: number; scheduledAtMs: null | number };
  reflection: { helped: "no" | "somewhat" | "yes" | null; refersToEventId: null | string; text: null | string };
  section_entered: { index: number; sectionId: string };
  self_caught_drift: Record<string, never>;
  sensor_calibrated: { meanErrorPx: null | number; points: number; quality: GazeQuality };
  /** A pause or resume says whose it was: the learner's, or the page's while the learner was away from the tab. */
  sensor_permission: {
    adultConfirmed?: boolean;
    reason?: PauseReason;
    state: "declined" | "granted" | "paused" | "resumed" | "unavailable";
  };
  session_started: {
    approvedMaterialVersion: string;
    decider?: string;
    lessonId: string;
    plannedDurationMs: number;
    thresholds: Record<string, number>;
    thresholdVersion: string;
  };
  session_summary: { counts: Record<string, number>; endedAtMs: number };
  strategy_enacted: { actionId: null | string; selectedEventId: string; support: SupportKind };
  strategy_planned: unknown;
  strategy_selected: { actionId: null | string; recommended: boolean; support: SupportKind };
  suggestion_response: { accepted: boolean; suggestion: string };
  thought_reported: { state: ThoughtState };
};

export type EventKind = keyof EventPayloads;

export type SessionEvent<K extends EventKind = EventKind> = {
  eventId: string;
  kind: K;
  objectiveId: string;
  origin?: ProbeOrigin;
  payload: EventPayloads[K];
  sectionId?: string;
  sessionId: string;
  tsMs: number;
};

/** Any event, as a discriminated union on `kind`. */
export type AnySessionEvent = { [K in EventKind]: SessionEvent<K> }[EventKind];
