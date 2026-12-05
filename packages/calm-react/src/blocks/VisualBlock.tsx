import type { ReactElement } from "react";

import { VisualBlock as VisualBlockType } from "./lesson-schema";
import { stripSourceCitations } from "../text/strip-source-citations";

import { RichText } from "../text/RichText";
import { TextbookImage } from "../figures/TextbookImage";
import { TikzFigure } from "../figures/TikzFigure";
import { MissingImage, VisualCaption, VisualCard } from "./BlockParts";
import { assertNever } from "../lib/assertNever";
import { visualFigure, type VisualFigure } from "./visualFigure";

function Figure({ figure, caption }: { figure: VisualFigure; caption?: string }): ReactElement | null {
  switch (figure.kind) {
    case "image":
      return <TextbookImage src={figure.url} alt={figure.alt} className="max-h-64 rounded" />;
    case "tikz":
      return <TikzFigure source={figure.source} caption={caption} />;
    case "missingImage":
      return <MissingImage>No image available</MissingImage>;
    case "none":
      return null;
    default:
      return assertNever(figure);
  }
}

export function VisualBlock({ block }: { block: VisualBlockType }) {
  const caption = block.caption ?? "";
  return (
    <VisualCard>
      <Figure figure={visualFigure(block)} caption={block.caption} />
      <VisualCaption>
        <RichText text={caption} prepare={stripSourceCitations} />
      </VisualCaption>
    </VisualCard>
  );
}
