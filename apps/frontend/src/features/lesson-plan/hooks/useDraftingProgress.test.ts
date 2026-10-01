import { describe, expect, it } from "vitest";

import { appendLines, type ProgressLine } from "./useDraftingProgress";

const line = (id: number): ProgressLine => ({
  id,
  kind: "tool",
  text: `line ${id}`,
});

describe("appendLines", () => {
  it("puts fresh lines after those already read", () => {
    expect(appendLines([line(1)], [line(2), line(3)]).map((l) => l.id)).toEqual(
      [1, 2, 3],
    );
  });

  it("never shows a line twice", () => {
    expect(appendLines([line(1), line(2)], [line(2), line(3)]).map((l) => l.id))
      .toEqual([1, 2, 3]);
  });

  it("keeps only the latest few", () => {
    const many = Array.from({ length: 20 }, (_, index) => line(index + 1));

    const kept = appendLines([], many);

    expect(kept).toHaveLength(8);
    expect(kept[kept.length - 1]?.id).toBe(20);
  });
});
