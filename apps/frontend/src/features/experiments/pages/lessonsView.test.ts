import { describe, expect, it } from "vitest";

import { emptyLessonsCopy } from "./lessonsView";

describe("emptyLessonsCopy", () => {
  it("tells the all-lessons list apart from the to-prepare queue", () => {
    expect(emptyLessonsCopy(true).heading).toBe("No lessons yet");
    expect(emptyLessonsCopy(false).heading).toBe("You're all caught up");
  });
});
