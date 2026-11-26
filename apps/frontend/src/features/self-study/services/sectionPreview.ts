import type { ReviewNoteSection } from "@calm/react";

const MAX_CHARS = 140;

/** Markdown and LaTeX read as noise in a one-line preview, so they are taken out. */
function plainText(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s+.*$/gm, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/[*_`>|]/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The first sentence of a section's explanation, without maths, to say what the section is about
 * before the lesson starts. A section that opens with an example or a diagram has no preview.
 */
export function sectionPreview(section: ReviewNoteSection): string | null {
  const explanation = section.blocks.find((block) => block.type === "explanation");
  if (explanation?.type !== "explanation") return null;
  const sentences = plainText(explanation.content).match(/[^.!?]+[.!?]/g) ?? [];
  const first = sentences.map((sentence) => sentence.trim()).find((sentence) => !sentence.includes("$") && sentence.length > 12);
  if (first === undefined) return null;
  return first.length > MAX_CHARS ? `${first.slice(0, MAX_CHARS - 1).trimEnd()}…` : first;
}
