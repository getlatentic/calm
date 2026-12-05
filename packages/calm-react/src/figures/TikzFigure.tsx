import { useEffect, useState, type ReactElement } from "react";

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
}: {
  source: string;
  caption?: string | null;
}): ReactElement {
  const { tikz } = useFigureSources();
  const [drawn, setDrawn] = useState<{ source: string; id: string } | null>(null);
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
    case "fallback":
      return <FigureFallback>{view.text}</FigureFallback>;
    case "drawing":
      return (
        <FigureBox>
          <DrawnFigure src={view.src} alt={view.alt} onError={() => setFailed(true)} />
        </FigureBox>
      );
    case "loading":
      return (
        <FigureBox>
          <FigurePlaceholder />
        </FigureBox>
      );
    default:
      return assertNever(view);
  }
}
