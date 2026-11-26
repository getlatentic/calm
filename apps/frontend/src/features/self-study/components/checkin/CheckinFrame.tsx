import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

interface Props {
  label: string;
  meta?: string;
  testId: string;
  /** A check-in still waiting for the learner is outlined and glows; a finished one sits quietly. */
  active: boolean;
  rows?: readonly [string, string][];
  children?: ReactNode;
}

/**
 * One check-in in the chat: a small heading, the answers given so far, and whatever it asks next.
 * It is announced politely and never takes focus, so it cannot interrupt typing or reading.
 */
export function CheckinFrame({ label, meta, testId, active, rows = [], children }: Props) {
  return (
    <section
      aria-label={label}
      aria-live={active ? "polite" : undefined}
      data-testid={testId}
      className={cn(
        "grid gap-3 rounded-2xl border bg-surface p-4 animate-in fade-in duration-300 motion-reduce:animate-none",
        active ? "border-accent shadow-[0_0_0_4px] shadow-accent/15" : "border-line",
      )}
    >
      <header className="flex items-center gap-2 text-xs">
        <span className="size-1.5 rounded-full bg-accent" aria-hidden />
        <span className="font-semibold tracking-wide text-accent-deep uppercase">{label}</span>
        {meta !== undefined ? <span className="ml-auto text-ink-2">{meta}</span> : null}
      </header>
      {rows.length > 0 ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px]">
          {rows.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-ink-2">{term}</dt>
              <dd className="font-medium text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children}
    </section>
  );
}

/** One answer to pick: applied at once, since every answer here is low-stakes and reversible. */
export function AnswerButton({ title, detail, suggested, onClick }: { title: string; detail?: string; suggested?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-11 w-full flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors outline-none hover:bg-sunken focus-visible:ring-3 focus-visible:ring-accent/50",
        suggested ? "border-accent bg-accent-soft hover:bg-accent-soft" : "border-line",
      )}
    >
      <span className="flex w-full items-center justify-between gap-2 text-sm font-medium text-ink">
        {title}
        {suggested ? <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-white">Suggested</span> : null}
      </span>
      {detail !== undefined ? <span className="text-xs text-ink-2">{detail}</span> : null}
    </button>
  );
}
