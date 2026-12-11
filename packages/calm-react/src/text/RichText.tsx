import type { ReactElement } from "react";

import Markdown, { type Components, type Options } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { splitFigures, type TextPart } from "../figures/figures";
import { TextbookImage } from "../figures/TextbookImage";
import { TikzFigure } from "../figures/TikzFigure";
import { assertNever } from "../lib/assertNever";
import { keepContentLinks } from "./contentLink";
import { MarkdownLink, type OnContentLink } from "./MarkdownLink";
import { tidyMathMarkdown } from "./mathMarkdown";
import { mathRehypePlugins, remarkNoIndentedCode } from "./mathPlugins";
import { resolveRichPart } from "./richPartView";

const markdownComponents = (onContentLink?: OnContentLink): Components => ({
  img: ({ src, alt }) => (typeof src === "string" ? <TextbookImage alt={alt} src={src} /> : null),
  a: ({ href, children }) => (
    <MarkdownLink href={href} onContentLink={onContentLink}>
      {children}
    </MarkdownLink>
  ),
});

function RichPart({
  part,
  prepare,
  remarkPlugins,
  onContentLink,
}: {
  onContentLink?: OnContentLink;
  part: TextPart;
  prepare: (markdown: string) => string;
  remarkPlugins: Options["remarkPlugins"];
}): null | ReactElement {
  const view = resolveRichPart(part);
  switch (view.kind) {
    case "blank":
      return null;
    case "figure":
      return <TikzFigure source={view.source} />;
    case "markdown":
      return (
        <Markdown
          components={markdownComponents(onContentLink)}
          rehypePlugins={mathRehypePlugins}
          remarkPlugins={remarkPlugins}
          urlTransform={keepContentLinks}
        >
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
 * Each newline breaks the line unless `breaks` is off, as it is for hard-wrapped documents. A link
 * to content the agent saved goes to `onContentLink`.
 */
export function RichText({
  text,
  prepare = (markdown) => markdown,
  tables = false,
  breaks = true,
  onContentLink,
}: {
  breaks?: boolean;
  onContentLink?: OnContentLink;
  prepare?: (markdown: string) => string;
  tables?: boolean;
  text: string;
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
        <RichPart
          key={index}
          part={part}
          prepare={prepare}
          remarkPlugins={remarkPlugins}
          onContentLink={onContentLink}
        />
      ))}
    </>
  );
}
