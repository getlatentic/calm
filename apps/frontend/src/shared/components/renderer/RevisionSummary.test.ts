import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RevisionSummary } from "./RevisionSummary";

describe("RevisionSummary", () => {
  const html = renderToStaticMarkup(
    createElement(RevisionSummary, {
      text: 'Swapped the pizza in "intro01" for a bar shaded to \\(\\frac{3}{5}\\).',
    }),
  );

  it("draws the maths", () => {
    expect(html).toContain('class="katex"');
    expect(html).not.toContain("\\(");
  });

  it("shows no internal id", () => {
    expect(html).not.toContain("intro01");
  });
});
