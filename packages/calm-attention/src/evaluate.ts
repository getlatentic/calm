import type { AnySessionEvent, GazeFeatures } from "./events";

import { AdaptiveDecider } from "./adaptive";
import { DEFAULT_TRIGGER } from "./config";
import { HeuristicDecider } from "./decider";
import { LearnerModel } from "./learner";
import { featureVector, fitLogistic, type LabelledWindow, probability } from "./logistic";
import { must } from "./must";

export type LabelledObservation = {
  features: GazeFeatures;
  origin: string;
  session: string;
  /** True when the learner reported thoughts unrelated to the task. */
  unrelated: boolean;
};

/** A window the thought report can be paired with when an older export has no attention_label events. */
const PAIR_WITHIN_MS = 30_000;

type ObservedWindow = { features: GazeFeatures; tsMs: number };

function windowOf(e: AnySessionEvent): null | ObservedWindow {
  if (e.kind === "gaze_window_observed") {
    return { features: e.payload, tsMs: e.tsMs };
  }
  if (e.kind === "checkin_considered") {
    return { features: e.payload.features, tsMs: e.tsMs };
  }
  return null;
}

/**
 * The learner's own answer in this event, with the window it describes: the attention label's own
 * window, or, when the export has no labels (`pairWith` is the latest window), the window just before a thought report.
 */
function labelledFrom(
  e: AnySessionEvent,
  session: string,
  pairWith: null | ObservedWindow,
): LabelledObservation | null {
  const origin = e.origin ?? "random";
  if (e.kind === "attention_label") {
    if (e.payload.features === null || e.payload.thought === "unsure") {
      return null;
    }
    return { features: e.payload.features, unrelated: e.payload.thought === "task_unrelated", origin, session };
  }
  if (e.kind !== "thought_reported" || e.payload.state === "unsure" || pairWith === null) {
    return null;
  }
  if (e.tsMs - pairWith.tsMs > PAIR_WITHIN_MS) {
    return null;
  }
  return { features: pairWith.features, unrelated: e.payload.state === "task_unrelated", origin, session };
}

/** The labelled windows of one exported session: the learner's own answers, each with its window. */
export function observationsOf(sessionId: string, events: readonly AnySessionEvent[]): LabelledObservation[] {
  let lastWindow: null | ObservedWindow = null;
  const hasLabels = events.some((e) => e.kind === "attention_label");
  return events.flatMap((e) => {
    lastWindow = windowOf(e) ?? lastWindow;
    const observation = labelledFrom(e, sessionId, hasLabels ? null : lastWindow);
    return observation === null ? [] : [observation];
  });
}

type ArmResult = {
  arm: string;
  /** Probability that a drift window scores above an on-task window; null for an arm with no score. */
  auc: null | number;
  balancedAccuracy: null | number;
  fn: number;
  fp: number;
  precision: null | number;
  recall: null | number;
  tn: number;
  tp: number;
};

export type Evaluation = {
  arms: ArmResult[];
  /** Why the numbers cannot be trusted yet, or null when there are enough labels of each kind. */
  caution: null | string;
  labels: number;
  onTask: number;
  sessions: number;
  unrelated: number;
};

export const MIN_PER_CLASS = 8;

const ratio = (a: number, b: number): null | number => (b === 0 ? null : a / b);

function pairScore(positive: number, negative: number): number {
  if (positive > negative) {
    return 1;
  }
  return positive === negative ? 0.5 : 0;
}

function auc(scores: readonly { score: number; y: boolean }[]): null | number {
  const pos = scores.filter((s) => s.y);
  const neg = scores.filter((s) => !s.y);
  if (pos.length === 0 || neg.length === 0) {
    return null;
  }
  const wins = pos.reduce((sum, p) => sum + neg.reduce((inner, n) => inner + pairScore(p.score, n.score), 0), 0);
  return wins / (pos.length * neg.length);
}

function summarise(arm: string, rows: readonly { propose: boolean; score: null | number; y: boolean }[]): ArmResult {
  const tp = rows.filter((r) => r.propose && r.y).length;
  const fp = rows.filter((r) => r.propose && !r.y).length;
  const fn = rows.filter((r) => !r.propose && r.y).length;
  const tn = rows.filter((r) => !r.propose && !r.y).length;
  const recall = ratio(tp, tp + fn);
  const specificity = ratio(tn, tn + fp);
  const scored = rows
    .filter((r): r is { propose: boolean; score: number; y: boolean } => r.score !== null)
    .map((r) => ({ score: r.score, y: r.y }));
  return {
    arm,
    tp,
    fp,
    tn,
    fn,
    precision: ratio(tp, tp + fp),
    recall,
    balancedAccuracy: recall === null || specificity === null ? null : (recall + specificity) / 2,
    auc: scored.length === rows.length ? auc(scored) : null,
  };
}

/**
 * Scores each arm against the learner's own answers. The learned arm is fitted on every other
 * label (leave one out), so it is never judged on a window it was trained on.
 */
export function evaluate(observations: readonly LabelledObservation[]): Evaluation {
  const examples: LabelledWindow[] = observations.map((o) => ({
    x: featureVector(o.features),
    y: o.unrelated ? 1 : 0,
    weight: o.origin === "random" ? 1 : 0.5,
  }));
  const fixed = new HeuristicDecider(DEFAULT_TRIGGER);
  const prior = new AdaptiveDecider(new LearnerModel());
  const rows = observations.map((o, i) => {
    const heuristic = fixed.verdict(0, o.features);
    const starting = prior.verdict(0, o.features);
    const model = fitLogistic(examples.filter((_, j) => j !== i));
    const learnedScore = probability(model, must(examples[i], "example").x);
    return {
      y: o.unrelated,
      fixed: { propose: heuristic.propose, score: null },
      prior: { propose: starting.propose, score: starting.score },
      learned: { propose: learnedScore >= 0.5, score: learnedScore },
    };
  });
  const unrelated = observations.filter((o) => o.unrelated).length;
  const onTask = observations.length - unrelated;
  const enough = unrelated >= MIN_PER_CLASS && onTask >= MIN_PER_CLASS;
  return {
    labels: observations.length,
    unrelated,
    onTask,
    sessions: new Set(observations.map((o) => o.session)).size,
    arms: [
      summarise(
        "fixed rule",
        rows.map((r) => ({ ...r.fixed, y: r.y })),
      ),
      summarise(
        "learner model, no history",
        rows.map((r) => ({ ...r.prior, y: r.y })),
      ),
      summarise(
        "learner model, leave-one-out",
        rows.map((r) => ({ ...r.learned, y: r.y })),
      ),
    ],
    caution: enough
      ? null
      : `Only ${unrelated} drift and ${onTask} on-task answers: at least ${MIN_PER_CLASS} of each are needed before these numbers mean anything.`,
  };
}
