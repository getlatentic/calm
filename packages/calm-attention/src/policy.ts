import type { ItemEvidence } from "./evidence";
import type { View } from "./view";

import { type ActionKind, type ApprovedCatalog, findAction } from "./catalog";

type RecommendationKind =
  | "acknowledge_refocus"
  | "extend"
  | "offer_alternative_practice"
  | "offer_noticing_support"
  | "offer_reflection"
  | "offer_section_recap"
  | "reinforce"
  | "remediate";

export type Recommendation = {
  /** An approved action to offer; absent only for an acknowledgement, which is not material. */
  actionId?: string;
  /** The events the reason rests on. */
  evidence: string[];
  kind: RecommendationKind;
  objectiveId?: string;
  /** Why, for the audit trail. Not learner-facing copy. */
  reason: string;
  sectionId?: string;
};

export type Decision = {
  /** Every recommendation is optional: the learner can always carry on. */
  continueAlwaysAvailable: true;
  mode: View["mode"];
  recommendations: Recommendation[];
};

/** CALM mastery bands: below 50% remediate, 50% to below 75% reinforce, 75% and above extend. */
export function masteryBand(accuracy: number): "extend" | "reinforce" | "remediate" {
  if (accuracy < 0.5) {
    return "remediate";
  }
  if (accuracy < 0.75) {
    return "reinforce";
  }
  return "extend";
}

/** The number of random-probe reports of unnoticed drift after which noticing support is offered. */
const REPEATED_UNAWARE_REPORTS = 2;

const KINDS_FOR_BAND = {
  remediate: ["recap", "reread"],
  reinforce: ["practice"],
  extend: ["extension"],
} as const satisfies Record<ReturnType<typeof masteryBand>, readonly ActionKind[]>;

function masteryRecommendations(view: View, catalog: ApprovedCatalog): Recommendation[] {
  return view.objectives.flatMap((objective) => {
    const band = masteryBand(objective.accuracy);
    const action = findAction(catalog, { kind: KINDS_FOR_BAND[band], objectiveId: objective.objectiveId });
    if (action === undefined) {
      return [];
    }
    return [
      {
        kind: band,
        actionId: action.id,
        objectiveId: objective.objectiveId,
        ...(action.sectionId === undefined ? {} : { sectionId: action.sectionId }),
        reason: `${objective.correct} of ${objective.attempted} correct on this objective`,
        evidence: [],
      },
    ];
  });
}

/** The latest wrong answer in each section, when nothing enacted since. */
function unresolvedErrors(view: Exclude<View, { mode: "S0" }>): ItemEvidence[] {
  const latest = new Map<string, ItemEvidence>();
  view.items.forEach((item) => {
    if (item.sectionId === undefined) {
      return;
    }
    if (item.correct) {
      latest.delete(item.sectionId);
    } else {
      latest.set(item.sectionId, item);
    }
  });
  return [...latest.values()].filter(
    (item) => !view.strategies.enacted.some((s) => s.sectionId === item.sectionId && s.tsMs > item.tsMs),
  );
}

type DuringTaskView = Exclude<View, { mode: "S0" }>;

function alternativePracticeRecommendations(view: DuringTaskView, catalog: ApprovedCatalog): Recommendation[] {
  return unresolvedErrors(view).flatMap((item) => {
    const action =
      findAction(catalog, {
        kind: ["practice", "hint"],
        ...(item.sectionId === undefined ? {} : { sectionId: item.sectionId }),
      }) ??
      findAction(catalog, {
        kind: ["recap", "reread"],
        ...(item.sectionId === undefined ? {} : { sectionId: item.sectionId }),
      });
    if (action === undefined) {
      return [];
    }
    return [
      {
        kind: "offer_alternative_practice" as const,
        actionId: action.id,
        ...(item.sectionId === undefined ? {} : { sectionId: item.sectionId }),
        objectiveId: item.objectiveId,
        reason: "a wrong answer in this section, with no strategy enacted since",
        evidence: [item.eventId],
      },
    ];
  });
}

