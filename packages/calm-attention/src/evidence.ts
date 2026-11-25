import type {
  AnySessionEvent,
  Confidence,
  GazeQuality,
  ProbeOrigin,
  SupportKind,
  ThoughtState,
} from "./events";

export interface ObjectiveEvidence {
  objectiveId: string;
  attempted: number;
  correct: number;
  /** Descriptive only: with few items per objective a single answer moves it across a band. */
  accuracy: number;
}

export interface ItemEvidence {
  eventId: string;
  itemId: string;
  sectionId: string | undefined;
  objectiveId: string;
  correct: boolean;
  confidence: Confidence | null;
  tsMs: number;
  followsEventId: string | null;
}

export interface SelectedStrategy {
  eventId: string;
  tsMs: number;
  support: SupportKind;
  actionId: string | null;
  sectionId: string | undefined;
  recommended: boolean;
}

export interface EnactedStrategy {
  eventId: string;
  tsMs: number;
  selectedEventId: string;
  support: SupportKind;
  actionId: string | null;
  sectionId: string | undefined;
}

export interface StrategyEvidence {
  selected: SelectedStrategy[];
  enacted: EnactedStrategy[];
  reflections: { eventId: string; refersToEventId: string | null; helped: "yes" | "somewhat" | "no" | null }[];
  /** Each time the learner moved to a section: with later answers, evidence that a support was acted on. */
  moves: { eventId: string; tsMs: number; sectionId: string | undefined }[];
}

export interface ThoughtReportEvidence {
  eventId: string;
  tsMs: number;
  sectionId: string | undefined;
  origin: ProbeOrigin;
  state: ThoughtState;
  /** Set only when the learner answered the follow-up question. */
  priorAwareness: boolean | undefined;
}

export interface SelfCaughtEvidence {
  eventId: string;
  tsMs: number;
  sectionId: string | undefined;
  /** True when a strategy chosen after this report was also enacted. */
  followedByEnactedStrategy: boolean;
}

export interface CheckInEvidence {
  eventId: string;
  tsMs: number;
  sectionId: string | undefined;
  outcome: "shown" | "dismissed" | "accepted" | "suppressed";
}

export interface AttentionEvidence {
  thoughtReports: ThoughtReportEvidence[];
  selfCaught: SelfCaughtEvidence[];
  checkins: CheckInEvidence[];
  gaze: { calibration: GazeQuality | undefined; triggers: number; suppressed: number; lastQuality: GazeQuality | undefined };
}

export interface Evidence {
  objectives: ObjectiveEvidence[];
  items: ItemEvidence[];
  strategies: StrategyEvidence;
  attention: AttentionEvidence;
}

/** Orders by time, keeping recorded order for equal timestamps. */
function chronological(events: readonly AnySessionEvent[]): AnySessionEvent[] {
  return events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => a.event.tsMs - b.event.tsMs || a.index - b.index)
    .map(({ event }) => event);
}

