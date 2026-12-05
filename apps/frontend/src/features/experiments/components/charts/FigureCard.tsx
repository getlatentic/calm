import { ReactNode, useRef } from "react";

import { Button } from "@/shared/components/ui/button";

import { downloadPng, downloadSvg } from "./figureExport";

type FigureCardProps = {
  caption?: string;
  children: ReactNode;
  filename: string;
  title: string;
};

/** A titled chart card with SVG/PNG figure export for the thesis report. */
export function FigureCard({ title, caption, filename, children }: FigureCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <section className="border border-border bg-card p-4">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-foreground">{title}</h3>
          {caption && <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{caption}</p>}
        </div>
        <div className="flex shrink-0 gap-3 text-xs">
          <Button
            className="h-auto px-0 text-xs font-normal text-muted-foreground hover:text-foreground hover:no-underline"
            size="sm"
            variant="link"
            onClick={() => downloadSvg(ref.current, `${filename}.svg`)}
          >
            SVG
          </Button>
          <Button
            className="h-auto px-0 text-xs font-normal text-muted-foreground hover:text-foreground hover:no-underline"
            size="sm"
            variant="link"
            onClick={() => downloadPng(ref.current, `${filename}.png`)}
          >
            PNG
          </Button>
        </div>
      </header>
      <div ref={ref}>{children}</div>
    </section>
  );
}
