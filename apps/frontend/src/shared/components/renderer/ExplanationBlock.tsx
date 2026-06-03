"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { ExplanationBlock as ExplanationBlockType } from "@/shared/types/lesson-schema";
import { repairArrayRowSeparators } from "@/shared/utils/latex";

import remarkMath from "remark-math";
import rehypeMathjax from "rehype-mathjax/browser";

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
