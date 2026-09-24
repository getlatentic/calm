import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

import { normalizeMathDelimiters } from "@/shared/utils/latex";

/** A line of generated note text: markdown with $LaTeX$ maths. */
export function NoteText({ text }: { text: string }) {
  return (
    <div className="prose prose-slate max-w-none text-sm text-(--ink)">
      <Markdown
        remarkPlugins={[remarkGfm, remarkBreaks, remarkMath]}
        rehypePlugins={[rehypeKatex]}
      >
        {normalizeMathDelimiters(text)}
      </Markdown>
    </div>
  );
}