function reflectionRecommendations(view: DuringTaskView): Recommendation[] {
  return view.strategies.enacted.flatMap((act) => {
    const reflected = view.strategies.reflections.some((r) => r.refersToEventId === act.eventId);
    // Post-action evidence is what the learner did next, wherever it was: their next answers, or a
    // move to another section. Practice sits in its own section, apart from the section a reread
    // sent them back to. Choosing to carry on gives nothing to ask about.
    const after = [...view.items, ...view.strategies.moves].filter((e) => e.tsMs > act.tsMs);
    if (act.support === "continue" || reflected || after.length === 0) {
      return [];
    }
    return [
      {
        kind: "offer_reflection" as const,
        ...(act.sectionId === undefined ? {} : { sectionId: act.sectionId }),
        reason: "a strategy was enacted and the learner has since moved on",
        evidence: [act.eventId, ...after.map((e) => e.eventId)],
      },
    ];
  });
}

function duringTaskRecommendations(view: DuringTaskView, catalog: ApprovedCatalog): Recommendation[] {
  return [...alternativePracticeRecommendations(view, catalog), ...reflectionRecommendations(view)];
}

type AttentionView = Extract<View, { mode: "S2" }>;

const isDefined = (value: string | undefined): value is string => value !== undefined;

function recapRecommendations(view: AttentionView, catalog: ApprovedCatalog): Recommendation[] {
  const { thoughtReports, selfCaught } = view.attention;
  const driftSections = new Set(
    [
      ...thoughtReports.filter((r) => r.state === "task_unrelated").map((r) => r.sectionId),
      ...selfCaught.map((c) => c.sectionId),
    ].filter(isDefined),
  );
  return [...driftSections].flatMap((sectionId) => {
    const errors = view.items.filter((i) => i.sectionId === sectionId && !i.correct);
    const action = findAction(catalog, { kind: ["recap", "reread"], sectionId });
    if (errors.length === 0 || action === undefined) {
      return [];
    }
    const reports = [
      ...thoughtReports.filter((r) => r.sectionId === sectionId && r.state === "task_unrelated").map((r) => r.eventId),
      ...selfCaught.filter((c) => c.sectionId === sectionId).map((c) => c.eventId),
    ];
    return [
      {
        kind: "offer_section_recap" as const,
        actionId: action.id,
        sectionId,
        reason: "a reported drift and a wrong answer in the same section",
        evidence: [...reports, ...errors.map((e) => e.eventId)],
      },
    ];
  });
}

function noticingRecommendations(view: AttentionView, catalog: ApprovedCatalog): Recommendation[] {
  const unaware = view.attention.thoughtReports.filter(
    (r) => r.origin === "random" && r.state === "task_unrelated" && r.priorAwareness === false,
  );
  const noticing = findAction(catalog, { kind: "noticing_support" });
  if (unaware.length < REPEATED_UNAWARE_REPORTS || noticing === undefined) {
    return [];
  }
  return [
    {
      kind: "offer_noticing_support",
      actionId: noticing.id,
      reason: "random probes repeatedly caught thoughts that had drifted without being noticed",
      evidence: unaware.map((r) => r.eventId),
    },
  ];
}

function refocusRecommendations(view: AttentionView): Recommendation[] {
  return view.attention.selfCaught
    .filter((caught) => caught.followedByEnactedStrategy)
    .map((caught) => ({
      kind: "acknowledge_refocus" as const,
      ...(caught.sectionId === undefined ? {} : { sectionId: caught.sectionId }),
      reason: "the learner caught a drift and carried out the support they chose",
      evidence: [caught.eventId],
    }));
}

function attentionRecommendations(view: AttentionView, catalog: ApprovedCatalog): Recommendation[] {
  return [
    ...recapRecommendations(view, catalog),
    ...noticingRecommendations(view, catalog),
    ...refocusRecommendations(view),
  ];
}

/**
 * Recommends from the approved catalog only. Gaze check-in context is never an input here:
 * a trigger asks a neutral question, and only what the learner reports can shape a recommendation.
 */
export function decide(mode: View["mode"], view: View, catalog: ApprovedCatalog): Decision {
  if (view.mode !== mode) {
    throw new Error(`a ${view.mode} view cannot be decided as ${mode}`);
  }
  const recommendations = masteryRecommendations(view, catalog);
  if (view.mode !== "S0") {
    recommendations.push(...duringTaskRecommendations(view, catalog));
  }
  if (view.mode === "S2") {
    recommendations.push(...attentionRecommendations(view, catalog));
  }
  return { mode, recommendations, continueAlwaysAvailable: true };
}
