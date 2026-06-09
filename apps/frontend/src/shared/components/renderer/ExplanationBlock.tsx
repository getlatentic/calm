"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { ExplanationBlock as ExplanationBlockType } from "@/shared/types/lesson-schema";
import { normalizeMathDelimiters, repairArrayRowSeparators } from "@/shared/utils/latex";
import { stripSourceCitations } from "@/shared/utils/strip-source-citations";

import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

/**
 * Render an `ExplanationBlock`'s markdown content as HTML.
 *
 * Strips textbook source citations by default — H1/H2 raters judge
 * fit-to-objective, not source grounding (the audit pack covers that). Pass
 * `keepSourceCitations` when the consumer is the source-grounding audit
 * surface and needs the citations preserved.
 */
export function ExplanationBlock({
  block,
  keepSourceCitations = false,
}: {
  block: ExplanationBlockType;
  keepSourceCitations?: boolean;
}) {
  const prepared = normalizeMathDelimiters(repairArrayRowSeparators(block.content));
  const content = keepSourceCitations ? prepared : stripSourceCitations(prepared);
  return (
    <div className="prose prose-slate max-w-none text-[color:var(--ink)]">
      <Markdown
        remarkPlugins={[remarkGfm, remarkBreaks, remarkMath]}
        rehypePlugins={[rehypeKatex]}
      >
        {content}
      </Markdown>
    </div>
  );
}
