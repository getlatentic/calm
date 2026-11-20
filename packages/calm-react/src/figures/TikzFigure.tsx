import { useEffect, useState } from "react";

import { figureId } from "./figures";
import { useFigureSources } from "./FigureSources";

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
}) {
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

  if (failed || !tikz) {
    return (
      <p className="my-3 text-center text-sm italic text-muted-foreground">
        {caption ? `Figure: ${caption}` : "A figure the teacher drew is not available here."}
      </p>
    );
  }
  const id = drawn?.source === source ? drawn.id : null;
  return (
    <figure className="my-3 flex justify-center">
      {id ? (
        <img
          src={tikz(id)}
          alt={caption ?? "A figure the teacher drew"}
          loading="lazy"
          decoding="async"
          className="h-auto max-w-full"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="h-24 w-full max-w-sm animate-pulse rounded bg-muted" />
      )}
    </figure>
  );
}
