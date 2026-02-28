"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ExplanationBlock as ExplanationBlockType } from "@/shared/types/lesson-schema";

import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

export function ExplanationBlock({ block }: { block: ExplanationBlockType }) {
  return (
    <div className="prose prose-slate max-w-none text-[color:var(--ink)]">
      <Markdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
      >
        {block.content}
      </Markdown>
    </div>
  );
}
