import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

export function FocusPanel({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Focus support"
      className="bg-sunken grid gap-2 rounded-xl px-3.5 py-3"
      data-testid="gaze-panel"
    >
      {children}
    </section>
  );
}

export function StatusRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{children}</div>;
}

export function StatusDot({ colour }: { colour: string }) {
  return <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", colour)} />;
}

export function StatusText({ children }: { children: ReactNode }) {
  return (
    <p className="text-ink text-[13px] font-semibold" role="status">
      {children}
    </p>
  );
}

export function Spacer() {
  return <span className="flex-1" />;
}

export function SourceLabel({ children }: { children: ReactNode }) {
  return <span className="text-ink-2 text-xs">{children}</span>;
}

export function OffNotice({ children }: { children: ReactNode }) {
  return <p className="text-ink-2 flex flex-wrap items-baseline gap-x-2 text-xs">{children}</p>;
}

export function TextButton({
  onClick,
  testId,
  children,
}: {
  children: ReactNode;
  onClick: () => void;
  testId: string;
}) {
  return (
    <button
      className="text-accent-deep text-xs font-medium hover:underline"
      data-testid={testId}
      type="button"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function CheckinCue({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="bg-accent-soft text-accent-deep hover:bg-accent-soft/70 inline-flex items-center gap-1.5 justify-self-start rounded-full border border-accent px-3 py-1 text-xs font-medium shadow-[0_0_0_3px] shadow-accent/20 focus-visible:ring-3 focus-visible:ring-accent/50 focus-visible:outline-none"
      data-testid="checkin-cue"
      type="button"
      onClick={onClick}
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

export function TrailBar({ dimmed, children }: { children: ReactNode; dimmed: boolean }) {
  return (
    <div aria-hidden className={cn("flex h-3 gap-0.5", dimmed && "opacity-45")}>
      {children}
    </div>
  );
}

export function TrailSlot({ colour }: { colour: string }) {
  return <span className={cn("h-full flex-1 rounded-[2px]", colour)} />;
}

export function TrailLegend({ children }: { children: ReactNode }) {
  return <p className="text-ink-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs">{children}</p>;
}

export function TrailEnd({ children }: { children: ReactNode }) {
  return <span className="text-faint text-[11px]">{children}</span>;
}

export function TrailNote({ children }: { children: ReactNode }) {
  return <p className="text-ink-2 text-[11px]">{children}</p>;
}

export function Count({ colour, label, seconds }: { colour: string; label: string; seconds: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={cn("size-2.5 rounded-sm", colour)} />
      {label} <b className="text-ink font-semibold">{seconds} s</b>
    </span>
  );
}
