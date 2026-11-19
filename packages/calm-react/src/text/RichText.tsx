import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { splitFigures } from "../figures/figures";
import { tidyMathMarkdown } from "./mathMarkdown";

import { mathRehypePlugins, remarkNoIndentedCode } from "./mathPlugins";
import { TextbookImage } from "../figures/TextbookImage";
import { TikzFigure } from "../figures/TikzFigure";

const MARKDOWN_COMPONENTS = {
  img: ({ src, alt }: { src?: string | Blob; alt?: string }) =>
    typeof src === "string" ? <TextbookImage src={src} alt={alt} /> : null,
};

/**
 * Markdown with maths, and any TikZ drawing in it drawn as a figure. A textbook image loads
 * from the API's copy. The drawings are lifted
 * out before `prepare` runs on the text, so nothing that tidies prose can alter a drawing.
 * Each newline breaks the line unless `breaks` is off, as it is for hard-wrapped documents.
 */
export function RichText({
  text,
  prepare = (markdown) => markdown,
  tables = false,
  breaks = true,
}: {
  text: string;
  prepare?: (markdown: string) => string;
  tables?: boolean;
  breaks?: boolean;
}) {
  const remarkPlugins = [
    ...(tables ? [remarkGfm] : []),
    ...(breaks ? [remarkBreaks] : []),
    remarkMath,
    remarkNoIndentedCode,
  ];
  return (
    <>
      {splitFigures(text).map((part, index) =>
        part.kind === "figure" ? (
          <TikzFigure key={index} source={part.source} />
        ) : part.text.trim() ? (
          <Markdown
            key={index}
            remarkPlugins={remarkPlugins}
            rehypePlugins={mathRehypePlugins}
            components={MARKDOWN_COMPONENTS}
          >
            {tidyMathMarkdown(prepare(part.text))}
          </Markdown>
        ) : null,
      )}
    </>
  );
}
