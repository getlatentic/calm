"use client";

import { ReactNode, useRef } from "react";

import { downloadPng, downloadSvg } from "./figureExport";

type FigureCardProps = {
  title: string;
  caption?: string;
  filename: string;
  children: ReactNode;
};

/** A titled chart card with SVG/PNG figure export for the thesis report. */
export function FigureCard({ title, caption, filename, children }: FigureCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <section className="rounded-2xl border border-[color:var(--line)] bg-[color:var(--surface)] p-4">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[color:var(--ink)]">{title}</h3>
          {caption ? (
            <p className="mt-0.5 text-xs leading-5 text-[color:var(--muted)]">{caption}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2 text-xs">
          <button
            className="font-semibold text-[color:var(--accent-deep)] hover:underline"
            onClick={() => downloadSvg(ref.current, `${filename}.svg`)}
            type="button"
          >
            SVG
          </button>
          <button
            className="font-semibold text-[color:var(--accent-deep)] hover:underline"
            onClick={() => downloadPng(ref.current, `${filename}.png`)}
            type="button"
          >
            PNG
          </button>
        </div>
      </header>
      <div ref={ref}>{children}</div>
    </section>
  );
}
