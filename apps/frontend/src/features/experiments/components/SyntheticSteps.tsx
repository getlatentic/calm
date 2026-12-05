import type { ReactNode } from "react";

export function StepNumber({ number }: { number: number }) {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-none bg-primary text-xs font-semibold text-white">
      {number}
    </span>
  );
}

export function StepLine({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-3">{children}</div>;
}

export function PhaseHeading({ children }: { children: ReactNode }) {
  return (
    <p className="pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
      {children}
    </p>
  );
}

const HINT_COLOR = {
  muted: "text-muted-foreground",
  warning: "text-warning",
} as const;

export function StepHint({ tone = "muted", children }: { children: ReactNode; tone?: keyof typeof HINT_COLOR; }) {
  return (
    <p className={`pl-9 text-[11px] ${HINT_COLOR[tone]}`}>
      {children}
    </p>
  );
}
