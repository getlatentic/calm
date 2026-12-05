import type { ReactElement } from "react";
import Markdown, { type Options } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { splitFigures, type TextPart } from "../figures/figures";
import { assertNever } from "../lib/assertNever";
import { tidyMathMarkdown } from "./mathMarkdown";
import { resolveRichPart } from "./richPartView";

import { mathRehypePlugins, remarkNoIndentedCode } from "./mathPlugins";
import { TextbookImage } from "../figures/TextbookImage";
import { TikzFigure } from "../figures/TikzFigure";

const MARKDOWN_COMPONENTS = {
  img: ({ src, alt }: { src?: string | Blob; alt?: string }) =>
    typeof src === "string" ? <TextbookImage src={src} alt={alt} /> : null,
};

function RichPart({
  part,
  prepare,
  remarkPlugins,
}: {
  part: TextPart;
  prepare: (markdown: string) => string;
  remarkPlugins: Options["remarkPlugins"];
}): ReactElement | null {
  const view = resolveRichPart(part);
  switch (view.kind) {
    case "figure":
      return <TikzFigure source={view.source} />;
    case "blank":
      return null;
    case "markdown":
      return (
        <Markdown remarkPlugins={remarkPlugins} rehypePlugins={mathRehypePlugins} components={MARKDOWN_COMPONENTS}>
          {tidyMathMarkdown(prepare(view.text))}
        </Markdown>
      );
    default:
      return assertNever(view);
  }
}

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
      {splitFigures(text).map((part, index) => (
        <RichPart key={index} part={part} prepare={prepare} remarkPlugins={remarkPlugins} />
      ))}
    </>
  );
}
