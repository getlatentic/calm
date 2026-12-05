import type { TriggerConfig } from "./config";
import type { FaceFeatures, GazeFeatures, GazeQuality } from "./events";
import type { ClassifiedSample } from "./gaze";

type WindowConfig = Pick<TriggerConfig, "expectedSampleIntervalMs" | "minValidProportion" | "offContentDwellMs">;

const round2 = (n: number): number => Math.round(n * 100) / 100;
const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;

function spreadPx(samples: readonly ClassifiedSample[]): number {
  if (samples.length === 0) {
    return 0;
  }
  const mx = mean(samples.map((s) => s.x));
  const my = mean(samples.map((s) => s.y));
  return Math.sqrt(mean(samples.map((s) => (s.x - mx) ** 2 + (s.y - my) ** 2)));
}

/** An eye counts as closed when it is this far below how open this learner's eyes usually are. */
const BLINK_RATIO = 0.65;
/** Eyes that never open this wide give no usable baseline, so no blinks are counted. */
const MIN_BASELINE = 0.12;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** A blink is a run of closed-eye samples, measured against this window's own baseline, that ends with the eyes open again. */
function countBlinks(withPose: readonly ClassifiedSample[]): number {
  const openness = withPose.map((s) => s.pose?.eyeOpenness ?? 0);
  const baseline = median(openness);
  if (baseline < MIN_BASELINE) {
    return 0;
  }
  const closed = openness.map((value) => value < baseline * BLINK_RATIO);
  return closed.filter((isClosed, i) => !isClosed && closed[i - 1] === true).length;
}

/** Null when no sample in the window carried a face pose. */
function faceFeatures(window: readonly ClassifiedSample[], expected: number, windowMs: number): FaceFeatures | null {
  const withPose = window.filter((s) => s.pose !== undefined);
  if (withPose.length === 0) {
    return null;
  }
  const poses = withPose.flatMap((s) => (s.pose === undefined ? [] : [s.pose]));
  return {
    faceProportion: round2(Math.min(1, withPose.length / expected)),
    headTurn: round2(mean(poses.map((p) => Math.abs(p.yaw)))),
    headPitch: round2(mean(poses.map((p) => p.pitch))),
    eyeOpenness: round2(mean(poses.map((p) => p.eyeOpenness))),
    blinksPerMin: round2((countBlinks(withPose) * 60_000) / windowMs),
    gazeSpreadPx: Math.round(spreadPx(window.filter((s) => s.valid))),
  };
}

/** Summarises the samples of the last `windowMs` ending at `nowMs`. */
export function featuresOf(samples: readonly ClassifiedSample[], nowMs: number, config: WindowConfig): GazeFeatures {
  const windowMs = config.offContentDwellMs;
  const inWindow = samples.filter((s) => s.tsMs > nowMs - windowMs && s.tsMs <= nowMs);
  // A sample counts once it could be judged: a usable estimate, or a head clearly turned away.
  const valid = inWindow.filter((s) => s.inContent !== null);
  const expected = windowMs / config.expectedSampleIntervalMs;
  const validProportion = Math.min(1, valid.length / expected);
  const outside = valid.filter((s) => s.inContent === false).length;
  const outsideProportion = valid.length === 0 ? 0 : outside / valid.length;
  let quality: GazeQuality = "valid";
  if (inWindow.length === 0) {
    quality = "missing";
  } else if (validProportion < config.minValidProportion) {
    quality = "poor";
  }
  const face = faceFeatures(inWindow, expected, windowMs);
  return {
    windowMs,
    sampleCount: inWindow.length,
    validProportion,
    outsideProportion,
    quality,
    ...(face === null ? {} : { face }),
  };
}
