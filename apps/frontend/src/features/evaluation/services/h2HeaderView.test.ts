import { describe, expect, it } from "vitest";

import { h2HeaderView, type H2HeaderInput } from "./h2HeaderView";

const base: H2HeaderInput = {
  activeIndex: 0,
  sectionCount: 4,
  objectiveCount: 1,
  learnerTraits: [{ key: "Pace", value: "slow" }],
};

describe("h2HeaderView", () => {
  it("counts sections and objectives from one", () => {
    const view = h2HeaderView({ ...base, activeIndex: 1, objectiveCount: 2 });
    expect(view.sectionPosition).toBe("Section 2 of 4");
    expect(view.scopeLabel).toBe("2 objectives in scope");
    expect(h2HeaderView(base).scopeLabel).toBe("1 objective in scope");
  });

  it("prefers the subtitle for the lesson focus and shows the title beneath only when different", () => {
    const different = h2HeaderView({ ...base, lessonTitle: "Title", lessonSubtitle: "Sub" });
    expect(different.lessonFocus).toBe("Sub");
    expect(different.secondaryLessonLine).toBe("Title");
    expect(h2HeaderView({ ...base, lessonTitle: "Same", lessonSubtitle: "Same" }).secondaryLessonLine).toBeNull();
    expect(h2HeaderView({ ...base }).lessonFocus).toBe("Lesson focus unavailable");
  });

  it("states the recorded misconception or tells the rater to mark N/A", () => {
    expect(h2HeaderView({ ...base, activeObjectiveMisconception: " mixes up " }).misconceptionNote).toBe(
      "Recorded misconception: mixes up",
    );
    expect(h2HeaderView({ ...base, activeObjectiveMisconception: "  " }).misconceptionNote).toMatch(/N\/A/);
  });

  it("summarises traits and mastered section", () => {
    const view = h2HeaderView({ ...base, masteredSection: "Fractions" });
    expect(view.learnerTraitSummary).toBe("Pace: slow");
    expect(view.masteredNote).toBe("Already secure: Fractions");
    expect(h2HeaderView(base).masteredNote).toBeNull();
  });
});
