import { describe, expect, it } from "vitest";

import { canImport, documentOf, importLabel } from "./importDraft";

const file = new File(["x"], "plan.docx");

describe("canImport", () => {
  it("needs text that is not blank, or a file", () => {
    expect(canImport({ text: "", file: null })).toBe(false);
    expect(canImport({ text: "  \n", file: null })).toBe(false);
    expect(canImport({ text: " plan ", file: null })).toBe(true);
    expect(canImport({ text: "", file })).toBe(true);
  });
});

describe("documentOf", () => {
  it("sends trimmed text and the file", () => {
    expect(documentOf({ text: " plan ", file })).toEqual({ text: "plan", file });
  });

  it("leaves out what is missing", () => {
    expect(documentOf({ text: "   ", file: null })).toEqual({ text: undefined, file: undefined });
  });
});

describe("importLabel", () => {
  it("says the plan is being written while it is", () => {
    expect(importLabel(true)).toBe("Writing the plan…");
    expect(importLabel(false)).toBe("Import the plan");
  });
});
