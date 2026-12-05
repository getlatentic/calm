import type { ReactNode } from "react";

export type StepState = "done" | "failed" | "running";

const MARK: Record<StepState, string> = {
  done: "bg-success/10 text-success",
  failed: "bg-destructive/10 text-destructive",
  running: "bg-card text-primary",
};

const GLYPH: Record<StepState, ReactNode> = {
  running: <span className="h-3 w-3 animate-spin rounded-full border-2 border-input border-t-primary" />,
  failed: "!",
  done: "✓",
};

function MarkGlyph({ state }: { state: StepState }) {
  return <>{GLYPH[state]}</>;
}

/** A step's state as a small round mark: ticked, failed, or turning while it runs. */
export function Mark({ state }: { state: StepState }) {
  return (
    <span
      aria-hidden
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${MARK[state]}`}
    >
      <MarkGlyph state={state} />
    </span>
  );
}

const CHEVRON = { open: "▾", closed: "▸" } as const;

export function Chevron({ open }: { open: boolean }) {
  const glyph = CHEVRON[open ? "open" : "closed"];
  return (
    <span aria-hidden className="ml-auto pl-2 text-[10px] text-muted-foreground/70">
      {glyph}
    </span>
  );
}

/** One step on the timeline: its mark sits on the line that joins the steps. */
export function Row({ state, children }: { children: ReactNode; state: StepState }) {
  return (
    <li className="relative pl-7 before:absolute before:top-0 before:bottom-0 before:left-[7px] before:w-px before:bg-input">
      <span className="absolute top-[7px] left-0">
        <Mark state={state} />
      </span>
      {children}
    </li>
  );
}

export function Part({ label, children }: { children: ReactNode; label: string }) {
  return (
    <div>
      <p className="mb-0.5 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground/70 uppercase">{label}</p>
      <p className="[overflow-wrap:anywhere] whitespace-pre-wrap">{children}</p>
    </div>
  );
}

export function StepText({ tone, children }: { children: ReactNode; tone: string }) {
  return <div className={`px-2 py-1.5 ${tone}`}>{children}</div>;
}

export function StepDetails({ children }: { children: ReactNode }) {
  return (
    <div className="mx-2 mb-2 space-y-3 border-l-2 border-input bg-muted px-3 py-2 text-[13px] leading-relaxed">
      {children}
    </div>
  );
}

export function StepDetail({ tone, children }: { children: ReactNode; tone: string }) {
  return <div className={tone}>{children}</div>;
}

export function StepsItem({ children }: { children: ReactNode }) {
  return <li className="text-xs">{children}</li>;
}

export function StepList({ children }: { children: ReactNode }) {
  return <ol className="px-1 py-1">{children}</ol>;
}
