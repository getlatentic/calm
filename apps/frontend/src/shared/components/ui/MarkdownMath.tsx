import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

/**
 * Render Markdown + LaTeX ($...$) the way generated packs are shown (KaTeX), so a
 * teacher entering content by hand can preview the formatted result. Shared so any
 * feature can reuse it without cross-feature imports.
 */
export function MarkdownMath({ text }: { text: string }) {
  return (
    <div className="prose prose-sm max-w-none leading-6 text-(--ink)">
      <Markdown
        remarkPlugins={[remarkGfm, remarkBreaks, remarkMath]}
        rehypePlugins={[rehypeKatex]}
      >
        {text}
      </Markdown>
    </div>
  );
}
