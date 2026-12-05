import { expect, it } from "vitest";

import { resolveRichPart } from "./richPartView";

it("shows a figure part as its drawing", () => {
  expect(resolveRichPart({ kind: "figure", source: "\\begin{tikzpicture}" })).toEqual({
    kind: "figure",
    source: "\\begin{tikzpicture}",
  });
});

it("shows nothing for text that is only whitespace", () => {
  expect(resolveRichPart({ kind: "text", text: " \n\t " })).toEqual({ kind: "blank" });
});

it("keeps the text of a part that has words, untrimmed", () => {
  expect(resolveRichPart({ kind: "text", text: "  hello\n" })).toEqual({ kind: "markdown", text: "  hello\n" });
});
