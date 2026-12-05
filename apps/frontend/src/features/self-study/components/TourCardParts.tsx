import type { ReactNode } from "react";

import { ChevronRightIcon, Loader2Icon } from "lucide-react";

export function TourBackdrop({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/25 p-4 backdrop-blur-md" data-testid="tour-card">
      {children}
    </div>
  );
}

export function TourDialog({ children }: { children: ReactNode }) {
  return (
    <section
      aria-labelledby="tour-title"
      aria-modal="true"
      className="grid w-full max-w-[32rem] animate-in gap-4 rounded-3xl bg-surface p-6 shadow-2xl duration-300 fade-in slide-in-from-bottom-3 sm:p-7 motion-reduce:animate-none"
      role="dialog"
    >
      {children}
    </section>
  );
}

export function TourEyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-medium text-accent-deep">{children}</p>;
}

export function TourTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-2xl leading-tight font-semibold text-ink" id="tour-title">
      {children}
    </h1>
  );
}

export function TourIntro({ children }: { children: ReactNode }) {
  return <p className="text-[15px] text-ink-2">{children}</p>;
}

export function TourSubheading({ children }: { children: ReactNode }) {
  return <h2 className="text-xs font-semibold text-ink-2">{children}</h2>;
}

export function LessonOptions({ children }: { children: ReactNode }) {
  return <div className="grid gap-2">{children}</div>;
}

export function LessonOptionSkeleton() {
  return <div aria-hidden className="h-[4.25rem] animate-pulse rounded-xl bg-sunken" />;
}

type LessonOptionProps = {
  detail: null | string;
  disabled: boolean;
  onPick: () => void;
  opening: boolean;
  title: string;
}

function PickMark({ opening }: { opening: boolean }) {
  if (opening) return <Loader2Icon aria-label="Opening" className="size-4 animate-spin text-accent-deep" />;
  return <ChevronRightIcon aria-hidden className="size-5 text-accent-deep" />;
}

export function LessonOption({ title, detail, disabled, opening, onPick }: LessonOptionProps) {
  return (
    <button
      className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-left transition-colors outline-none hover:border-accent hover:bg-accent-soft focus-visible:ring-3 focus-visible:ring-accent/50 disabled:opacity-60"
      data-testid="tour-lesson"
      disabled={disabled}
      type="button"
      onClick={onPick}
    >
      <span className="grid flex-1 gap-0.5">
        <span className="font-semibold text-ink">{title}</span>
        {detail && <span className="text-xs text-faint">{detail}</span>}
      </span>
      <PickMark opening={opening} />
    </button>
  );
}
