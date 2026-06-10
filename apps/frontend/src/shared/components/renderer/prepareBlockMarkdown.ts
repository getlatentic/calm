import { normalizeMathDelimiters } from "@/shared/utils/latex";
import { stripSourceCitations } from "@/shared/utils/strip-source-citations";

/**
 * Prepare a review-note block's markdown for display.
 *
 * Normalises math delimiters, then strips textbook source citations — whole
 * `Sources: …` footers, inline `REF-N` markers, and contentless `(Source:)`
 * markers. This mirrors the backend renderer, which strips citations from
 * *every* block type's text via `_render_markdown`, so the browser HTML and the
 * WeasyPrint PDF present identically. Use for worked-example, practice and
 * visual block text; `ExplanationBlock` has its own prep (it also repairs array
 * separators and supports the audit `keepSourceCitations` escape hatch).
 *
 * @param text - Raw markdown of a block text field (problem, step, answer, …).
 * @returns The same markdown, math-normalised and citation-stripped.
 */
export function prepareBlockMarkdown(text: string): string {
  return stripSourceCitations(normalizeMathDelimiters(text));
}
