"use client";

import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkMath from "remark-math";
import rehypeMathjax from "rehype-mathjax/browser";

import { API_BASE_URL } from "@/shared/api/client";
import { VisualBlock as VisualBlockType } from "@/shared/types/lesson-schema";

/**
 * Rewrite a remote textbook figure URL to the backend's local cache
 * (`/static/figures/<file>`), so rendering does not depend on the external textbook CDN.
 * Non-textbook URLs pass through unchanged; on a local cache miss the `<img>` falls back
 * to the original remote URL via `onError`.
 */
function localFigureSrc(url: string): string {
  if (!/electricbookworks\.github\.io|siyavula/.test(url)) return url;
  const filename = url.split("/").pop();
  return filename ? `${API_BASE_URL}/static/figures/${filename}` : url;
}

export function VisualBlock({ block }: { block: VisualBlockType }) {
  return (
    <div className="my-6 flex flex-col items-center justify-center rounded-lg border border-[color:var(--line)] bg-[color:var(--surface-sunken)] p-6">
      {block.variant === "image" && block.url ? (
        <img
          src={localFigureSrc(block.url)}
          alt={block.caption || "Lesson visual"}
          className="max-h-64 rounded shadow-sm"
          onError={(event) => {
            // Local cache miss → fall back to the original remote URL (guarded against loop).
            const image = event.currentTarget;
            if (block.url && image.src !== block.url) image.src = block.url;
          }}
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
