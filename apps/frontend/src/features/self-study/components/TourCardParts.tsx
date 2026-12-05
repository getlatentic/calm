import type { ReactNode } from "react";

import { ChevronRightIcon, Loader2Icon } from "lucide-react";

export function TourBackdrop({ children }: { children: ReactNode }) {
  return (
    <div
      className="bg-ink/25 fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4 backdrop-blur-md"
      data-testid="tour-card"
    >
      {children}
    </div>
  );
}

export function TourDialog({ children }: { children: ReactNode }) {
  return (
    <section
      aria-labelledby="tour-title"
      aria-modal="true"
      className="bg-surface grid w-full max-w-[32rem] animate-in gap-4 rounded-3xl p-6 shadow-2xl duration-300 fade-in slide-in-from-bottom-3 motion-reduce:animate-none sm:p-7"
      role="dialog"
    >
      {children}
    </section>
  );
}

export function TourEyebrow({ children }: { children: ReactNode }) {
  return <p className="text-accent-deep text-xs font-medium">{children}</p>;
}

export function TourTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-ink text-2xl leading-tight font-semibold" id="tour-title">
      {children}
    </h1>
  );
}

export function TourIntro({ children }: { children: ReactNode }) {
  return <p className="text-ink-2 text-[15px]">{children}</p>;
}

export function TourSubheading({ children }: { children: ReactNode }) {
  return <h2 className="text-ink-2 text-xs font-semibold">{children}</h2>;
}

export function LessonOptions({ children }: { children: ReactNode }) {
  return <div className="grid gap-2">{children}</div>;
}

export function LessonOptionSkeleton() {
  return <div aria-hidden className="bg-sunken h-[4.25rem] animate-pulse rounded-xl" />;
}

type LessonOptionProps = {
  detail: null | string;
  disabled: boolean;
  onPick: () => void;
  opening: boolean;
  title: string;
};

function PickMark({ opening }: { opening: boolean }) {
  if (opening) {
    return <Loader2Icon aria-label="Opening" className="text-accent-deep size-4 animate-spin" />;
  }
  return <ChevronRightIcon aria-hidden className="text-accent-deep size-5" />;
}

export function LessonOption({ title, detail, disabled, opening, onPick }: LessonOptionProps) {
  return (
    <button
      className="border-line hover:bg-accent-soft flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors outline-none hover:border-accent focus-visible:ring-3 focus-visible:ring-accent/50 disabled:opacity-60"
      data-testid="tour-lesson"
      disabled={disabled}
      type="button"
      onClick={onPick}
    >
      <span className="grid flex-1 gap-0.5">
        <span className="text-ink font-semibold">{title}</span>
        {detail && <span className="text-faint text-xs">{detail}</span>}
      </span>
      <PickMark opening={opening} />
    </button>
  );
}
