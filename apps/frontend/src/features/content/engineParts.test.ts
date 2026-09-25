import { describe, expect, it } from "vitest";

import { fieldTitle, fieldsOf } from "./engineParts";
import { PartField } from "./types";

const PARTS: PartField[] = [
  { name: "title", description: "A heading", type: "text", required: true },
  {
    name: "worked_examples",
    description: "Examples",
    type: "items",
    required: true,
    fields: [{ name: "problem", description: "The problem", type: "markdown", required: true }],
  },
];

describe("engine content fields", () => {
  it("reads a field name as words", () => {
    expect(fieldTitle("worked_examples")).toBe("Worked examples");
  });

  it("draws the spec's fields in the spec's order", () => {
    expect(fieldsOf({ worked_examples: [], title: "T" }, PARTS)).toBe(PARTS);
  });

  it("draws the part's own keys while the spec loads", () => {
    expect(fieldsOf({ title: "T", tips: ["a"] }, null).map((f) => [f.name, f.type])).toEqual([
      ["title", "markdown"],
      ["tips", "list"],
    ]);
  });
});
