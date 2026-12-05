import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

type DotState = "current" | "done" | "ahead";

const DOT_COLOUR: Record<DotState, string> = { current: "bg-accent", done: "bg-accent/40", ahead: "bg-line-2" };

function dotState(dotIndex: number, current: number): DotState {
  if (dotIndex === current) return "current";
  return dotIndex < current ? "done" : "ahead";
}

type SlideLayoutProps = {
  sectionIndex: number;
  children: ReactNode;
}

export function SlideLayout({ sectionIndex, children }: SlideLayoutProps) {
  return (
    <div className="grid gap-4" data-enter="section" data-section-index={sectionIndex} data-testid="lesson-slides">
      {children}
    </div>
  );
}

export function SlideHeader({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-3">{children}</div>;
}

export function SlideProgress({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold text-ink-2" aria-live="polite">
      {children}
    </p>
  );
}

export function SlideDots({ keys, index }: { keys: readonly string[]; index: number }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {keys.map((key, dotIndex) => (
        <span key={key} className={cn("size-2 rounded-full", DOT_COLOUR[dotState(dotIndex, index)])} />
      ))}
    </div>
  );
}

export function SlideBody({ children }: { children: ReactNode }) {
  return (
    <div className="animate-in duration-300 fade-in slide-in-from-right-2 motion-reduce:animate-none">
      {children}
    </div>
  );
}

export function SlideNav({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-3">{children}</div>;
}
