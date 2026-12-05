import type { TextPart } from "../figures/figures";

export type RichPartView = { kind: "blank" } | { kind: "figure"; source: string } | { kind: "markdown"; text: string };

/** What one piece of a text shows: a drawing, nothing for whitespace, or its markdown. */
export function resolveRichPart(part: TextPart): RichPartView {
  if (part.kind === "figure") {
    return { kind: "figure", source: part.source };
  }
  if (!part.text.trim()) {
    return { kind: "blank" };
  }
  return { kind: "markdown", text: part.text };
}
