import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

export function FocusPanel({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Focus support" data-testid="gaze-panel" className="grid gap-2 rounded-xl bg-sunken px-3.5 py-3">
      {children}
    </section>
  );
}

export function StatusRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{children}</div>;
}

export function StatusDot({ colour }: { colour: string }) {
  return <span className={cn("size-2.5 shrink-0 rounded-full", colour)} aria-hidden />;
}

export function StatusText({ children }: { children: ReactNode }) {
  return (
    <p className="text-[13px] font-semibold text-ink" role="status">
      {children}
    </p>
  );
}

export function Spacer() {
  return <span className="flex-1" />;
}

export function SourceLabel({ children }: { children: ReactNode }) {
  return <span className="text-xs text-ink-2">{children}</span>;
}

export function OffNotice({ children }: { children: ReactNode }) {
  return <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-ink-2">{children}</p>;
}

export function TextButton({ onClick, testId, children }: { onClick: () => void; testId: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="text-xs font-medium text-accent-deep hover:underline" data-testid={testId}>
      {children}
    </button>
  );
}

export function CheckinCue({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="checkin-cue"
      className="inline-flex items-center gap-1.5 justify-self-start rounded-full border border-accent bg-accent-soft px-3 py-1 text-xs font-medium text-accent-deep shadow-[0_0_0_3px] shadow-accent/20 hover:bg-accent-soft/70 focus-visible:ring-3 focus-visible:ring-accent/50 focus-visible:outline-none"
    >
      A check-in is waiting <span aria-hidden>↘</span>
    </button>
  );
}

export function TrailBox({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-1.5" data-testid="gaze-trail">
      {children}
    </div>
  );
}

export function TrailBar({ dimmed, children }: { dimmed: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex h-3 gap-0.5", dimmed && "opacity-45")} aria-hidden>
      {children}
    </div>
  );
}

export function TrailSlot({ colour }: { colour: string }) {
  return <span className={cn("h-full flex-1 rounded-[2px]", colour)} />;
}

export function TrailLegend({ children }: { children: ReactNode }) {
  return <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-ink-2">{children}</p>;
}

export function TrailEnd({ children }: { children: ReactNode }) {
  return <span className="text-[11px] text-faint">{children}</span>;
}

export function TrailNote({ children }: { children: ReactNode }) {
  return <p className="text-[11px] text-ink-2">{children}</p>;
}

export function Count({ colour, label, seconds }: { colour: string; label: string; seconds: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-2.5 rounded-sm", colour)} aria-hidden />
      {label} <b className="font-semibold text-ink">{seconds} s</b>
    </span>
  );
}
