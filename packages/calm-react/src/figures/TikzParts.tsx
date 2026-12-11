import type { ReactNode } from "react";

export function FigureFallback({ children }: { children: ReactNode }) {
  return <p className="my-3 text-center text-sm text-muted-foreground italic">{children}</p>;
}

/** ``fill``: the drawing takes all the room its parent gives, as on a slide; else it sits in the text. */
export function FigureBox({ children, fill }: { children: ReactNode; fill: boolean }) {
  const room = fill ? "m-0 h-full w-full items-center" : "my-3";
  return <figure className={`flex justify-center ${room}`}>{children}</figure>;
}

export function DrawnFigure({
  src,
  alt,
  fill,
  onError,
}: {
  alt: string;
  fill: boolean;
  onError: () => void;
  src: string;
}) {
  const size = fill ? "h-full w-full object-contain" : "h-auto max-w-full";
  return <img alt={alt} className={size} decoding="async" loading="lazy" src={src} onError={onError} />;
}

export function FigurePlaceholder() {
  return <div className="h-24 w-full max-w-sm animate-pulse rounded bg-muted" />;
}
