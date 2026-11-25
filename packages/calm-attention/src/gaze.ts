import type { FacePose } from "./pose";

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One screen-gaze estimate, in viewport coordinates. Webcam gaze is an imperfect proxy. */
export interface GazeSample {
  tsMs: number;
  x: number;
  y: number;
  /** False when the estimate was rejected: no face, eyes closed or the model lost track. */
  valid: boolean;
  /** Head pose and eye openness, when the sensor can see a face mesh. */
  pose?: FacePose;
}

/** A sample as the session keeps it: classified against the content bounds when it arrived. */
export interface ClassifiedSample {
  tsMs: number;
  valid: boolean;
  x: number;
  y: number;
  pose?: FacePose;
  /** Null when no content section was on screen to compare with. */
  inContent: boolean | null;
}

export function contains(rect: Rect, point: Point): boolean {
  return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
}

export function center(rect: Rect): Point {
  return { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 };
}

/**
 * Judges one sample against the content. A sample in a neutral region (somewhere the learner is
 * meant to look as well, such as a chat beside the note) is neither on the content nor away from it.
 */
export function classify(sample: GazeSample, content: Rect | null, neutral: readonly Rect[] = []): ClassifiedSample {
  const onContent = sample.valid && content !== null ? contains(content, sample) : null;
  const inNeutral = onContent === false && neutral.some((rect) => contains(rect, sample));
  return {
    tsMs: sample.tsMs,
    valid: sample.valid,
    x: sample.x,
    y: sample.y,
    ...(sample.pose !== undefined ? { pose: sample.pose } : {}),
    inContent: inNeutral ? null : onContent,
  };
}

/** A source of gaze samples: WebGazer in a browser, a script in a replay, nothing when declined. */
export interface GazeSensor {
  readonly kind: "webgazer" | "replay" | "noop";
  start(): Promise<void>;
  stop(): void;
  pause(): void;
  resume(): void;
  subscribe(listener: (sample: GazeSample) => void): () => void;
}

export class NoopSensor implements GazeSensor {
  readonly kind = "noop" as const;
  async start(): Promise<void> {}
  stop(): void {}
  pause(): void {}
  resume(): void {}
  subscribe(): () => void {
    return () => {};
  }
}
