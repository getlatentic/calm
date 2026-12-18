import { describe, expect, it } from "vitest";

import { empty, type Line, type Transcript } from "./transcript";
import { joinMinorLines, transcriptLayout } from "./transcriptLayout";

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

const said = (id: string, text: string, minor = true): Line => ({ id, from: "agent", text, minor });

describe("joinMinorLines", () => {
  it("makes the muted lines said one after another one line, a paragraph each", () => {
    const { items } = transcriptLayout(
      of([teacher, said("a", "First."), said("b", "Second."), said("c", "Last.", false)], false),
      undefined,
    );

    expect(items).toHaveLength(3);
    expect(items[1]).toMatchObject({ kind: "line", line: { id: "a", text: "First.\n\nSecond." } });
    expect(items[2]).toMatchObject({ line: { id: "c", text: "Last." } });
  });
  it("keeps muted lines apart when something else comes between them", () => {
    const items = joinMinorLines(
      transcriptLayout(of([said("a", "One."), teacher, said("b", "Two.")], false), undefined).items,
    );

    expect(items.map((item) => (item.kind === "line" ? item.line.id : item.id))).toEqual(["a", "t", "b"]);
  });
});
