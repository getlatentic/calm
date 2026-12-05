import type { ReactElement } from "react";

import { TextbookImage } from "../figures/TextbookImage";
import { TikzFigure } from "../figures/TikzFigure";
import { assertNever } from "../lib/assertNever";
import { RichText } from "../text/RichText";
import { stripSourceCitations } from "../text/strip-source-citations";
import { MissingImage, VisualCaption, VisualCard } from "./BlockParts";
import { VisualBlock as VisualBlockType } from "./lesson-schema";
import { visualFigure, type VisualFigure } from "./visualFigure";

function Figure({ figure, caption }: { caption?: string; figure: VisualFigure; }): null | ReactElement {
  switch (figure.kind) {
    case "image":
      return <TextbookImage alt={figure.alt} className="max-h-64 rounded" src={figure.url} />;
    case "missingImage":
      return <MissingImage>No image available</MissingImage>;
    case "none":
      return null;
    case "tikz":
      return <TikzFigure caption={caption} source={figure.source} />;
    default:
      return assertNever(figure);
  }
}

export function VisualBlock({ block }: { block: VisualBlockType }) {
  const caption = block.caption ?? "";
  return (
    <VisualCard>
      <Figure caption={block.caption} figure={visualFigure(block)} />
      <VisualCaption>
        <RichText prepare={stripSourceCitations} text={caption} />
      </VisualCaption>
    </VisualCard>
  );
}