export function summariseEvidence(events: readonly AnySessionEvent[]): Evidence {
  const ordered = chronological(events);
  const items: ItemEvidence[] = [];
  const selected: SelectedStrategy[] = [];
  const enacted: EnactedStrategy[] = [];
  const reflections: StrategyEvidence["reflections"] = [];
  const moves: StrategyEvidence["moves"] = [];
  const reports: ThoughtReportEvidence[] = [];
  const awareness = new Map<string, boolean>();
  const selfCaught: { eventId: string; tsMs: number; sectionId: string | undefined }[] = [];
  const checkins: CheckInEvidence[] = [];
  const gaze: AttentionEvidence["gaze"] = { calibration: undefined, triggers: 0, suppressed: 0, lastQuality: undefined };

  for (const e of ordered) {
    switch (e.kind) {
      case "item_answered":
        items.push({
          eventId: e.eventId,
          itemId: e.payload.itemId,
          sectionId: e.sectionId,
          objectiveId: e.objectiveId,
          correct: e.payload.correct,
          confidence: e.payload.confidence,
          tsMs: e.tsMs,
          followsEventId: e.payload.followsEventId,
        });
        break;
      case "strategy_selected":
        selected.push({
          eventId: e.eventId,
          tsMs: e.tsMs,
          support: e.payload.support,
          actionId: e.payload.actionId,
          sectionId: e.sectionId,
          recommended: e.payload.recommended,
        });
        break;
      case "strategy_enacted":
        enacted.push({
          eventId: e.eventId,
          tsMs: e.tsMs,
          selectedEventId: e.payload.selectedEventId,
          support: e.payload.support,
          actionId: e.payload.actionId,
          sectionId: e.sectionId,
        });
        break;
      case "section_entered":
        moves.push({ eventId: e.eventId, tsMs: e.tsMs, sectionId: e.sectionId });
        break;
      case "reflection":
        reflections.push({ eventId: e.eventId, refersToEventId: e.payload.refersToEventId, helped: e.payload.helped });
        break;
      case "thought_reported":
        reports.push({
          eventId: e.eventId,
          tsMs: e.tsMs,
          sectionId: e.sectionId,
          origin: e.origin ?? "random",
          state: e.payload.state,
          priorAwareness: undefined,
        });
        break;
      case "awareness_reported":
        awareness.set(e.payload.refersToEventId, e.payload.priorAwareness);
        break;
      case "self_caught_drift":
        selfCaught.push({ eventId: e.eventId, tsMs: e.tsMs, sectionId: e.sectionId });
        break;
      case "checkin_triggered":
        gaze.triggers += 1;
        checkins.push({ eventId: e.eventId, tsMs: e.tsMs, sectionId: e.sectionId, outcome: "shown" });
        break;
      case "checkin_dismissed":
        checkins.push({ eventId: e.eventId, tsMs: e.tsMs, sectionId: e.sectionId, outcome: "dismissed" });
        break;
      case "learner_response":
        if (e.payload.choice === "check_in") {
          checkins.push({ eventId: e.eventId, tsMs: e.tsMs, sectionId: e.sectionId, outcome: "accepted" });
        }
        break;
      case "checkin_suppressed":
        gaze.suppressed += 1;
        checkins.push({ eventId: e.eventId, tsMs: e.tsMs, sectionId: e.sectionId, outcome: "suppressed" });
        break;
      case "sensor_calibrated":
        gaze.calibration = e.payload.quality;
        break;
      case "gaze_window_observed":
        gaze.lastQuality = e.payload.quality;
        break;
      default:
        break;
    }
  }

  const byObjective = new Map<string, { attempted: number; correct: number }>();
  for (const item of items) {
    const entry = byObjective.get(item.objectiveId) ?? { attempted: 0, correct: 0 };
    entry.attempted += 1;
    if (item.correct) entry.correct += 1;
    byObjective.set(item.objectiveId, entry);
  }
  const objectives: ObjectiveEvidence[] = [...byObjective.entries()].map(([objectiveId, { attempted, correct }]) => ({
    objectiveId,
    attempted,
    correct,
    accuracy: correct / attempted,
  }));

  const thoughtReports = reports.map((r) => ({ ...r, priorAwareness: awareness.get(r.eventId) }));
  const selfCaughtEvidence: SelfCaughtEvidence[] = selfCaught.map((entry, i) => {
    const until = selfCaught[i + 1]?.tsMs ?? Number.POSITIVE_INFINITY;
    const followed = enacted.some((act) => {
      const choice = selected.find((s) => s.eventId === act.selectedEventId);
      return choice !== undefined && choice.tsMs > entry.tsMs && act.tsMs > entry.tsMs && act.tsMs < until;
    });
    return { ...entry, followedByEnactedStrategy: followed };
  });

  return {
    objectives,
    items,
    strategies: { selected, enacted, reflections, moves },
    attention: { thoughtReports, selfCaught: selfCaughtEvidence, checkins, gaze },
  };
}
