import type { GazeFeatures } from "./events";

/** The window statistics a learner model reads, each scaled to roughly 0 to 1. */
export const FEATURE_NAMES = [
  "outside",
  "lostGaze",
  "faceAbsent",
  "headTurn",
  "eyesClosed",
  "spread",
  "blinks",
] as const;
export type FeatureVector = number[];

export type Model = {
  bias: number;
  weights: number[];
};

/** What a learner with no history gets: close to the built-in rule, so a cold start is cautious. */
export const PRIOR: Model = { weights: [3, 0.5, 2.5, 1.5, 0.5, 0.5, 0], bias: -2.5 };

export type LabelledWindow = {
  /** How much the label is trusted: a random probe is unbiased, one that followed a check-in is not. */
  weight: number;
  x: FeatureVector;
  /** 1 when the learner reported thoughts unrelated to the task, 0 when they reported being on task. */
  y: 0 | 1;
};

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const OPEN_EYE = 0.3;
const SPREAD_SCALE_PX = 600;
const BLINK_SCALE_PER_MIN = 30;

/** An empty window from a running sensor means nothing was seen, which counts as no face. */
function faceAbsence(f: GazeFeatures): number {
  if (f.face !== undefined) {
    return 1 - f.face.faceProportion;
  }
  return f.quality === "missing" ? 1 : 0;
}

export function featureVector(f: GazeFeatures): FeatureVector {
  const { face } = f;
  return [
    f.outsideProportion,
    1 - f.validProportion,
    faceAbsence(f),
    face === undefined ? 0 : clamp01(face.headTurn * 2),
    face === undefined ? 0 : clamp01(1 - face.eyeOpenness / OPEN_EYE),
    face === undefined ? 0 : clamp01(face.gazeSpreadPx / SPREAD_SCALE_PX),
    face === undefined ? 0 : clamp01(face.blinksPerMin / BLINK_SCALE_PER_MIN),
  ];
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

export function probability(model: Model, x: FeatureVector, offset = 0): number {
  return sigmoid(model.weights.reduce((sum, w, i) => sum + w * (x[i] ?? 0), model.bias) + offset);
}

const STEPS = 400;
/** Pull towards the prior, in units of one fully trusted example. */
const PRIOR_STRENGTH = 2;

function gradient(model: Model, examples: readonly LabelledWindow[], prior: Model): Model {
  const weights = model.weights.map((w, i) => PRIOR_STRENGTH * (w - (prior.weights[i] ?? 0)));
  let bias = PRIOR_STRENGTH * (model.bias - prior.bias);
  examples.forEach((e) => {
    const error = (probability(model, e.x) - e.y) * e.weight;
    weights.forEach((g, i) => {
      weights[i] = g + error * (e.x[i] ?? 0);
    });
    bias += error;
  });
  return { weights, bias };
}

/**
 * Fits a logistic model to the learner's labelled windows by batch gradient descent, with an L2
 * pull towards the prior so a handful of labels cannot swing it far. The result depends only on
 * the examples, not on their order.
 */
export function fitLogistic(examples: readonly LabelledWindow[], prior: Model = PRIOR): Model {
  const start: Model = { weights: [...prior.weights], bias: prior.bias };
  if (examples.length === 0) {
    return start;
  }
  const lipschitz =
    0.25 * examples.reduce((sum, e) => sum + e.weight * (1 + e.x.reduce((s, v) => s + v * v, 0)), 0) + PRIOR_STRENGTH;
  const rate = 1 / lipschitz;
  return Array.from({ length: STEPS }).reduce<Model>((model) => {
    const grad = gradient(model, examples, prior);
    return {
      weights: model.weights.map((w, i) => w - rate * (grad.weights[i] ?? 0)),
      bias: model.bias - rate * grad.bias,
    };
  }, start);
}
