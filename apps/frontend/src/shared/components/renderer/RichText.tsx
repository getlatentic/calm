import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { splitFigures } from "@/shared/utils/figures";

import { TikzFigure } from "./TikzFigure";

const WITH_TABLES = [remarkGfm, remarkBreaks, remarkMath];
const WITHOUT_TABLES = [remarkBreaks, remarkMath];

/**
 * Markdown with maths, and any TikZ drawing in it drawn as a figure. The drawings are lifted
 * out before `prepare` runs on the text, so nothing that tidies prose can alter a drawing.
 */
export function RichText({
  text,
  prepare = (markdown) => markdown,
  tables = false,
}: {
  text: string;
  prepare?: (markdown: string) => string;
  tables?: boolean;
}) {
  return (
    <>
      {splitFigures(text).map((part, index) =>
        part.kind === "figure" ? (
          <TikzFigure key={index} source={part.source} />
        ) : part.text.trim() ? (
          <Markdown
            key={index}
            remarkPlugins={tables ? WITH_TABLES : WITHOUT_TABLES}
            rehypePlugins={[rehypeKatex]}
          >
            {prepare(part.text)}
          </Markdown>
        ) : null
      )}
    </>
  );
}
