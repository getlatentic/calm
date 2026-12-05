import { describe, expect, it } from "vitest";

import { type ReviewPageInput, reviewPageView } from "./reviewPageView";

const base: ReviewPageInput = {
  lessonTitle: "Fractions",
  itemCount: 3,
  planVersionId: "pv1",
  canSubmit: true,
  isLoading: false,
};

describe("reviewPageView", () => {
  it("names the lesson and offers regeneration when items exist", () => {
    const view = reviewPageView(base);
    expect(view.subtitle).toBe("Lesson: Fractions");
    expect(view.generateLabel).toBe("Regenerate items");
    expect(view.chatCanSubmit).toBe(true);
    expect(view.showItems).toBe(true);
  });

  it("offers generation and blocks the chat when there are no items", () => {
    const view = reviewPageView({ ...base, itemCount: 0, lessonTitle: undefined });
    expect(view.subtitle).toBeUndefined();
    expect(view.generateLabel).toBe("Generate diagnostic");
    expect(view.chatCanSubmit).toBe(false);
  });

  it("disables generation without a plan version and hides items while loading", () => {
    const view = reviewPageView({ ...base, planVersionId: "", isLoading: true });
    expect(view.generateDisabled).toBe(true);
    expect(view.showItems).toBe(false);
  });
});
