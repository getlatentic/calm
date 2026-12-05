/** The event contract of a session: every observation and choice is one SessionEvent. */

/** The evidence a policy mode may read: S0 mastery only, S1 adds during-task support, S2 adds attention. */
export type Mode = "S0" | "S1" | "S2";
export type ProbeOrigin = "random" | "detector_triggered" | "self_caught";
export type ThoughtState = "task_related" | "task_unrelated" | "unsure";
export type GazeQuality = "valid" | "poor" | "missing" | "declined";
export type Confidence = "not_very" | "somewhat" | "very";
export type SupportKind = "continue" | "reread_section" | "worked_example" | "practice" | "hint" | "noticing";

export type SuppressionReason =
  | "no_consent"
  | "camera_declined"
  | "support_paused"
  | "poor_quality"
  | "tab_hidden"
  | "section_not_visible"
  | "answer_entry"
  | "probe_on_screen"
  | "checkin_on_screen"
  | "cooldown"
  | "rate_limit"
  | "insufficient_samples"
  | "gaze_on_content";

/** What a gaze window looked like when the controller evaluated it. */
export type GazeFeatures = {
  windowMs: number;
  sampleCount: number;
  /** Share of the window's expected samples that were valid estimates (0 to 1). */
  validProportion: number;
  /** Share of the valid samples that fell outside the content section (0 to 1). */
  outsideProportion: number;
  quality: GazeQuality;
  /** Face-mesh features, present only when the sensor reports a face pose (a replay does not). */
  face?: FaceFeatures;
}

/** What the face did over a gaze window. Every value is rounded to two decimals. */
export type FaceFeatures = {
  /** Share of the window's expected samples that had a face. */
  faceProportion: number;
  /** Mean absolute head yaw (0 faces the screen, 0.5 is profile). */
  headTurn: number;
  /** Mean head pitch (positive looks down). */
  headPitch: number;
  /** Mean eye openness over the samples with a face. */
  eyeOpenness: number;
  /** Closing and reopening of both eyes, per minute. */
  blinksPerMin: number;
  /** Standard deviation of the gaze estimate over the window, in pixels. */
  gazeSpreadPx: number;
}

/** Which decider proposed a check-in and how strongly. */
export type DeciderTrace = {
  id: string;
  score: number | null;
}

/** Why support was paused: the learner chose to, or they left the tab and the camera went off. */
export type PauseReason = "learner" | "away";

/**
 * What the learner did on the page besides reading: switching tabs or windows, typing an answer,
 * going quiet, or scrolling. These are recorded with the session; none of them is gaze.
 */
export type InteractionType = "navigate" | "visibility" | "focus_answer" | "blur_answer" | "replay_started" | "window" | "idle" | "scroll";

export type EventPayloads = {
  session_started: { lessonId: string; approvedMaterialVersion: string; plannedDurationMs: number; thresholdVersion: string; thresholds: Record<string, number>; decider?: string };
  /** A pause or resume says whose it was: the learner's, or the page's while the learner was away from the tab. */
  sensor_permission: { state: "granted" | "declined" | "unavailable" | "paused" | "resumed"; adultConfirmed?: boolean; reason?: PauseReason };
  sensor_calibrated: { quality: GazeQuality; meanErrorPx: number | null; points: number };
  section_entered: { sectionId: string; index: number };
  interaction: { type: InteractionType; detail?: string };
  self_caught_drift: Record<string, never>;
  probe_shown: { scheduledAtMs: number | null; actualAtMs: number };
  probe_deferred: { scheduledAtMs: number; reason: SuppressionReason };
  probe_dismissed: Record<string, never>;
  thought_reported: { state: ThoughtState };
  awareness_reported: { priorAwareness: boolean; refersToEventId: string };
  gaze_window_observed: GazeFeatures;
  /** What the learner said they were thinking, with the window it is learned against. */
  attention_label: { thought: ThoughtState; features: GazeFeatures | null; learned: boolean };
  break_suggested: { afterMs: number };
  break_response: { choice: "take_break" | "keep_going" };
  suggestion_response: { suggestion: string; accepted: boolean };
  checkin_considered: { features: GazeFeatures; outcome: "trigger" | "suppress"; reason: string; thresholdVersion: string; decider?: DeciderTrace };
  checkin_triggered: { reason: string; features: GazeFeatures; thresholdVersion: string; cooldownRemainingMs: number; shown: true };
  checkin_dismissed: { reason: "not_now" | "timeout" };
  checkin_suppressed: { reason: SuppressionReason; features: GazeFeatures | null; thresholdVersion: string };
  learner_response: { to: "checkin"; choice: "check_in" | "continue_learning" };
  strategy_selected: { support: SupportKind; actionId: string | null; recommended: boolean };
  strategy_enacted: { support: SupportKind; actionId: string | null; selectedEventId: string };
  item_answered: { itemId: string; correct: boolean; confidence: Confidence | null; responseMs: number; followsEventId: string | null };
  reflection: { helped: "yes" | "somewhat" | "no" | null; text: string | null; refersToEventId: string | null };
  session_summary: { endedAtMs: number; counts: Record<string, number> };
  /** Legacy fields of v0.2: kept readable, never collected, never used by a decision. */
  goal_set: unknown;
  prediction_submitted: unknown;
  strategy_planned: unknown;
}

export type EventKind = keyof EventPayloads;

export const EVENT_KINDS: readonly EventKind[] = [
  "session_started",
  "sensor_permission",
  "sensor_calibrated",
  "section_entered",
  "interaction",
  "self_caught_drift",
  "probe_shown",
  "probe_deferred",
  "probe_dismissed",
  "thought_reported",
  "awareness_reported",
  "gaze_window_observed",
  "attention_label",
  "break_suggested",
  "break_response",
  "suggestion_response",
  "checkin_considered",
  "checkin_triggered",
  "checkin_dismissed",
  "checkin_suppressed",
  "learner_response",
  "strategy_selected",
  "strategy_enacted",
  "item_answered",
  "reflection",
  "session_summary",
  "goal_set",
  "prediction_submitted",
  "strategy_planned",
];

export type SessionEvent<K extends EventKind = EventKind> = {
  eventId: string;
  sessionId: string;
  tsMs: number;
  objectiveId: string;
  sectionId?: string;
  kind: K;
  origin?: ProbeOrigin;
  payload: EventPayloads[K];
}

/** Any event, as a discriminated union on `kind`. */
export type AnySessionEvent = { [K in EventKind]: SessionEvent<K> }[EventKind];

export function isEventKind(value: unknown): value is EventKind {
  return typeof value === "string" && (EVENT_KINDS as readonly string[]).includes(value);
}

function hasIds(e: Record<string, unknown>): boolean {
  return typeof e.eventId === "string" && typeof e.sessionId === "string" && typeof e.objectiveId === "string";
}

function hasTimeKindAndPayload(e: Record<string, unknown>): boolean {
  const timed = typeof e.tsMs === "number" && Number.isFinite(e.tsMs);
  return timed && isEventKind(e.kind) && typeof e.payload === "object" && e.payload !== null;
}

/** Reads exported JSON back into events; rejects anything that is not an event list. */
export function parseEvents(raw: unknown): AnySessionEvent[] {
  if (!Array.isArray(raw)) throw new Error("events must be an array");
  return raw.map((item, index) => {
    if (typeof item !== "object" || item === null) throw new Error(`event ${index} is not an object`);
    const e = item as Record<string, unknown>;
    if (!hasIds(e) || !hasTimeKindAndPayload(e)) throw new Error(`event ${index} does not match the event contract`);
    return e as unknown as AnySessionEvent;
  });
}
