import { describe, expect, it } from "vitest";

import { empty, type Line, type Transcript } from "./transcript";
import { transcriptLayout } from "./transcriptLayout";

const teacher: Line = { id: "t", from: "teacher", text: "hi" };
const tool: Line = { id: "s", from: "tool", tool: "x", failed: false };
const view = (id: string): Line => ({ id, from: "view", tool: "show_content", input: {}, version: null });
const of = (lines: Line[], working: boolean): Transcript => ({ ...empty, lines, working });

describe("transcriptLayout", () => {
  it("finds the latest view", () => {
    expect(transcriptLayout(of([view("v1"), teacher, view("v2")], false), undefined).latestView).toBe("v2");
    expect(transcriptLayout(of([teacher], false), undefined).latestView).toBeNull();
  });
  it("puts the agent's work on the last steps card while it works and the teacher has not written after it", () => {
    const layout = transcriptLayout(of([teacher, tool], true), undefined);
    expect(layout.lastCard).toBe(1);
    expect(layout.inSteps).toBe(true);
  });
  it("is not in the steps when idle, with no card, or when the teacher wrote after the card", () => {
    expect(transcriptLayout(of([teacher, tool], false), undefined).inSteps).toBe(false);
    expect(transcriptLayout(of([teacher], true), undefined)).toMatchObject({ lastCard: -1, inSteps: false });
    expect(transcriptLayout(of([tool, teacher], true), undefined).inSteps).toBe(false);
  });
});
