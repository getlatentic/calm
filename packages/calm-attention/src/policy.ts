import { findAction, type ApprovedCatalog } from "./catalog";
import type { ItemEvidence } from "./evidence";
import type { View } from "./view";

export type RecommendationKind =
  | "remediate"
  | "reinforce"
  | "extend"
  | "offer_alternative_practice"
  | "offer_reflection"
  | "offer_section_recap"
  | "offer_noticing_support"
  | "acknowledge_refocus";

export interface Recommendation {
  kind: RecommendationKind;
  /** An approved action to offer; absent only for an acknowledgement, which is not material. */
  actionId?: string;
  sectionId?: string;
  objectiveId?: string;
  /** Why, for the audit trail. Not learner-facing copy. */
  reason: string;
  /** The events the reason rests on. */
  evidence: string[];
}

export interface Decision {
  mode: View["mode"];
  recommendations: Recommendation[];
  /** Every recommendation is optional: the learner can always carry on. */
  continueAlwaysAvailable: true;
}

/** CALM mastery bands: below 50% remediate, 50% to below 75% reinforce, 75% and above extend. */
export function masteryBand(accuracy: number): "remediate" | "reinforce" | "extend" {
  if (accuracy < 0.5) return "remediate";
  if (accuracy < 0.75) return "reinforce";
  return "extend";
}

/** The number of random-probe reports of unnoticed drift after which noticing support is offered. */
export const REPEATED_UNAWARE_REPORTS = 2;

function masteryRecommendations(view: View, catalog: ApprovedCatalog): Recommendation[] {
  const out: Recommendation[] = [];
  for (const objective of view.objectives) {
    const band = masteryBand(objective.accuracy);
    const kinds = band === "remediate" ? (["recap", "reread"] as const) : band === "reinforce" ? (["practice"] as const) : (["extension"] as const);
    const action = findAction(catalog, { kind: kinds, objectiveId: objective.objectiveId });
    if (action === undefined) continue;
    out.push({
      kind: band,
      actionId: action.id,
      objectiveId: objective.objectiveId,
      ...(action.sectionId !== undefined ? { sectionId: action.sectionId } : {}),
      reason: `${objective.correct} of ${objective.attempted} correct on this objective`,
      evidence: [],
    });
  }
  return out;
}

/** The latest wrong answer in each section, when nothing enacted since. */
function unresolvedErrors(view: Exclude<View, { mode: "S0" }>): ItemEvidence[] {
  const latest = new Map<string, ItemEvidence>();
  for (const item of view.items) {
    if (item.sectionId === undefined) continue;
    if (!item.correct) latest.set(item.sectionId, item);
    else latest.delete(item.sectionId);
  }
  return [...latest.values()].filter(
    (item) => !view.strategies.enacted.some((s) => s.sectionId === item.sectionId && s.tsMs > item.tsMs),
  );
}

function duringTaskRecommendations(view: Exclude<View, { mode: "S0" }>, catalog: ApprovedCatalog): Recommendation[] {
  const out: Recommendation[] = [];
  for (const item of unresolvedErrors(view)) {
    const action =
      findAction(catalog, { kind: ["practice", "hint"], sectionId: item.sectionId }) ??
      findAction(catalog, { kind: ["recap", "reread"], sectionId: item.sectionId });
    if (action === undefined) continue;
    out.push({
      kind: "offer_alternative_practice",
      actionId: action.id,
      ...(item.sectionId !== undefined ? { sectionId: item.sectionId } : {}),
      objectiveId: item.objectiveId,
      reason: "a wrong answer in this section, with no strategy enacted since",
      evidence: [item.eventId],
    });
  }
  for (const act of view.strategies.enacted) {
    const reflected = view.strategies.reflections.some((r) => r.refersToEventId === act.eventId);
    // Post-action evidence is what the learner did next, wherever it was: their next answers, or a
    // move to another section. Practice sits in its own section, apart from the section a reread
    // sent them back to. Choosing to carry on gives nothing to ask about.
    const after = [...view.items, ...view.strategies.moves].filter((e) => e.tsMs > act.tsMs);
    if (act.support === "continue" || reflected || after.length === 0) continue;
    out.push({
      kind: "offer_reflection",
      ...(act.sectionId !== undefined ? { sectionId: act.sectionId } : {}),
      reason: "a strategy was enacted and the learner has since moved on",
      evidence: [act.eventId, ...after.map((e) => e.eventId)],
    });
  }
  return out;
}

function attentionRecommendations(view: Extract<View, { mode: "S2" }>, catalog: ApprovedCatalog): Recommendation[] {
  const out: Recommendation[] = [];
  const { thoughtReports, selfCaught } = view.attention;

  const driftSections = new Set<string>();
  for (const report of thoughtReports) {
    if (report.state === "task_unrelated" && report.sectionId !== undefined) driftSections.add(report.sectionId);
  }
  for (const caught of selfCaught) if (caught.sectionId !== undefined) driftSections.add(caught.sectionId);
  for (const sectionId of driftSections) {
    const errors = view.items.filter((i) => i.sectionId === sectionId && !i.correct);
    const action = findAction(catalog, { kind: ["recap", "reread"], sectionId });
    if (errors.length === 0 || action === undefined) continue;
    const reports = [
      ...thoughtReports.filter((r) => r.sectionId === sectionId && r.state === "task_unrelated").map((r) => r.eventId),
      ...selfCaught.filter((c) => c.sectionId === sectionId).map((c) => c.eventId),
    ];
    out.push({
      kind: "offer_section_recap",
      actionId: action.id,
      sectionId,
      reason: "a reported drift and a wrong answer in the same section",
      evidence: [...reports, ...errors.map((e) => e.eventId)],
    });
  }

  const unaware = thoughtReports.filter(
    (r) => r.origin === "random" && r.state === "task_unrelated" && r.priorAwareness === false,
  );
  const noticing = findAction(catalog, { kind: "noticing_support" });
  if (unaware.length >= REPEATED_UNAWARE_REPORTS && noticing !== undefined) {
    out.push({
      kind: "offer_noticing_support",
      actionId: noticing.id,
      reason: "random probes repeatedly caught thoughts that had drifted without being noticed",
      evidence: unaware.map((r) => r.eventId),
    });
  }

  for (const caught of selfCaught) {
    if (!caught.followedByEnactedStrategy) continue;
    out.push({
      kind: "acknowledge_refocus",
      ...(caught.sectionId !== undefined ? { sectionId: caught.sectionId } : {}),
      reason: "the learner caught a drift and carried out the support they chose",
      evidence: [caught.eventId],
    });
  }
  return out;
}

/**
 * Recommends from the approved catalog only. Gaze check-in context is never an input here:
 * a trigger asks a neutral question, and only what the learner reports can shape a recommendation.
 */
export function decide(mode: View["mode"], view: View, catalog: ApprovedCatalog): Decision {
  if (view.mode !== mode) throw new Error(`a ${view.mode} view cannot be decided as ${mode}`);
  const recommendations = masteryRecommendations(view, catalog);
  if (view.mode !== "S0") recommendations.push(...duringTaskRecommendations(view, catalog));
  if (view.mode === "S2") recommendations.push(...attentionRecommendations(view, catalog));
  return { mode, recommendations, continueAlwaysAvailable: true };
}
