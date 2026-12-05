import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

import { AnswerSummary, FrameHeader } from "./CheckinParts";

type Props = {
  /** A check-in still waiting for the learner is outlined and glows; a finished one sits quietly. */
  active: boolean;
  children?: ReactNode;
  header: { label: string; meta?: string };
  rows?: readonly [string, string][];
  testId: string;
};

/**
 * One check-in in the chat: a small heading, the answers given so far, and whatever it asks next.
 * It is announced politely and never takes focus, so it cannot interrupt typing or reading.
 */
export function CheckinFrame({ header, testId, active, rows = [], children }: Props) {
  const live = active ? "polite" : undefined;
  const edge = active ? "border-accent shadow-[0_0_0_4px] shadow-accent/15" : "border-line";
  const hasRows = rows.length > 0;
  return (
    <section
      aria-label={header.label}
      aria-live={live}
      className={cn(
        "bg-surface grid animate-in gap-3 rounded-2xl border p-4 duration-300 fade-in motion-reduce:animate-none",
        edge,
      )}
      data-testid={testId}
    >
      <FrameHeader label={header.label} meta={header.meta} />
      {hasRows && <AnswerSummary rows={rows} />}
      {children}
    </section>
  );
}

/** One answer to pick: applied at once, since every answer here is low-stakes and reversible. */
export function AnswerButton({
  title,
  detail,
  suggested,
  onClick,
}: {
  detail?: string;
  onClick: () => void;
  suggested?: boolean;
  title: string;
}) {
  const colour = suggested ? "border-accent bg-accent-soft hover:bg-accent-soft" : "border-line";
  const hasDetail = detail !== undefined;
  return (
    <button
      className={cn(
        "hover:bg-sunken flex min-h-11 w-full flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-accent/50",
        colour,
      )}
      type="button"
      onClick={onClick}
    >
      <span className="text-ink flex w-full items-center justify-between gap-2 text-sm font-medium">
        {title}
        {suggested && (
          <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-white">Suggested</span>
        )}
      </span>
      {hasDetail && <span className="text-ink-2 text-xs">{detail}</span>}
    </button>
  );
}
