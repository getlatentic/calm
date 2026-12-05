import type { ReactNode } from "react";

import { type FigureSources, FigureSourcesProvider } from "@calm/react";

import { API_BASE_URL } from "@/shared/api/client";
import { localFigureSrc } from "@/shared/utils/figure-url";

/** The API draws each TikZ figure once, and keeps its own copy of each textbook image. */
const SOURCES: FigureSources = {
  tikz: (id) => `${API_BASE_URL}/figures/${id}.svg`,
  textbookImage: localFigureSrc,
};

export function FiguresProvider({ children }: { children: ReactNode }) {
  return <FigureSourcesProvider sources={SOURCES}>{children}</FigureSourcesProvider>;
}
