import type { GazeQuality } from "./events";
import type { GazeSample, Point } from "./gaze";

/** Nine points on a 3 by 3 grid, inset from the edges, in viewport coordinates. */
export function calibrationPoints(width: number, height: number): Point[] {
  const inset = 0.1;
  const xs = [inset, 0.5, 1 - inset];
  return xs.flatMap((fy) => xs.map((fx) => ({ x: Math.round(fx * width), y: Math.round(fy * height) })));
}

/** Five points to check the calibration against: the centre and four points between centre and corners. */
export function verificationPoints(width: number, height: number): Point[] {
  return [
    { x: 0.5, y: 0.5 },
    { x: 0.25, y: 0.25 },
    { x: 0.75, y: 0.25 },
    { x: 0.25, y: 0.75 },
    { x: 0.75, y: 0.75 },
  ].map((p) => ({ x: Math.round(p.x * width), y: Math.round(p.y * height) }));
}

export type VerificationRun = {
  samples: readonly GazeSample[];
  target: Point;
};

/** A point needs this many valid samples before its error is trusted. */
export const MIN_SAMPLES_PER_POINT = 8;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/**
 * Mean distance, in pixels, between where the learner was asked to look and where the estimates
 * fell. Each point uses the median of its samples, so a blink or a lost frame does not skew it.
 */
export function meanErrorPx(runs: readonly VerificationRun[]): null | number {
  const errors = runs.flatMap((run) => {
    const valid = run.samples.filter((s) => s.valid);
    if (valid.length < MIN_SAMPLES_PER_POINT) {
      return [];
    }
    const x = median(valid.map((s) => s.x));
    const y = median(valid.map((s) => s.y));
    return [Math.hypot(x - run.target.x, y - run.target.y)];
  });
  if (errors.length < Math.ceil(runs.length / 2)) {
    return null;
  }
  return errors.reduce((a, b) => a + b, 0) / errors.length;
}

export function qualityFor(meanError: null | number, maxErrorPx: number): GazeQuality {
  if (meanError === null) {
    return "missing";
  }
  return meanError <= maxErrorPx ? "valid" : "poor";
}
