import type { VisualBlock } from "./lesson-schema";

import { nonEmpty } from "../text/nonEmpty";

/** What a visual block draws: a textbook image, a teacher's TikZ drawing, a gap, or nothing. */
export type VisualFigure =
  | { alt: string; kind: "image"; url: string }
  | { kind: "missingImage" }
  | { kind: "none" }
  | { kind: "tikz"; source: string };

export function visualFigure(block: VisualBlock): VisualFigure {
  if (block.variant === "image" && block.url) {
    return { kind: "image", url: block.url, alt: nonEmpty(block.caption, "Lesson visual") };
  }
  if (block.variant === "diagram_tikz" && block.source_tikz) {
    return { kind: "tikz", source: block.source_tikz };
  }
  if (block.variant === "image") {
    return { kind: "missingImage" };
  }
  return { kind: "none" };
}
