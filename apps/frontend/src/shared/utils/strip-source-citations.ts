/**
 * Strip textbook source citations from reading-note prose.
 *
 * Mirrors the backend's `_strip_source_citations` (in
 * `apps/backend/app/domains/evaluation/application/worksheet_html/renderer.py`)
 * so the same content rendered as a PDF on the backend and as HTML in the
 * browser presents identically to raters.
 *
 * H1/H2 raters judge fit-to-objective, not source grounding (that lives in the
 * separate source-grounding audit pack). Two shapes are removed:
 *   1. Whole `Sources: …` lines — the trailing citation footer most blocks end
 *      with — including an optional leading/trailing markdown emphasis `_`.
 *   2. Inline citation markers — `(REF-1)`, `[REF-1]`, `⟦REF-1⟧`, `【REF-1】`,
 *      and bare `REF-1` — wherever they appear mid-prose.
 *
 * After removal, runs of spaces from a cut are collapsed and space-before-punct
 * is tidied so the surrounding prose still reads naturally.
 */
const SOURCES_LINE_RE = /^[ \t]*_?\s*sources?\s*:.*?_?[ \t]*$/gim;
const INLINE_CITATION_RE =
  /\s*(?:\(\s*REF-\d+\s*\)|\[\s*REF-\d+\s*\]|⟦\s*REF-\d+\s*⟧|【\s*REF-\d+\s*】|\bREF-\d+\b)/gi;
const SPACE_BEFORE_PUNCT_RE = /[ \t]+([,.;:!?])/g;
const MULTISPACE_RE = /[ \t]{2,}/g;

/**
 * Remove textbook source citations from H1/H2 reading-note prose.
 *
 * Pass the raw markdown content of an `ExplanationBlock`; returns the same
 * markdown with `Sources: …` footers and inline `REF-N` markers removed.
 * Markdown structure (headings, lists, emphasis, math) is preserved.
 *
 * @param text - Raw markdown content of a reading-note block.
 * @returns The same markdown with all source-citation markers removed.
 */
export function stripSourceCitations(text: string): string {
  const withoutLines = text.replace(SOURCES_LINE_RE, "");
  const withoutInline = withoutLines.replace(INLINE_CITATION_RE, "");
  const tidied = withoutInline.replace(SPACE_BEFORE_PUNCT_RE, "$1");
  return tidied
    .split("\n")
    .map((line) =>
      line.length > 0 && (line[0] === " " || line[0] === "\t")
        ? line
        : line.replace(MULTISPACE_RE, " "),
    )
    .join("\n");
}
