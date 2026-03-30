"use client";

import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkMath from "remark-math";
import rehypeMathjax from "rehype-mathjax/browser";
import { VisualBlock as VisualBlockType } from "@/shared/types/lesson-schema";

export function VisualBlock({ block }: { block: VisualBlockType }) {
  return (
    <div className="my-6 flex flex-col items-center justify-center rounded-lg border border-[color:var(--line)] bg-[color:var(--surface-sunken)] p-6">
      {block.variant === "image" && block.url ? (
        <img
          src={block.url}
          alt={block.caption || "Lesson visual"}
          className="max-h-64 rounded shadow-sm"
        />
      ) : block.variant === "image" ? (
        <div className="flex h-32 w-full items-center justify-center rounded bg-gray-100 text-gray-400">
          No image available
        </div>
      ) : null}
      {/* TODO: Implement Clock/NumberLine diagrams */}
      <div className="mt-2 text-sm text-[color:var(--muted)] italic prose prose-sm max-w-none">
        <Markdown remarkPlugins={[remarkBreaks, remarkMath]} rehypePlugins={[rehypeMathjax]}>
          {block.caption || ""}
        </Markdown>
      </div>
    </div>
  );
}
