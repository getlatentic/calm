import type { GazeFeatures } from "./events";

/** The window statistics a learner model reads, each scaled to roughly 0 to 1. */
export const FEATURE_NAMES = ["outside", "lostGaze", "faceAbsent", "headTurn", "eyesClosed", "spread", "blinks"] as const;
export type FeatureVector = number[];

export interface Model {
  weights: number[];
  bias: number;
}

/** What a learner with no history gets: close to the built-in rule, so a cold start is cautious. */
export const PRIOR: Model = { weights: [3, 0.5, 2.5, 1.5, 0.5, 0.5, 0], bias: -2.5 };

export interface LabelledWindow {
  x: FeatureVector;
  /** 1 when the learner reported thoughts unrelated to the task, 0 when they reported being on task. */
  y: 0 | 1;
  /** How much the label is trusted: a random probe is unbiased, one that followed a check-in is not. */
  weight: number;
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const OPEN_EYE = 0.3;
const SPREAD_SCALE_PX = 600;
const BLINK_SCALE_PER_MIN = 30;

/** An empty window from a running sensor means nothing was seen, which counts as no face. */
export function featureVector(f: GazeFeatures): FeatureVector {
  const face = f.face;
  return [
    f.outsideProportion,
    1 - f.validProportion,
    face !== undefined ? 1 - face.faceProportion : f.quality === "missing" ? 1 : 0,
    face !== undefined ? clamp01(face.headTurn * 2) : 0,
    face !== undefined ? clamp01(1 - face.eyeOpenness / OPEN_EYE) : 0,
    face !== undefined ? clamp01(face.gazeSpreadPx / SPREAD_SCALE_PX) : 0,
    face !== undefined ? clamp01(face.blinksPerMin / BLINK_SCALE_PER_MIN) : 0,
  ];
}

export function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

export function probability(model: Model, x: FeatureVector, offset = 0): number {
  return sigmoid(model.weights.reduce((sum, w, i) => sum + w * (x[i] ?? 0), model.bias) + offset);
}

const STEPS = 400;
/** Pull towards the prior, in units of one fully trusted example. */
const PRIOR_STRENGTH = 2;

/**
 * Fits a logistic model to the learner's labelled windows by batch gradient descent, with an L2
 * pull towards the prior so a handful of labels cannot swing it far. The result depends only on
 * the examples, not on their order.
 */
export function fitLogistic(examples: readonly LabelledWindow[], prior: Model = PRIOR): Model {
  if (examples.length === 0) return { weights: [...prior.weights], bias: prior.bias };
  const lipschitz = 0.25 * examples.reduce((sum, e) => sum + e.weight * (1 + e.x.reduce((s, v) => s + v * v, 0)), 0) + PRIOR_STRENGTH;
  const rate = 1 / lipschitz;
  let weights = [...prior.weights];
  let bias = prior.bias;
  for (let step = 0; step < STEPS; step += 1) {
    const grad = weights.map((w, i) => PRIOR_STRENGTH * (w - (prior.weights[i] ?? 0)));
    let gradBias = PRIOR_STRENGTH * (bias - prior.bias);
    for (const e of examples) {
      const error = (probability({ weights, bias }, e.x) - e.y) * e.weight;
      for (let i = 0; i < grad.length; i += 1) grad[i] = (grad[i] ?? 0) + error * (e.x[i] ?? 0);
      gradBias += error;
    }
    weights = weights.map((w, i) => w - rate * (grad[i] ?? 0));
    bias -= rate * gradBias;
  }
  return { weights, bias };
}
