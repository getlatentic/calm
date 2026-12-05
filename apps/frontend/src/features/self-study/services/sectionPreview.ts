import type { ReviewNoteSection } from "@calm/react";

const MAX_CHARS = 140;

/** The sentences of a text, each with the mark that ends it; a tail with no mark is not one. */
function sentencesOf(text: string): string[] {
  const pieces = text.split(/([.!?])/);
  return pieces.flatMap((piece, index) => {
    const mark = pieces.at(index + 1);
    return index % 2 === 0 && mark !== undefined ? [`${piece}${mark}`] : [];
  });
}

/** The text with every closed `$$ ... $$` span taken out; an unclosed one is kept. */
function withoutDisplayMaths(text: string): string {
  const parts = text.split("$$");
  return parts.filter((_, index) => index % 2 === 0 || index === parts.length - 1).join(" ");
}

/** Markdown and LaTeX read as noise in a one-line preview, so they are taken out. */
function plainText(markdown: string): string {
  return withoutDisplayMaths(markdown.replace(/^#{1,6}[ \t].*$/gm, " "))
    .replace(/[*_`>|]/g, "")
    .replace(/\[([^\]]{0,300})\]\([^)]{0,500}\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The first sentence of a section's explanation, without maths, to say what the section is about
 * before the lesson starts. A section that opens with an example or a diagram has no preview.
 */
export function sectionPreview(section: ReviewNoteSection): null | string {
  const explanation = section.blocks.find((block) => block.type === "explanation");
  if (explanation?.type !== "explanation") {
    return null;
  }
  const sentences = sentencesOf(plainText(explanation.content));
  const first = sentences
    .map((sentence) => sentence.trim())
    .find((sentence) => !sentence.includes("$") && sentence.length > 12);
  if (first === undefined) {
    return null;
  }
  return first.length > MAX_CHARS ? `${first.slice(0, MAX_CHARS - 1).trimEnd()}…` : first;
}
