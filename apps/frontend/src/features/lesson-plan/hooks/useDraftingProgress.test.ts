import { describe, expect, it } from "vitest";

import { appendLines, stepsOf, type ProgressLine } from "./useDraftingProgress";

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

  it("drops what came before a run that starts", () => {
    const start: ProgressLine = { id: 5, kind: "start", text: "Started" };

    expect(appendLines([line(1), line(2)], [start, line(6)]).map((l) => l.id)).toEqual([5, 6]);
  });

  it("keeps only the latest few", () => {
    const many = Array.from({ length: 20 }, (_, index) => line(index + 1));

    const kept = appendLines([], many);

    expect(kept).toHaveLength(8);
    expect(kept[kept.length - 1]?.id).toBe(20);
  });
});

describe("stepsOf", () => {
  it("counts a step the agent took again straight after itself once", () => {
    const steps = stepsOf([
      { id: 1, text: "Read the draft back" },
      { id: 2, text: "Corrected an objective's part" },
      { id: 3, text: "Corrected an objective's part" },
      { id: 4, text: "Read the draft back" },
    ]);

    expect(steps.map((step) => [step.text, step.times])).toEqual([
      ["Read the draft back", 1],
      ["Corrected an objective's part", 2],
      ["Read the draft back", 1],
    ]);
  });
});
