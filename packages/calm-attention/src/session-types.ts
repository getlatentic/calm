import type { ProbeConfig, TriggerConfig } from "./config";
import type { Decider } from "./decider";
import type { GazeQuality, ProbeOrigin } from "./events";
import type { Rect } from "./gaze";
import type { LearnerModel } from "./learner";
import type { LessonManifest } from "./lesson";
import type { Random } from "./random";
import type { EventStore } from "./recorder";
import type { Suggestion } from "./suggestions";
import type { SupportOption } from "./support";
import type { GazeSlot } from "./trail";
import type { Consent } from "./trigger";

export type Overlay =
  | { actionId: null | string; body: string; kind: "noticing"; label: string; selectedEventId: string; }
  | { afterMs: number; kind: "break"; }
  | { cause: "awareness" | "self_caught"; kind: "support"; options: SupportOption[]; }
  | { kind: "awareness"; refersToEventId: string }
  | { kind: "checkin"; shownAtMs: number }
  | { kind: "probe"; origin: ProbeOrigin }
  | { kind: "reflection"; refersToEventId: string; summary: string }
  | { kind: "review" };

export type SensorKind = "camera" | "none" | "replay";

export type SessionState = {
  /** The latest gaze window, rounded to 5%, for the optional readout. Null before one exists. */
  gaze: null | { outsideProportion: number; quality: GazeQuality; validProportion: number; };
  overlay: null | Overlay;
  phase: "active" | "idle" | "review" | "setup";
  probesShown: number;
  sectionId: string;
  sensor: { calibration: GazeQuality; consent: Consent; kind: SensorKind; };
  /** What this learner's history supports changing, shown at the end of the session. */
  suggestions: Suggestion[];
  /** The last half-minute of gaze, oldest first, for the readout. Null before the lesson starts. */
  trail: GazeSlot[] | null;
}

/** What the page layer must do on the session's behalf. */
export type Intent =
  | { actionId: null | string; sectionId: null | string; type: "open_practice"; }
  | { actionId: null | string; sectionId: string; type: "navigate"; };

export type SessionDeps = {
  /** Builds the decider that proposes check-ins. Defaults to the fixed rule. */
  decider?: () => Decider;
  /** What has been learned about this learner so far. A fresh model learns nothing from other people. */
  learner?: LearnerModel;
  manifest: LessonManifest;
  newId: () => string;
  now: () => number;
  probes?: ProbeConfig;
  random: Random;
  sessionId: string;
  store: EventStore;
  trigger?: TriggerConfig;
}

export type PageContext = {
  answerEntryActive: boolean;
  contentRect: null | Rect;
  /** Where gaze counts as neither on the content nor away from it, such as the chat beside it. */
  neutralRects: Rect[];
  sectionVisible: boolean;
  tabVisible: boolean;
}

export type SessionSummary = {
  actionsChosen: string[];
  checkins: number;
  itemsAnswered: number;
  itemsCorrect: number;
  lessonTitle: string;
  randomProbes: number;
  reflection: null | string;
  selfCaught: number;
}
