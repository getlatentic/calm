import { describe, expect, it } from "vitest";

import { askedFallback, materialIntroLead, needsPlanNote, planIntroLead } from "./threadText";

describe("needsPlanNote", () => {
  it("agrees the verb with a plural label and names the lesson", () => {
    expect(needsPlanNote("slides", "Slides", "Fractions")).toBe(
      "The slides use the approved lesson plan for Fractions.",
    );
  });

  it("uses the singular verb and leaves out an unknown lesson", () => {
    expect(needsPlanNote("worksheet", "Worksheet", null)).toBe("The worksheet uses the approved lesson plan.");
  });
});

describe("intro leads", () => {
  it("speak in the past once done and in the future before", () => {
    expect(materialIntroLead("done", "quiz")).toBe("This is the quiz for ");
    expect(materialIntroLead("idle", "quiz")).toBe("I'll make the quiz for ");
    expect(planIntroLead("done")).toBe("This is the plan for ");
    expect(planIntroLead("writing")).toBe("I'll plan ");
  });
});

describe("askedFallback", () => {
  it("keeps her words, else the stand-in", () => {
    expect(askedFallback("Hi", "Plan it")).toBe("Hi");
    expect(askedFallback(null, "Plan it")).toBe("Plan it");
  });
});
