import { describe, expect, it } from "vitest";

import type { ClassifiedSample } from "./gaze";

import { DEFAULT_TRIGGER } from "./config";
import { featuresOf } from "./features";
import { MESH_LANDMARKS, poseFromLandmarks } from "./pose";

/** A mesh with the points the pose reads; everything else sits at the origin. */
function mesh(over: { noseX?: number; noseY?: number; open?: number } = {}): number[][] {
  const points: number[][] = Array.from({ length: MESH_LANDMARKS }, () => [0, 0]);
  const set = (i: number, x: number, y: number) => {
    points[i] = [x, y];
  };
  const open = over.open ?? 6;
  // Face width 100, midline x = 50
  set(234, 0, 50);
  set(454, 100, 50);
  // Face height 120, midpoint y = 60
  set(10, 50, 0);
  set(152, 50, 120);
  set(1, over.noseX ?? 50, over.noseY ?? 60);
  set(33, 20, 40);
  set(133, 40, 40);
  set(159, 30, 40 - open / 2);
  set(145, 30, 40 + open / 2);
  set(362, 60, 40);
  set(263, 80, 40);
  set(386, 70, 40 - open / 2);
  set(374, 70, 40 + open / 2);
  return points;
}

describe("face pose from landmarks", () => {
  it("reads a frontal face as zero yaw and pitch with open eyes", () => {
    const pose = poseFromLandmarks(mesh());
    expect(pose?.yaw).toBeCloseTo(0);
    expect(pose?.pitch).toBeCloseTo(0);
    expect(pose?.eyeOpenness).toBeCloseTo(0.3);
  });

  it("reads a turned head as a signed yaw and a lowered head as positive pitch", () => {
    expect(poseFromLandmarks(mesh({ noseX: 75 }))?.yaw).toBeCloseTo(0.25);
    expect(poseFromLandmarks(mesh({ noseX: 25 }))?.yaw).toBeCloseTo(-0.25);
    expect(poseFromLandmarks(mesh({ noseY: 90 }))?.pitch).toBeCloseTo(0.25);
  });

  it("reads closed eyes as near-zero openness", () => {
    expect(poseFromLandmarks(mesh({ open: 0.5 }))?.eyeOpenness).toBeLessThan(0.05);
  });

  it("has no pose without a full mesh or for a face with no extent", () => {
    expect(poseFromLandmarks(null)).toBeNull();
    expect(poseFromLandmarks(mesh().slice(0, 100))).toBeNull();
    expect(poseFromLandmarks(Array.from({ length: MESH_LANDMARKS }, () => [0, 0]))).toBeNull();
  });
});

const STEP = 50;
function window(ms: number, make: (t: number) => Partial<ClassifiedSample>): ClassifiedSample[] {
  const out: ClassifiedSample[] = [];
  for (let t = STEP; t <= ms; t += STEP) {
    out.push({ tsMs: t, valid: true, x: 100, y: 100, inContent: true, ...make(t) });
  }
  return out;
}
const config = DEFAULT_TRIGGER;

describe("window features with a face", () => {
  it("omits the face block when no sample has a pose, as in a replay", () => {
    expect(
      featuresOf(
        window(20_000, () => ({})),
        20_000,
        config,
      ).face,
    ).toBeUndefined();
  });

  it("summarises head turn, pitch, openness and spread", () => {
    const samples = window(20_000, (t) => ({
      x: t % 100 === 0 ? 0 : 200,
      pose: { yaw: -0.3, pitch: 0.1, eyeOpenness: 0.28 },
    }));
    const { face } = featuresOf(samples, 20_000, config);
    expect(face).toEqual({
      faceProportion: 1,
      headTurn: 0.3,
      headPitch: 0.1,
      eyeOpenness: 0.28,
      blinksPerMin: 0,
      gazeSpreadPx: 100,
    });
  });

  it("counts a closed-then-open run as one blink and an unfinished close as none", () => {
    const closing = (from: number, to: number) => (t: number) => ({
      pose: { yaw: 0, pitch: 0, eyeOpenness: t >= from && t < to ? 0.02 : 0.3 },
    });
    const blinkAt = (t: number) => {
      if (t >= 3_000 && t < 3_200) {
        return closing(3_000, 3_200)(t);
      }
      if (t >= 9_000 && t < 9_300) {
        return closing(9_000, 9_300)(t);
      }
      return closing(0, 0)(t);
    };
    const twice = window(20_000, blinkAt);
    expect(featuresOf(twice, 20_000, config).face?.blinksPerMin).toBe(6);
    const unfinished = window(20_000, (t) => closing(19_000, 20_001)(t));
    expect(featuresOf(unfinished, 20_000, config).face?.blinksPerMin).toBe(0);
  });

  it("counts blinks against the learner's own baseline, so a shallow blink is still a blink", () => {
    // Eyes open at 0.26 and dip to 0.15 for 150 ms, five times: well above an absolute "closed" level.
    const dips = [2_000, 6_000, 10_000, 14_000, 18_000];
    const samples = window(20_000, (t) => ({
      pose: { yaw: 0, pitch: 0, eyeOpenness: dips.some((d) => t >= d && t < d + 150) ? 0.15 : 0.26 },
    }));
    expect(featuresOf(samples, 20_000, config).face?.blinksPerMin).toBe(15);
  });

  it("counts no blinks when the eyes never open", () => {
    expect(
      featuresOf(
        window(20_000, () => ({ pose: { yaw: 0, pitch: 0, eyeOpenness: 0.03 } })),
        20_000,
        config,
      ).face?.blinksPerMin,
    ).toBe(0);
  });

  it("reports how much of the window had a face when the face leaves", () => {
    const samples = window(20_000, (t) =>
      t <= 5_000 ? { pose: { yaw: 0, pitch: 0, eyeOpenness: 0.3 } } : { valid: false, inContent: null },
    );
    const f = featuresOf(samples, 20_000, config);
    expect(f.face?.faceProportion).toBe(0.25);
    expect(f.quality).toBe("poor");
  });
});
