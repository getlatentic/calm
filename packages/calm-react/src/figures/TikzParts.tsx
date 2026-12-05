import type { ReactNode } from "react";

export function FigureFallback({ children }: { children: ReactNode }) {
  return <p className="my-3 text-center text-sm italic text-muted-foreground">{children}</p>;
}

export function FigureBox({ children }: { children: ReactNode }) {
  return <figure className="my-3 flex justify-center">{children}</figure>;
}

export function DrawnFigure({ src, alt, onError }: { alt: string; onError: () => void; src: string; }) {
  return <img alt={alt} className="h-auto max-w-full" decoding="async" loading="lazy" src={src} onError={onError} />;
}

export function FigurePlaceholder() {
  return <div className="h-24 w-full max-w-sm animate-pulse rounded bg-muted" />;
}
