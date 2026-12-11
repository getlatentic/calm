import { type ReactElement, useEffect, useState } from "react";

import { assertNever } from "../lib/assertNever";
import { figureId } from "./figures";
import { useFigureSources } from "./FigureSources";
import { DrawnFigure, FigureBox, FigureFallback, FigurePlaceholder } from "./TikzParts";
import { tikzView } from "./tikzView";

/**
 * A teacher's TikZ drawing, drawn by the host and fetched as a small SVG only when it scrolls
 * into view. Where it cannot be drawn, or the host serves no drawings, its caption stands in;
 * its source never shows.
 */
export function TikzFigure({
  source,
  caption,
  fill = false,
}: {
  caption?: null | string;
  /** Fill the parent's room, as a slide's drawing does, rather than sit in running text. */
  fill?: boolean;
  source: string;
}): ReactElement {
  const { tikz } = useFigureSources();
  const [drawn, setDrawn] = useState<null | { id: string; source: string }>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    figureId(source).then(
      (id) => current && setDrawn({ source, id }),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [source]);

  const view = tikzView({ failed, tikz, drawnId: drawn?.source === source ? drawn.id : null, caption });
  switch (view.kind) {
    case "drawing":
      return (
        <FigureBox fill={fill}>
          <DrawnFigure alt={view.alt} fill={fill} src={view.src} onError={() => setFailed(true)} />
        </FigureBox>
      );
    case "fallback":
      return <FigureFallback>{view.text}</FigureFallback>;
    case "loading":
      return (
        <FigureBox fill={fill}>
          <FigurePlaceholder />
        </FigureBox>
      );
    default:
      return assertNever(view);
  }
}
