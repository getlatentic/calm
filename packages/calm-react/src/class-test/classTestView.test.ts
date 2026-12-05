import { describe, expect, it } from "vitest";

import type { DiagnosticItem } from "./class-test-types";

import { classTestView, groupByObjective, itemKey, itemTitle, objectiveHeading, optionViews } from "./classTestView";

const item = (id: string, objective: string) => ({ item_id: id, lesson_objective_id: objective }) as DiagnosticItem;

describe("classTestView", () => {
  it("is empty when there are no items, paged or not", () => {
    expect(classTestView([], false)).toEqual({ kind: "empty" });
    expect(classTestView([], true)).toEqual({ kind: "empty" });
  });
  it("is a list unless paged", () => {
    expect(classTestView([item("a", "o1")], false)).toEqual({ kind: "list" });
  });
  it("groups paged items by objective, keeping each item's position", () => {
    const view = classTestView([item("a", "o1"), item("b", "o2"), item("c", "o1")], true);
    expect(view.kind).toBe("paged");
    if (view.kind !== "paged") {
      return;
    }
    expect(view.groups.map((g) => [g.objectiveId, g.entries.map((e) => e.index)])).toEqual([
      ["o1", [0, 2]],
      ["o2", [1]],
    ]);
  });
  it("groups nothing from nothing", () => {
    expect(groupByObjective([])).toEqual([]);
  });
});

const objectives = [{ lesson_objective_id: "o1", objective_text: "Add fractions" }];

describe("what a test item shows", () => {
  it("heads an objective's page by the plan's name for it, else 'Questions'", () => {
    expect(objectiveHeading(objectives, "o1")).toBe("Objective 1: Add fractions");
    expect(objectiveHeading(objectives, "gone")).toBe("Questions");
  });
  it("keys an item by its id, else by its place", () => {
    expect(itemKey(item("a", "o1"), 3)).toBe("a");
    expect(itemKey(item("", "o1"), 3)).toBe("item-3");
  });
  it("titles an item with its number, and its objective when asked", () => {
    const first = item("a", "o1");
    expect(itemTitle({ item: first, index: 0, objectives, showObjective: true })).toBe(
      "Q1 · Objective 1: Add fractions",
    );
    expect(itemTitle({ item: first, index: 0, objectives, showObjective: false })).toBe("Q1");
    expect(itemTitle({ item: item("b", "gone"), index: 1, objectives, showObjective: true })).toBe("Q2");
  });
  it("marks the key option and words each distractor's misconception", () => {
    const full = {
      ...item("a", "o1"),
      options: { A: "one", B: "two" },
      correct_option: "A",
      distractor_misconceptions: { B: "added_denominators" },
    } as DiagnosticItem;
    expect(optionViews(full)).toEqual([
      { key: "A", text: "one", correct: true, hasMisconception: false, misconception: "" },
      { key: "B", text: "two", correct: false, hasMisconception: true, misconception: "Added denominators" },
    ]);
  });
});
