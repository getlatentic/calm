"use client";

import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { WorkedExampleBlock as WorkedExampleBlockType } from "@/shared/types/lesson-schema";
import { normalizeMathDelimiters } from "@/shared/utils/latex";

export function WorkedExampleBlock({
  block,
}: {
  block: WorkedExampleBlockType;
}) {
  return (
    <div className="my-6 rounded-lg border-l-4 border-accent-solid bg-surface-sunken p-5">
      <div className="mb-3 font-bold uppercase tracking-wider text-accent-solid text-xs">
        Worked Example
      </div>
      <div className="prose prose-sm mb-4 font-medium text-ink">
        <Markdown remarkPlugins={[remarkBreaks, remarkMath]} rehypePlugins={[rehypeKatex]}>
          {normalizeMathDelimiters(block.problem)}
        </Markdown>
      </div>

      <div className="space-y-3">
        {block.steps.map((step, idx) => (
          <div key={idx} className="flex gap-3">
            <div className="shrink-0 flex h-6 w-6 items-center justify-center rounded-none bg-accent-soft text-xs font-bold text-accent-deep">
              {idx + 1}
            </div>
            <div className="prose prose-sm text-muted-ink">
              <Markdown
                remarkPlugins={[remarkBreaks, remarkMath]}
                rehypePlugins={[rehypeKatex]}
              >
                {normalizeMathDelimiters(step.content)}
              </Markdown>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <span className="font-bold text-ink">Answer: </span>
        <div className="inline-block font-mono text-accent-deep align-middle prose prose-sm max-w-none">
          <Markdown remarkPlugins={[remarkBreaks, remarkMath]} rehypePlugins={[rehypeKatex]}>
            {normalizeMathDelimiters(block.final_answer)}
          </Markdown>
        </div>
      </div>
    </div>
  );
}
