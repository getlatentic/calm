/**
 * Strip textbook source citations from reading-note prose.
 *
 * Mirrors the backend's reading-note text cleaning (in
 * `apps/backend/src/app/domains/evaluation/application/worksheet_html/renderer.py` —
 * `_EDITORIAL_SOURCES_RE` plus `_strip_source_citations`, both applied in
 * `_render_markdown`) so the same content rendered as a PDF on the backend and
 * as HTML in the browser presents identically to students and raters.
 *
 * H1/H2 raters judge fit-to-objective, not source grounding (that lives in the
 * separate source-grounding audit pack). Three shapes are removed:
 *   1. Parenthesised `(Source: …)` annotations — the editorial "(Source: REF-1
 *      for X)" meta-commentary the model appends, the contentless `(Source:)`
 *      it sometimes leaves, and any `(Source: <text>)` in between. Removed first
 *      so stripping the inner `REF-N` never leaves a mangled `(Source: for X)`
 *      fragment. Mirrors the backend `_EDITORIAL_SOURCES_RE`.
 *   2. Whole `Sources: …` lines — the trailing citation footer most blocks end
 *      with — including an optional leading/trailing markdown emphasis `_`.
 *   3. Inline citation markers — `(REF-1)`, `[REF-1]`, `⟦REF-1⟧`, `【REF-1】`,
 *      and bare `REF-1` — wherever they appear mid-prose.
 *
 * After removal, runs of spaces from a cut are collapsed and space-before-punct
 * is tidied so the surrounding prose still reads naturally.
 */
// Any parenthesised `(Source: …)` / `(Sources: …)` annotation, content or not.
// `[^()]*` stops at the first paren so it never swallows surrounding text.
const EDITORIAL_SOURCES_RE = /\(\s*sources?\s*:[^()]*\)/gi;
const SOURCES_LINE_RE = /^(?:[ \t]*_)?[ \t]*sources?[ \t]*:/i;
const UNDERSCORE_LINE_RE = /^[ \t]*_[ \t]*$/;
const INLINE_CITATION_RES = [
  /\(\s*REF-\d+\s*\)/gi,
  /\[\s*REF-\d+\s*\]/gi,
  /⟦\s*REF-\d+\s*⟧/gi,
  /【\s*REF-\d+\s*】/gi,
  /\bREF-\d+\b/gi,
];
const PUNCTUATION_RE = /([,.;:!?])/;
const MULTISPACE_RE = /[ \t]{2,}/g;

/**
 * Replaces each `Sources: …` line with an empty line, taking with it the blank lines in front of
 * it and the lone `_` line that may open a footer set in emphasis.
 */
function withoutSourceLines(text: string): string {
  const kept: string[] = [];
  let sealed = 0;
  const dropBlankTail = (): void => {
    while (kept.length > sealed && kept[kept.length - 1]?.trim() === "") {
      kept.pop();
    }
    if (kept.length > sealed && UNDERSCORE_LINE_RE.test(kept[kept.length - 1] ?? "")) {
      kept.pop();
    }
  };
  text.split("\n").forEach((line) => {
    if (SOURCES_LINE_RE.test(line)) {
      dropBlankTail();
      kept.push("");
      sealed = kept.length;
    } else {
      kept.push(line);
    }
  });
  return kept.join("\n");
}

/** Removes every match together with the whitespace in front of it. */
function removeWithLeadingSpace(text: string, pattern: RegExp): string {
  const kept: string[] = [];
  const end = [...text.matchAll(pattern)].reduce((last, match) => {
    const start = match.index;
    kept.push(text.slice(last, start).trimEnd());
    return start + match[0].length;
  }, 0);
  kept.push(text.slice(end));
  return kept.join("");
}

function trimBlanksEnd(text: string): string {
  let end = text.length;
  while (end > 0 && (text[end - 1] === " " || text[end - 1] === "\t")) {
    end -= 1;
  }
  return text.slice(0, end);
}

/** Drops the spaces and tabs in front of each punctuation mark. */
function withoutSpaceBeforePunctuation(text: string): string {
  const pieces = text.split(PUNCTUATION_RE);
  return pieces
    .map((piece, index) => (index % 2 === 0 && index < pieces.length - 1 ? trimBlanksEnd(piece) : piece))
    .join("");
}

/**
 * Remove textbook source citations from H1/H2 reading-note prose.
 *
 * Pass the raw markdown content of a reading-note block; returns the same
 * markdown with `(Source: …)` annotations, `Sources: …` footers, and inline
 * `REF-N` markers removed. Markdown structure (headings, lists, emphasis, math)
 * is preserved.
 * @param text - Raw markdown content of a reading-note block.
 * @returns The same markdown with all source-citation markers removed.
 */
export function stripSourceCitations(text: string): string {
  const withoutEditorial = removeWithLeadingSpace(text, EDITORIAL_SOURCES_RE);
  const withoutLines = withoutSourceLines(withoutEditorial);
  const withoutInline = INLINE_CITATION_RES.reduce(removeWithLeadingSpace, withoutLines);
  const tidied = withoutSpaceBeforePunctuation(withoutInline);
  return tidied
    .split("\n")
    .map((line) =>
      line.length > 0 && (line.startsWith(" ") || line.startsWith("\t")) ? line : line.replace(MULTISPACE_RE, " "),
    )
    .join("\n");
}
