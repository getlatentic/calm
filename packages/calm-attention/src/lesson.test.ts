import { describe, expect, it } from "vitest";

import manifestJson from "./fixtures/lesson.manifest.json";
import { parseManifest, plannedDurationMs } from "./lesson";

const clone = () =>
  JSON.parse(JSON.stringify(manifestJson)) as Record<string, unknown> & {
    actions: Record<string, unknown>[];
    practice: Record<string, unknown>[];
    sections: Record<string, unknown>[];
  };

describe("lesson manifest", () => {
  it("reads the demo lesson", () => {
    const manifest = parseManifest(manifestJson);
    expect(manifest.lessonId).toBe("comparing-fractions");
    expect(manifest.sections).toHaveLength(4);
    expect(plannedDurationMs(manifest)).toBe(12 * 60_000);
    expect(manifest.practice).toHaveLength(8);
  });

  it("refuses a lesson that is not approved, and does not repair it", () => {
    expect(() => parseManifest({ ...clone(), approved: false })).toThrow(/not approved/);
    const missing = clone();
    delete missing.approved;
    expect(() => parseManifest(missing)).toThrow(/not approved/);
  });

  it("refuses an action that names no section, or has an unknown kind or status", () => {
    const badSection = clone();
    badSection.actions[0] = { ...badSection.actions[0], sectionId: "nope" };
    expect(() => parseManifest(badSection)).toThrow(/names no section/);
    const badKind = clone();
    badKind.actions[0] = { ...badKind.actions[0], kind: "magic" };
    expect(() => parseManifest(badKind)).toThrow(/known action kind/);
    const badStatus = clone();
    badStatus.actions[0] = { ...badStatus.actions[0], status: "draft" };
    expect(() => parseManifest(badStatus)).toThrow(/approved or withdrawn/);
  });

  it("refuses a practice item in no section, and a lesson with no sections", () => {
    const badItem = clone();
    badItem.practice[0] = { ...badItem.practice[0], sectionId: "nope" };
    expect(() => parseManifest(badItem)).toThrow(/names no section/);
    expect(() => parseManifest({ ...clone(), sections: [] })).toThrow(/at least one section/);
  });

  it("refuses anything that is not an object", () => {
    expect(() => parseManifest(null)).toThrow();
    expect(() => parseManifest([])).toThrow();
  });
});
