import { describe, expect, it } from "vitest";

import type { Line } from "./transcript";
import type { ViewLine } from "./viewMode";

import { type LinkList, linkRows, withLinkLists } from "./linkLists";
import { blocksOf } from "./steps";

const teacher = (id: string): Line => ({ id, from: "teacher", text: "Make the note and slides" });
const agent = (id: string): Line => ({ id, from: "agent", text: "Done." });
const view = (id: string, contentId: string): ViewLine => ({
  id,
  from: "view",
  tool: "show_content",
  input: { content_id: contentId },
  version: 1,
});
const saved = (id: string): Line => ({ id, from: "note", text: "Saved.", saved: true });

const kinds = (lines: Line[], canOpenBeside = true) =>
  withLinkLists(blocksOf(lines), canOpenBeside).map((item) =>
    item.kind === "links" ? item.lines.map((l) => l.id) : item.kind,
  );

describe("withLinkLists", () => {
  it("lists a turn's materials together where the first came, and drops its Saved note", () => {
    expect(kinds([teacher("t"), view("a", "note"), agent("x"), view("b", "slides"), saved("s")])).toEqual([
      "line",
      ["a", "b"],
      "line",
    ]);
  });

  it("drops the Saved note that came before the turn's links too", () => {
    expect(kinds([teacher("t"), agent("x"), saved("s"), view("a", "note")])).toEqual(["line", "line", ["a"]]);
  });

  it("starts a new list for the next turn", () => {
    expect(kinds([teacher("t1"), view("a", "note"), teacher("t2"), view("b", "note")])).toEqual([
      "line",
      ["a"],
      "line",
      ["b"],
    ]);
  });

  it("keeps the Saved note when the turn has no list to say it", () => {
    expect(kinds([teacher("t"), agent("x"), saved("s")])).toEqual(["line", "line", "line"]);
  });

  it("leaves views alone when the page cannot open content beside the chat", () => {
    expect(kinds([teacher("t"), view("a", "note"), saved("s")], false)).toEqual(["line", "line", "line"]);
  });
});

describe("linkRows", () => {
  const list: LinkList = {
    kind: "links",
    id: "a",
    lines: [view("a", "note"), { ...view("b", "deck"), version: null }],
  };
  it("names each row and gives its size, or its version where the size is not known", () => {
    const nameOf = (id: string) => (id === "note" ? "Lesson note" : undefined);
    const sizeOf = (id: string) => (id === "note" ? "4 steps" : null);
    expect(linkRows(list, { nameOf, sizeOf }).map((row) => [row.name, row.detail])).toEqual([
      ["Lesson note", "4 steps"],
      ["Material", ""],
    ]);
    expect(linkRows(list, {})[0]?.detail).toBe("version 1");
  });
});
