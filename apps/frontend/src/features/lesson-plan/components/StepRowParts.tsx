import type { ReactNode } from "react";

import { RichText } from "@calm/react";

import { Chevron } from "@/shared/components/ui/Chevron";
import { CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Stack } from "@/shared/components/ui/Layout";
import { Overline } from "@/shared/components/ui/Overline";

import { MarkedItem } from "./PlanParts";

/** One side of a step's activities: who does them, and each one. */
export function ActivityPoints({ label, items }: { items: string[]; label: string; }) {
  return (
    <Stack gap={2}>
      <Overline level="h4">{label}</Overline>
      <ul className="flex flex-col gap-1.5">
        {items.map((item, at) => (
          <MarkedItem key={at}>
            <span className="prose max-w-none">
              <RichText text={item} />
            </span>
          </MarkedItem>
        ))}
      </ul>
    </Stack>
  );
}

/** Teacher's activities and students', side by side on a wide screen. */
export function ActivityColumns({ children }: { children: ReactNode }) {
  return <div className="grid gap-6 sm:grid-cols-2">{children}</div>;
}

function Tag({ tone, children }: { children: ReactNode; tone: "changed" | "revising"; }) {
  return tone === "changed" ? (
    <span className="bg-accent px-1.5 py-0.5 text-[11px] font-medium text-primary">{children}</span>
  ) : (
    <span className="text-[11px] font-medium text-primary">{children}</span>
  );
}

/** The part of a step row that is always shown: its number, title, share of the lesson and length. */
export function StepTrigger({
  number,
  title,
  mark,
  share,
  minutes,
}: {
  mark?: "changed" | "revising";
  minutes: null | number | undefined;
  number: number;
  share: number;
  title: string;
}) {
  const isChanged = mark === "changed";
  const isRevising = mark === "revising";
  const hasMinutes = minutes != null;
  return (
    <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-muted">
      <span className="w-5 shrink-0 text-xs text-muted-foreground">{number}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {title}
          {isChanged && <Tag tone="changed">Changed</Tag>}
          {isRevising && <Tag tone="revising">The agent is changing this</Tag>}
        </span>
        <span aria-hidden="true" className="h-0.5 bg-border">
          <span
            className="block h-full bg-muted-foreground"
            style={{ width: `${Math.max(share, 4)}%` }}
          />
        </span>
      </span>
      {hasMinutes && (
        <span className="shrink-0 text-xs text-muted-foreground/70">{minutes} min</span>
      )}
      <Chevron className="transition-transform group-data-open:rotate-90" />
    </CollapsibleTrigger>
  );
}

/** A step's own lesson content, set off from its activities by a rule on the left. */
export function StepContentBox({ children }: { children: ReactNode }) {
  return <div className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">{children}</div>;
}
