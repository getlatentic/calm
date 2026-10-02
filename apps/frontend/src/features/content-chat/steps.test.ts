import { describe, expect, it } from "vitest";

import { blocksOf, toolCount } from "./steps";
import type { Line } from "./transcript";

const tool = (id: string): Line => ({
  id,
  from: "tool",
  tool: "read",
  failed: false,
});

describe("blocksOf", () => {
  it("gathers a run of tool calls and thoughts into one block", () => {
    const lines: Line[] = [
      { id: "1", from: "teacher", text: "Go." },
      { id: "2", from: "thinking", text: "Plan." },
      tool("3"),
      tool("4"),
      { id: "5", from: "agent", text: "Done." },
      tool("6"),
    ];

    const blocks = blocksOf(lines);

    expect(blocks.map((block) => block.kind)).toEqual([
      "line",
      "steps",
      "line",
      "steps",
    ]);
    expect(blocks[1]).toMatchObject({
      steps: [{ id: "2" }, { id: "3" }, { id: "4" }],
    });
  });

  it("counts the tool calls but not the thoughts", () => {
    const [block] = blocksOf([
      { id: "1", from: "thinking", text: "Plan." },
      tool("2"),
    ]);

    expect(block.kind === "steps" && toolCount(block.steps)).toBe(1);
  });
});
