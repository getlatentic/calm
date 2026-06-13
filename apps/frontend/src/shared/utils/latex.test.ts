import { describe, expect, it } from "vitest";

import { repairArrayRowSeparators } from "./latex";

// Collapse runs of whitespace so assertions don't depend on exact spacing.
const norm = (value: string): string => value.replace(/\s+/g, " ").trim();

describe("repairArrayRowSeparators", () => {
  it("inserts the missing \\\\ before an \\hline that follows row content", () => {
    const out = norm(
      repairArrayRowSeparators("\\begin{array}{cc} a & b \\hline c & d \\end{array}"),
    );
    expect(out).toContain("a & b \\\\ \\hline c & d");
  });

  it("leaves the leading top-border \\hline (straight after the column spec) alone", () => {
    const out = norm(
      repairArrayRowSeparators("\\begin{array}{cc} \\hline a & b \\\\ \\end{array}"),
    );
    expect(out).toContain("\\hline a & b");
    expect(out).not.toContain("\\\\ \\hline a & b"); // no spurious terminator before it
  });

  it("does not double-terminate rows already ending in \\\\", () => {
    const out = norm(repairArrayRowSeparators("\\begin{array}{c} a \\\\ \\hline b \\end{array}"));
    expect(out).not.toContain("\\\\ \\\\"); // no `\\ \\` doubled terminator
    expect(out).toContain("a \\\\ \\hline b");
  });

  it("repairs every \\hline across multiple rows", () => {
    const out = norm(repairArrayRowSeparators("\\begin{array}{c} a \\hline b \\hline c \\end{array}"));
    expect(out).toContain("a \\\\ \\hline b \\\\ \\hline c");
  });

  it("leaves content with no array environment untouched", () => {
    const input = "Prose with $x^2$ and a stray \\hline outside any array.";
    expect(repairArrayRowSeparators(input)).toBe(input);
  });

  it("repairs multiple independent array blocks in one string", () => {
    const out = repairArrayRowSeparators(
      "\\begin{array}{c} a \\hline b \\end{array} then \\begin{array}{c} c \\hline d \\end{array}",
    );
    expect((out.match(/\\\\ \\hline/g) ?? []).length).toBe(2);
  });
});
