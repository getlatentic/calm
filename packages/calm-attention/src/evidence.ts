import type {
  AnySessionEvent,
  Confidence,
  EventKind,
  GazeQuality,
  ProbeOrigin,
  SupportKind,
  ThoughtState,
} from "./events";

export type ObjectiveEvidence = {
  /** Descriptive only: with few items per objective a single answer moves it across a band. */
  accuracy: number;
  attempted: number;
  correct: number;
  objectiveId: string;
};

export type ItemEvidence = {
  confidence: Confidence | null;
  correct: boolean;
  eventId: string;
  followsEventId: null | string;
  itemId: string;
  objectiveId: string;
  sectionId: string | undefined;
  tsMs: number;
};

type SelectedStrategy = {
  actionId: null | string;
  eventId: string;
  recommended: boolean;
  sectionId: string | undefined;
  support: SupportKind;
  tsMs: number;
};

type EnactedStrategy = {
  actionId: null | string;
  eventId: string;
  sectionId: string | undefined;
  selectedEventId: string;
  support: SupportKind;
  tsMs: number;
};

export type StrategyEvidence = {
  enacted: EnactedStrategy[];
  /** Each time the learner moved to a section: with later answers, evidence that a support was acted on. */
  moves: { eventId: string; sectionId: string | undefined; tsMs: number }[];
  reflections: { eventId: string; helped: "no" | "somewhat" | "yes" | null; refersToEventId: null | string }[];
  selected: SelectedStrategy[];
};

type ThoughtReportEvidence = {
  eventId: string;
  origin: ProbeOrigin;
  /** Set only when the learner answered the follow-up question. */
  priorAwareness: boolean | undefined;
  sectionId: string | undefined;
  state: ThoughtState;
  tsMs: number;
};

type SelfCaughtEvidence = {
  eventId: string;
  /** True when a strategy chosen after this report was also enacted. */
  followedByEnactedStrategy: boolean;
  sectionId: string | undefined;
  tsMs: number;
};

type CheckInEvidence = {
  eventId: string;
  outcome: "accepted" | "dismissed" | "shown" | "suppressed";
  sectionId: string | undefined;
  tsMs: number;
};

export type AttentionEvidence = {
  checkins: CheckInEvidence[];
  gaze: {
    calibration: GazeQuality | undefined;
    lastQuality: GazeQuality | undefined;
    suppressed: number;
    triggers: number;
  };
  selfCaught: SelfCaughtEvidence[];
  thoughtReports: ThoughtReportEvidence[];
};

export type Evidence = {
  attention: AttentionEvidence;
  items: ItemEvidence[];
  objectives: ObjectiveEvidence[];
  strategies: StrategyEvidence;
};

/** Orders by time, keeping recorded order for equal timestamps. */
function chronological(events: readonly AnySessionEvent[]): AnySessionEvent[] {
  return events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => a.event.tsMs - b.event.tsMs || a.index - b.index)
    .map(({ event }) => event);
}

type OfKind<K extends EventKind> = Extract<AnySessionEvent, { kind: K }>;

function ofKind<K extends EventKind>(events: readonly AnySessionEvent[], kind: K): OfKind<K>[] {
  return events.filter((e): e is OfKind<K> => e.kind === kind);
}

function itemEvidence(events: readonly AnySessionEvent[]): ItemEvidence[] {
  return ofKind(events, "item_answered").map((e) => ({
    eventId: e.eventId,
    itemId: e.payload.itemId,
    sectionId: e.sectionId,
    objectiveId: e.objectiveId,
    correct: e.payload.correct,
    confidence: e.payload.confidence,
    tsMs: e.tsMs,
    followsEventId: e.payload.followsEventId,
  }));
}

