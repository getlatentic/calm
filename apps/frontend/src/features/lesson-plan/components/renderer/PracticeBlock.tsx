"use client";

import { useState } from "react";
import Markdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { PracticeBlock as PracticeBlockType } from "@/shared/types/lesson-schema";

export function PracticeBlock({ block }: { block: PracticeBlockType }) {
  const [showAnswer, setShowAnswer] = useState(false);

  return (
    <div className="my-6 rounded-lg border border-[color:var(--line)] bg-white p-5 shadow-sm">
      <div className="mb-3 font-bold uppercase tracking-wider text-[color:var(--ink)] text-xs">
        Your Turn
      </div>
      <div className="prose prose-sm mb-4 text-[color:var(--ink)]">
        <Markdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
          {block.question}
        </Markdown>
      </div>

      {showAnswer ? (
        <div className="rounded bg-[color:var(--accent-soft)] p-3 text-sm text-[color:var(--accent-deep)] animate-in fade-in">
          <span className="font-bold">Answer: </span>
          {block.answer}
        </div>
      ) : (
        <button
          onClick={() => setShowAnswer(true)}
          className="rounded-md bg-[color:var(--surface-raised)] px-4 py-2 text-sm font-medium text-[color:var(--ink)] border border-[color:var(--line)] hover:bg-[color:var(--surface-sunken)] transition-colors"
        >
          Check Answer
        </button>
      )}

      {block.hints && block.hints.length > 0 && (
        <div className="mt-4 text-xs text-[color:var(--muted)]">
          <details>
            <summary className="cursor-pointer hover:underline">
              Need a hint?
            </summary>
            <ul className="mt-2 list-disc pl-4 space-y-1">
              {block.hints.map((hint, idx) => (
                <li key={idx}>{hint}</li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}
