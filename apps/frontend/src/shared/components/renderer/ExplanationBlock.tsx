"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { ExplanationBlock as ExplanationBlockType } from "@/shared/types/lesson-schema";

import remarkMath from "remark-math";
import rehypeMathjax from "rehype-mathjax/browser";

/**
 * Repair malformed LaTeX `array` rows before MathJax sees them.
 *
 * LLM-generated tables sometimes separate rows with a bare `\hline` and omit the
 * `\\` row terminator that LaTeX requires before it — e.g.
 *   `… {Powers of ten}  \hline \text{Ten} …`
 * which MathJax rejects with "Misplaced \hline", collapsing the whole table.
 *
 * This deterministically inserts the missing `\\` before every `\hline` that
 * follows row content, while leaving alone (a) the leading top-border `\hline`
 * straight after the column spec and (b) rows already terminated with `\\`.
 * Valid arrays pass through unchanged.
 */
function repairArrayRowSeparators(content: string): string {
  return content.replace(
    /(\\begin\{array\}\{[^}]*\})([\s\S]*?)(\\end\{array\})/g,
    (_full, open: string, body: string, close: string) => {
      const segments = body.split(/\s*\\hline\s*/);
      let out = segments[0] ?? "";
      for (let i = 1; i < segments.length; i += 1) {
        const previous = (segments[i - 1] ?? "").trim();
        const needsRowTerminator = previous !== "" && !previous.endsWith("\\\\");
        out += (needsRowTerminator ? " \\\\ \\hline " : " \\hline ") + (segments[i] ?? "");
      }
      return open + out + close;
    },
  );
}

export function ExplanationBlock({ block }: { block: ExplanationBlockType }) {
  return (
    <div className="prose prose-slate max-w-none text-[color:var(--ink)]">
      <Markdown
        remarkPlugins={[remarkGfm, remarkBreaks, remarkMath]}
        rehypePlugins={[rehypeMathjax]}
      >
        {repairArrayRowSeparators(block.content)}
      </Markdown>
    </div>
  );
}
