import type { FacePose } from "./pose";

export type Point = {
  x: number;
  y: number;
};

export type Rect = {
  bottom: number;
  left: number;
  right: number;
  top: number;
};

/** One screen-gaze estimate, in viewport coordinates. Webcam gaze is an imperfect proxy. */
export type GazeSample = {
  /** Set by a live camera: false when it found no face at all. A replay leaves it out. */
  faceFound?: boolean;
  /** Head pose and eye openness, when the sensor can see a face mesh. */
  pose?: FacePose;
  tsMs: number;
  /** False when the estimate was rejected: no face, eyes closed or the model lost track. */
  valid: boolean;
  x: number;
  y: number;
};

/** A sample as the session keeps it: classified against the content bounds when it arrived. */
export type ClassifiedSample = {
  /**
   * On the content, or away from it; null when it cannot be judged: no usable estimate, no content
   * on screen to compare with, or gaze on a neutral region.
   */
  inContent: boolean | null;
  /** True when gaze fell on a neutral region, such as a chat beside the note. */
  neutral?: boolean;
  /** True when the camera found no face: nobody was looking at the screen. */
  noFace?: boolean;
  pose?: FacePose;
  tsMs: number;
  valid: boolean;
  x: number;
  y: number;
};

/**
 * A face turned at least this far from the screen is looking away, even when the gaze estimate is
 * lost, as it usually is once the head turns. Yaw is 0 facing the screen and 0.5 in profile.
 */
export const HEAD_AWAY_YAW = 0.25;

function contains(rect: Rect, point: Point): boolean {
  return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
}

export function center(rect: Rect): Point {
  return { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 };
}

function headTurnedAway(sample: GazeSample, content: null | Rect): boolean {
  return content !== null && sample.pose !== undefined && Math.abs(sample.pose.yaw) >= HEAD_AWAY_YAW;
}

function gazeOnContent(sample: GazeSample, content: null | Rect): boolean | null {
  if (!sample.valid || content === null) {
    return null;
  }
  return contains(content, sample);
}

function judge(sample: GazeSample, content: null | Rect, neutral: readonly Rect[]) {
  const noFace = content !== null && sample.faceFound === false;
  const turnedAway = noFace || headTurnedAway(sample, content);
  const onContent = turnedAway ? false : gazeOnContent(sample, content);
  const inNeutral = !turnedAway && onContent === false && neutral.some((rect) => contains(rect, sample));
  return { inContent: inNeutral ? null : onContent, inNeutral, noFace };
}

/**
 * Judges one sample against the content. A head clearly turned from the screen is away, and so is
 * a camera frame with no face in it: nobody is looking at the screen. A gaze
 * estimate in a neutral region (somewhere the learner is meant to look as well, such as a chat
 * beside the note) is neither on the content nor away from it.
 */
export function classify(sample: GazeSample, content: null | Rect, neutral: readonly Rect[] = []): ClassifiedSample {
  const { inContent, inNeutral, noFace } = judge(sample, content, neutral);
  return {
    tsMs: sample.tsMs,
    valid: sample.valid,
    x: sample.x,
    y: sample.y,
    ...(sample.pose === undefined ? {} : { pose: sample.pose }),
    inContent,
    ...(inNeutral ? { neutral: true } : {}),
    ...(noFace ? { noFace: true } : {}),
  };
}

/** A source of gaze samples: WebGazer in a browser, a script in a replay, nothing when declined. */
export type GazeSensor = {
  readonly kind: "noop" | "replay" | "webgazer";
  pause(): void;
  resume(): void;
  start(): Promise<void>;
  stop(): void;
  subscribe(listener: (sample: GazeSample) => void): () => void;
};

/** A sensor that never produces a sample, for a learner who declined the camera. */
export const noopSensor: GazeSensor = {
  kind: "noop",
  start: () => Promise.resolve(),
  stop: () => undefined,
  pause: () => undefined,
  resume: () => undefined,
  subscribe: () => () => undefined,
};
