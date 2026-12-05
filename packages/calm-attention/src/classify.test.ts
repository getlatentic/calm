import { describe, expect, it } from "vitest";

import { classify, HEAD_AWAY_YAW } from "./gaze";
import { gazeTrail } from "./trail";

const NOTE = { left: 400, top: 0, right: 1200, bottom: 800 };
const CHAT = { left: 0, top: 0, right: 400, bottom: 800 };
const facing = { yaw: 0, pitch: 0, eyeOpenness: 0.3 };
const turned = { yaw: HEAD_AWAY_YAW + 0.05, pitch: 0, eyeOpenness: 0.3 };

describe("classify", () => {
  it("judges a usable estimate against the note", () => {
    expect(classify({ tsMs: 0, x: 600, y: 300, valid: true, pose: facing }, NOTE).inContent).toBe(true);
    expect(classify({ tsMs: 0, x: 1500, y: 300, valid: true, pose: facing }, NOTE).inContent).toBe(false);
  });

  it("counts a head clearly turned away as away, even when the gaze estimate is lost", () => {
    const sample = classify({ tsMs: 0, x: 0, y: 0, valid: false, pose: turned }, NOTE, [CHAT]);
    expect(sample.inContent).toBe(false);
    expect(sample.neutral).toBeUndefined();
  });

  it("counts a camera frame with no face in it as away, and a lost estimate without that report as unjudged", () => {
    expect(classify({ tsMs: 0, x: 0, y: 0, valid: false, faceFound: false }, NOTE, [CHAT])).toMatchObject({
      inContent: false,
      noFace: true,
    });
    expect(classify({ tsMs: 0, x: 0, y: 0, valid: false }, NOTE).inContent).toBeNull();
  });

  it("leaves a lost estimate from a face turned only slightly unjudged", () => {
    expect(classify({ tsMs: 0, x: 0, y: 0, valid: false, pose: facing }, NOTE).inContent).toBeNull();
  });

  it("marks gaze on the chat as neutral: neither on the note nor away", () => {
    const sample = classify({ tsMs: 0, x: 100, y: 300, valid: true, pose: facing }, NOTE, [CHAT]);
    expect(sample).toMatchObject({ inContent: null, neutral: true });
  });

  it("does not call a turned head away when no note is on screen to compare with", () => {
    expect(classify({ tsMs: 0, x: 0, y: 0, valid: false, pose: turned }, null).inContent).toBeNull();
  });
});

describe("gazeTrail", () => {
  it("shows each slot as what most of its samples were, and nothing judged as unknown", () => {
    const at = (tsMs: number, inContent: boolean | null, neutral?: boolean) => ({
      tsMs,
      valid: true,
      x: 0,
      y: 0,
      inContent,
      ...(neutral ? { neutral } : {}),
    });
    const trail = gazeTrail([at(500, true), at(1500, false), at(1600, false), at(2500, null, true)], {
      nowMs: 4000,
      spanMs: 4000,
      slots: 4,
    });
    expect(trail).toEqual(["on", "away", "neutral", "unknown"]);
  });

  it("shows a slot as no face when most of its away samples had no face in view", () => {
    const at = (tsMs: number, noFace: boolean) => ({
      tsMs,
      valid: !noFace,
      x: 0,
      y: 0,
      inContent: false,
      ...(noFace ? { noFace } : {}),
    });
    expect(
      gazeTrail([at(100, true), at(200, true), at(300, false), at(1100, false), at(1200, false), at(1300, true)], {
        nowMs: 2000,
        spanMs: 2000,
        slots: 2,
      }),
    ).toEqual(["noface", "away"]);
  });

  it("leaves the time before tracking began blank rather than unknown", () => {
    const trail = gazeTrail([{ tsMs: 3500, valid: true, x: 0, y: 0, inContent: true }], {
      nowMs: 4000,
      spanMs: 4000,
      slots: 4,
      sinceMs: 2000,
    });
    expect(trail).toEqual(["none", "none", "unknown", "on"]);
  });
});
