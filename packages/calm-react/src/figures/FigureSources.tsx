import { createContext, useContext, type ReactNode } from "react";

/** Where a host serves the figures a material shows. */
export type FigureSources = {
  /** The URL of a TikZ drawing's SVG, by the drawing's id (the SHA-256 of its source). */
  tikz?: (id: string) => string;
  /** The URL a textbook image is loaded from, given the URL the material names. */
  textbookImage?: (url: string) => string;
};

const FiguresContext = createContext<FigureSources>({});

/** Tells the renderers inside it where the host serves figures. */
export function FigureSourcesProvider({
  sources,
  children,
}: {
  sources: FigureSources;
  children: ReactNode;
}) {
  return <FiguresContext value={sources}>{children}</FiguresContext>;
}

export function useFigureSources(): FigureSources {
  return useContext(FiguresContext);
}
