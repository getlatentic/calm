import type { LessonStepStructured } from "@calm/react";

import { describe, expect, it } from "vitest";

import { blockKeyOf, stepFactsOf } from "./stepFacts";

const step = (extra: Partial<LessonStepStructured>) =>
  ({ step_id: "s1", type: "core", title: "T", ...extra });

describe("stepFactsOf", () => {
  it("splits activities by who does them", () => {
    const facts = stepFactsOf(
      step({
        activities: [
          { who: "student", what: "b" },
          { who: "teacher", what: "a" },
        ],
      }),
    );
    expect(facts.teacher).toEqual(["a"]);
    expect(facts.students).toEqual(["b"]);
    expect(facts.hasActivities).toBe(true);
  });

  it("treats blank text and no blocks as no content", () => {
    const facts = stepFactsOf(step({ content: "   " }));
    expect(facts.hasNarrative).toBe(false);
    expect(facts.hasContent).toBe(false);
    expect(facts.hasActivities).toBe(false);
  });

  it("prefers the planned duration over the estimate", () => {
    expect(stepFactsOf(step({ duration_minutes: 5, estimated_minutes: 9 })).minutes).toBe(5);
    expect(stepFactsOf(step({ estimated_minutes: 9 })).minutes).toBe(9);
  });
});

describe("blockKeyOf", () => {
  it("falls back to the position without an id", () => {
    expect(blockKeyOf({ id: "x" }, 2)).toBe("x");
    expect(blockKeyOf({}, 2)).toBe("block-2");
  });
});