function strategyEvidence(events: readonly AnySessionEvent[]): StrategyEvidence {
  return {
    selected: ofKind(events, "strategy_selected").map((e) => ({
      eventId: e.eventId,
      tsMs: e.tsMs,
      support: e.payload.support,
      actionId: e.payload.actionId,
      sectionId: e.sectionId,
      recommended: e.payload.recommended,
    })),
    enacted: ofKind(events, "strategy_enacted").map((e) => ({
      eventId: e.eventId,
      tsMs: e.tsMs,
      selectedEventId: e.payload.selectedEventId,
      support: e.payload.support,
      actionId: e.payload.actionId,
      sectionId: e.sectionId,
    })),
    reflections: ofKind(events, "reflection").map((e) => ({
      eventId: e.eventId,
      refersToEventId: e.payload.refersToEventId,
      helped: e.payload.helped,
    })),
    moves: ofKind(events, "section_entered").map((e) => ({ eventId: e.eventId, tsMs: e.tsMs, sectionId: e.sectionId })),
  };
}

function objectiveEvidence(items: readonly ItemEvidence[]): ObjectiveEvidence[] {
  const byObjective = new Map<string, { attempted: number; correct: number }>();
  items.forEach((item) => {
    const entry = byObjective.get(item.objectiveId) ?? { attempted: 0, correct: 0 };
    entry.attempted += 1;
    if (item.correct) {
      entry.correct += 1;
    }
    byObjective.set(item.objectiveId, entry);
  });
  return [...byObjective.entries()].map(([objectiveId, { attempted, correct }]) => ({
    objectiveId,
    attempted,
    correct,
    accuracy: correct / attempted,
  }));
}

function thoughtReportEvidence(events: readonly AnySessionEvent[]): ThoughtReportEvidence[] {
  const awareness = new Map(
    ofKind(events, "awareness_reported").map((e) => [e.payload.refersToEventId, e.payload.priorAwareness] as const),
  );
  return ofKind(events, "thought_reported").map((e) => ({
    eventId: e.eventId,
    tsMs: e.tsMs,
    sectionId: e.sectionId,
    origin: e.origin ?? "random",
    state: e.payload.state,
    priorAwareness: awareness.get(e.eventId),
  }));
}

function selfCaughtEvidence(events: readonly AnySessionEvent[], strategies: StrategyEvidence): SelfCaughtEvidence[] {
  const caught = ofKind(events, "self_caught_drift").map((e) => ({
    eventId: e.eventId,
    tsMs: e.tsMs,
    sectionId: e.sectionId,
  }));
  return caught.map((entry, i) => {
    const until = caught[i + 1]?.tsMs ?? Number.POSITIVE_INFINITY;
    const followed = strategies.enacted.some((act) => {
      const choice = strategies.selected.find((s) => s.eventId === act.selectedEventId);
      return choice !== undefined && choice.tsMs > entry.tsMs && act.tsMs > entry.tsMs && act.tsMs < until;
    });
    return { ...entry, followedByEnactedStrategy: followed };
  });
}

function checkinOutcome(e: AnySessionEvent): CheckInEvidence["outcome"] | null {
  switch (e.kind) {
    case "checkin_dismissed":
      return "dismissed";
    case "checkin_suppressed":
      return "suppressed";
    case "checkin_triggered":
      return "shown";
    case "learner_response":
      return e.payload.choice === "check_in" ? "accepted" : null;
    default:
      return null;
  }
}

function checkinEvidence(events: readonly AnySessionEvent[]): CheckInEvidence[] {
  return events.flatMap((e) => {
    const outcome = checkinOutcome(e);
    return outcome === null ? [] : [{ eventId: e.eventId, tsMs: e.tsMs, sectionId: e.sectionId, outcome }];
  });
}

function gazeEvidence(events: readonly AnySessionEvent[]): AttentionEvidence["gaze"] {
  return {
    calibration: ofKind(events, "sensor_calibrated").at(-1)?.payload.quality,
    triggers: ofKind(events, "checkin_triggered").length,
    suppressed: ofKind(events, "checkin_suppressed").length,
    lastQuality: ofKind(events, "gaze_window_observed").at(-1)?.payload.quality,
  };
}

export function summariseEvidence(events: readonly AnySessionEvent[]): Evidence {
  const ordered = chronological(events);
  const items = itemEvidence(ordered);
  const strategies = strategyEvidence(ordered);
  return {
    objectives: objectiveEvidence(items),
    items,
    strategies,
    attention: {
      thoughtReports: thoughtReportEvidence(ordered),
      selfCaught: selfCaughtEvidence(ordered, strategies),
      checkins: checkinEvidence(ordered),
      gaze: gazeEvidence(ordered),
    },
  };
}
