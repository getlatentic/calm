import type { ProbeConfig, TriggerConfig } from "./config";
import type { Decider } from "./decider";
import type { GazeQuality, ProbeOrigin } from "./events";
import type { Rect } from "./gaze";
import type { GazeSlot } from "./trail";
import type { LearnerModel } from "./learner";
import type { LessonManifest } from "./lesson";
import type { Random } from "./random";
import type { EventStore } from "./recorder";
import type { SupportOption } from "./support";
import type { Suggestion } from "./suggestions";
import type { Consent } from "./trigger";

export type Overlay =
  | { kind: "probe"; origin: ProbeOrigin }
  | { kind: "awareness"; refersToEventId: string }
  | { kind: "checkin"; shownAtMs: number }
  | { kind: "support"; options: SupportOption[]; cause: "awareness" | "self_caught" }
  | { kind: "noticing"; selectedEventId: string; actionId: string | null; label: string; body: string }
  | { kind: "reflection"; refersToEventId: string; summary: string }
  | { kind: "break"; afterMs: number }
  | { kind: "review" };

export type SensorKind = "camera" | "replay" | "none";

export interface SessionState {
  phase: "idle" | "setup" | "active" | "review";
  overlay: Overlay | null;
  sectionId: string;
  sensor: { kind: SensorKind; consent: Consent; calibration: GazeQuality };
  probesShown: number;
  /** The latest gaze window, rounded to 5%, for the optional readout. Null before one exists. */
  gaze: { validProportion: number; outsideProportion: number; quality: GazeQuality } | null;
  /** The last half-minute of gaze, oldest first, for the readout. Null before the lesson starts. */
  trail: GazeSlot[] | null;
  /** What this learner's history supports changing, shown at the end of the session. */
  suggestions: Suggestion[];
}

/** What the page layer must do on the session's behalf. */
export type Intent =
  | { type: "navigate"; sectionId: string; actionId: string | null }
  | { type: "open_practice"; sectionId: string | null; actionId: string | null };

export interface SessionDeps {
  manifest: LessonManifest;
  sessionId: string;
  now: () => number;
  newId: () => string;
  random: Random;
  store: EventStore;
  trigger?: TriggerConfig;
  probes?: ProbeConfig;
  /** Builds the decider that proposes check-ins. Defaults to the fixed rule. */
  decider?: () => Decider;
  /** What has been learned about this learner so far. A fresh model learns nothing from other people. */
  learner?: LearnerModel;
}

export interface PageContext {
  tabVisible: boolean;
  sectionVisible: boolean;
  answerEntryActive: boolean;
  contentRect: Rect | null;
  /** Where gaze counts as neither on the content nor away from it, such as the chat beside it. */
  neutralRects: Rect[];
}

export interface SessionSummary {
  lessonTitle: string;
  selfCaught: number;
  randomProbes: number;
  checkins: number;
  actionsChosen: string[];
  itemsAnswered: number;
  itemsCorrect: number;
  reflection: string | null;
}
