import { describe, expect, it } from "vitest";

import type { GazeSample } from "./gaze";

import { calibrationPoints, meanErrorPx, qualityFor, verificationPoints } from "./calibration";

const around = (x: number, y: number, n = 20, offset = 0): GazeSample[] =>
  Array.from({ length: n }, (_, i) => ({
    tsMs: i * 50,
    x: x + offset + (i % 3),
    y: y + offset + (i % 2),
    valid: true,
  }));

describe("calibration", () => {
  it("lays out nine points on a grid, inset from the edges", () => {
    const points = calibrationPoints(1000, 800);
    expect(points).toHaveLength(9);
    expect(points[0]).toEqual({ x: 100, y: 80 });
    expect(points[4]).toEqual({ x: 500, y: 400 });
    expect(points[8]).toEqual({ x: 900, y: 720 });
  });

  it("verifies against five points", () => {
    expect(verificationPoints(1000, 800)).toHaveLength(5);
  });

  it("reports the mean distance between the targets and where the estimates fell", () => {
    const targets = verificationPoints(1000, 800);
    const runs = targets.map((t) => ({ target: t, samples: around(t.x, t.y, 20, 30) }));
    const error = meanErrorPx(runs);
    expect(error).toBeGreaterThan(40);
    expect(error).toBeLessThan(46);
  });

  it("is not thrown off by a few lost frames", () => {
    const t = { x: 500, y: 400 };
    const noisy = [
      ...around(500, 400, 20),
      { tsMs: 0, x: 0, y: 0, valid: false },
      { tsMs: 1, x: 0, y: 0, valid: false },
    ];
    expect(meanErrorPx([{ target: t, samples: noisy }])).toBeLessThan(3);
  });

  it("gives no answer when most points have too few valid samples", () => {
    const runs = verificationPoints(1000, 800).map((t, i) => ({
      target: t,
      samples: i === 0 ? around(t.x, t.y) : around(t.x, t.y, 3),
    }));
    expect(meanErrorPx(runs)).toBeNull();
  });

  it("calls tracking valid, poor or missing against the limit", () => {
    expect(qualityFor(80, 150)).toBe("valid");
    expect(qualityFor(150, 150)).toBe("valid");
    expect(qualityFor(151, 150)).toBe("poor");
    expect(qualityFor(null, 150)).toBe("missing");
  });
});
