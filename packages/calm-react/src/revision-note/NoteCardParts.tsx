import type { ReactNode } from "react";

import type { DotState } from "./progressDots";

export function SectionCardLayout({ capped, children }: { capped: boolean; children: ReactNode }) {
  const padding = capped ? "p-4 md:flex md:min-h-0 md:flex-1 md:flex-col" : "p-5";
  return (
    <article className={`rounded-2xl border border-border bg-white ${padding}`}>
      {children}
    </article>
  );
}

export function CardHeader({ children }: { children: ReactNode }) {
  return <header className="flex flex-wrap items-center justify-between gap-2">{children}</header>;
}

export function CardHeading({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-lg font-semibold text-foreground">{children}</h3>;
}

export function BandInsight({ children }: { children: ReactNode }) {
  return <div className="mt-3">{children}</div>;
}

export function BlockStack({ capped, children }: { capped: boolean; children: ReactNode }) {
  const scrolling = capped ? "relative max-h-[70dvh] overflow-y-auto overscroll-contain pr-2 md:max-h-none md:min-h-0 md:flex-1" : "";
  return <div className={`mt-4 space-y-6 ${scrolling}`}>{children}</div>;
}

export function NoBlocksNote({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-sm text-muted-foreground">{children}</p>;
}

export function ReaderLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}

export function ReaderProgress({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-3">{children}</div>;
}

export function ProgressText({ children }: { children: ReactNode }) {
  return <span className="text-xs font-semibold text-muted-foreground">{children}</span>;
}

export function ProgressDots({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-1.5" aria-hidden>
      {children}
    </div>
  );
}

const DOT_TONE: Record<DotState, string> = {
  current: "bg-primary",
  done: "bg-primary/40",
  ahead: "bg-border",
};

export function ProgressDot({ state }: { state: DotState }) {
  return <span className={`h-2.5 w-2.5 rounded-full ${DOT_TONE[state]}`} />;
}

export function ReaderControls({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-3">{children}</div>;
}
