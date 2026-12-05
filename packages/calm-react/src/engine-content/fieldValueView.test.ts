import { describe, expect, it } from "vitest";

import type { PartField } from "../content-types";

import { fieldValueView, yesNoText } from "./fieldValueView";

const field = (type: PartField["type"]): PartField => ({ name: "f", description: "", type, required: true });

describe("fieldValueView", () => {
  it("draws a group's object as a group", () => {
    expect(fieldValueView(field("group"), { a: 1 })).toEqual({ kind: "group", row: { a: 1 } });
  });
  it("draws an items field's array as items", () => {
    expect(fieldValueView(field("items"), [{ q: 1 }])).toEqual({ kind: "items", rows: [{ q: 1 }] });
  });
  it("draws any other array as bullets of text", () => {
    expect(fieldValueView(field("list"), ["x", 2])).toEqual({ kind: "bullets", entries: ["x", "2"] });
  });
  it("draws yes_no as yes or no, and the rest as text", () => {
    expect(fieldValueView(field("yes_no"), false)).toEqual({ kind: "yesNo", yes: false });
    expect(fieldValueView(field("text"), 5)).toEqual({ kind: "text", text: "5" });
    expect(fieldValueView(field("group"), "plain")).toEqual({ kind: "text", text: "plain" });
  });
  it("words a yes or no answer", () => {
    expect(yesNoText(true)).toBe("Yes");
    expect(yesNoText(false)).toBe("No");
  });
});
