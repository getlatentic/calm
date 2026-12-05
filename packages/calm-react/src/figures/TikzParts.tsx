import type { ReactNode } from "react";

export function FigureFallback({ children }: { children: ReactNode }) {
  return <p className="my-3 text-center text-sm italic text-muted-foreground">{children}</p>;
}

export function FigureBox({ children }: { children: ReactNode }) {
  return <figure className="my-3 flex justify-center">{children}</figure>;
}

export function DrawnFigure({ src, alt, onError }: { src: string; alt: string; onError: () => void }) {
  return <img src={src} alt={alt} loading="lazy" decoding="async" className="h-auto max-w-full" onError={onError} />;
}

export function FigurePlaceholder() {
  return <div className="h-24 w-full max-w-sm animate-pulse rounded bg-muted" />;
}
