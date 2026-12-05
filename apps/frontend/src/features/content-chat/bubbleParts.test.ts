import { describe, expect, it } from "vitest";

import { bubbleParts } from "./bubbleParts";

describe("bubbleParts", () => {
  it("shows nothing extra for an error line", () => {
    expect(bubbleParts({ id: "e", from: "error", text: "no" })).toEqual({ chips: null, pointed: undefined });
  });

  it("labels each attached material with its name and version", () => {
    const line = {
      id: "t",
      from: "teacher" as const,
      text: "hi",
      pointed: "a passage",
      attached: [
        { contentId: "c1", version: 2 },
        { contentId: "c2", version: 1 },
      ],
    };
    const parts = bubbleParts(line, (id) => (id === "c1" ? "Quiz" : undefined));
    expect(parts.chips).toEqual([
      { key: "c1-2", label: "Quiz v2" },
      { key: "c2-1", label: "v1" },
    ]);
    expect(parts.pointed).toBe("a passage");
  });

  it("has no chips when nothing was attached", () => {
    expect(bubbleParts({ id: "t", from: "teacher", text: "hi" }).chips).toBeNull();
  });
});
