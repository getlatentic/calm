import { describe, expect, it } from "vitest";

import { type ClassworkDraft, emptyClassworkItem } from "./manualClassworkDraft";
import {
  appendItem,
  asksMisconception,
  canAddOption,
  canRemoveOption,
  derivableItems,
  misconceptionRequest,
  removeItem,
  replaceItem,
  withMisconception,
  withOptionAdded,
  withOptionRemoved,
  withOptionText,
  withSuggestedMisconceptions,
} from "./manualClassworkEdits";

const complete = (stem: string) => ({
  ...emptyClassworkItem("lop01"),
  stem,
  options: [
    { key: "A", text: "1" },
    { key: "B", text: "2" },
    { key: "C", text: "" },
  ],
  correctOption: "A",
});

describe("item edits", () => {
  const draft: ClassworkDraft = { items: [complete("one"), complete("two")] };

  it("appends a blank item without touching the others", () => {
    const next = appendItem(draft);
    expect(next.items).toHaveLength(3);
    expect(next.items[2].stem).toBe("");
    expect(next.items.slice(0, 2)).toEqual(draft.items);
  });

  it("replaces only the item at the index", () => {
    const next = replaceItem(draft, 1, complete("changed"));
    expect(next.items.map((item) => item.stem)).toEqual(["one", "changed"]);
  });

  it("removes only the item at the index", () => {
    expect(removeItem(draft, 0).items.map((item) => item.stem)).toEqual(["two"]);
  });
});

describe("derivableItems", () => {
  it("keeps items with a question, a correct option and two filled options, with their positions", () => {
    const draft: ClassworkDraft = {
      items: [
        { ...complete("no correct"), correctOption: "" },
        complete("ok"),
        { ...complete("   "), stem: "   " },
        {
          ...complete("one option"),
          options: [
            { key: "A", text: "1" },
            { key: "B", text: " " },
          ],
        },
      ],
    };
    expect(derivableItems(draft).map(({ item, index }) => [item.stem, index])).toEqual([["ok", 1]]);
  });
});

describe("misconceptionRequest", () => {
  it("sends only filled options, and null for an untagged objective", () => {
    const untagged = { ...complete("q"), lessonObjectiveId: "" };
    expect(misconceptionRequest([{ item: untagged, index: 0 }])).toEqual([
      { stem: "q", options: { A: "1", B: "2" }, correct_option: "A", lesson_objective_id: null },
    ]);
  });
});

describe("withSuggestedMisconceptions", () => {
  it("merges suggestions into the item each was asked for, by position sent", () => {
    const draft: ClassworkDraft = {
      items: [
        { ...complete("skipped"), correctOption: "" },
        { ...complete("asked"), distractorMisconceptions: { B: "mine", C: "kept" } },
      ],
    };
    const derivable = derivableItems(draft);
    const next = withSuggestedMisconceptions(draft, derivable, {
      items: [{ option_misconceptions: { B: "suggested" } }],
    });
    expect(next.items[0].distractorMisconceptions).toEqual({});
    expect(next.items[1].distractorMisconceptions).toEqual({ B: "suggested", C: "kept" });
  });

  it("leaves an item alone when the response has no entry for it", () => {
    const draft: ClassworkDraft = { items: [complete("asked")] };
    const next = withSuggestedMisconceptions(draft, derivableItems(draft), { items: [] });
    expect(next.items[0].distractorMisconceptions).toEqual({});
  });

  it("skips an item that was removed while the suggestions were loading", () => {
    const draft: ClassworkDraft = { items: [complete("a"), complete("b")] };
    const derivable = derivableItems(draft);
    const afterRemoval = removeItem(draft, 1);
    const next = withSuggestedMisconceptions(afterRemoval, derivable, {
      items: [{ option_misconceptions: { B: "x" } }, { option_misconceptions: { B: "y" } }],
    });
    expect(next.items).toHaveLength(1);
    expect(next.items[0].distractorMisconceptions).toEqual({ B: "x" });
  });
});

describe("option edits", () => {
  const item = complete("q");

  it("sets one option's text and leaves the rest", () => {
    const next = withOptionText(item, "B", "changed");
    expect(next.options.map((option) => option.text)).toEqual(["1", "changed", ""]);
  });

  it("sets one misconception code and keeps the others", () => {
    const withB = withMisconception(item, "B", "x");
    expect(withMisconception(withB, "C", "y").distractorMisconceptions).toEqual({ B: "x", C: "y" });
  });

  it("adds an option under the first free key", () => {
    const next = withOptionAdded({
      ...item,
      options: [
        { key: "A", text: "1" },
        { key: "C", text: "3" },
      ],
    });
    expect(next.options.map((option) => option.key)).toEqual(["A", "C", "B"]);
  });

  it("adds no option once the keys are used up", () => {
    const full = { ...item, options: "ABCDEFGH".split("").map((key) => ({ key, text: key })) };
    expect(withOptionAdded(full)).toBe(full);
    expect(canAddOption(full)).toBe(false);
    expect(canAddOption(item)).toBe(true);
  });

  it("clears the correct mark with the correct option only", () => {
    expect(withOptionRemoved(item, "A").correctOption).toBe("");
    expect(withOptionRemoved(item, "B").correctOption).toBe("A");
    expect(withOptionRemoved(item, "B").options.map((option) => option.key)).toEqual(["A", "C"]);
  });

  it("allows removing an option only while more than two remain", () => {
    expect(canRemoveOption(item)).toBe(true);
    expect(canRemoveOption({ ...item, options: item.options.slice(0, 2) })).toBe(false);
  });

  it("asks for a misconception on wrong options that have text", () => {
    const [a, b, c] = item.options;
    expect(asksMisconception(item, a)).toBe(false);
    expect(asksMisconception(item, b)).toBe(true);
    expect(asksMisconception(item, c)).toBe(false);
    expect(asksMisconception(item, { key: "D", text: "  " })).toBe(false);
  });
});
