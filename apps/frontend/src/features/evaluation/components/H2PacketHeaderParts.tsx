import type { ReactNode } from "react";

import { Eyebrow } from "./Eyebrow";

const PROGRESS_TONE = {
  muted: "text-sm font-medium text-muted-foreground",
  accent: "text-sm font-medium text-primary",
  quiet: "text-sm text-muted-foreground",
} as const;

const CELL_EDGE = {
  first:
    "border-b border-border sm:border-r sm:last:border-r-0 min-[1200px]:border-b-0 min-[1200px]:border-r",
  second: "border-b border-border min-[1200px]:border-b-0 min-[1200px]:border-r",
  third: "border-b border-border sm:border-r sm:border-b-0 min-[1200px]:border-r",
  last: undefined,
} as const;

const NOTE_OFFSET = { none: "", small: "mt-1 ", medium: "mt-2 " } as const;

export function HeaderCard({ children }: { children: ReactNode }) {
  return (
    <section className="shrink-0 rounded-none border border-border bg-white px-4 py-3">
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

export function ProgressRow({ children, action }: { action?: ReactNode; children: ReactNode; }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{children}</div>
      {action}
    </div>
  );
}

export function ProgressItem({
  children,
  tone,
}: {
  children: ReactNode;
  tone: keyof typeof PROGRESS_TONE;
}) {
  return <p className={PROGRESS_TONE[tone]}>{children}</p>;
}

export function HeaderTitle({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <div className="min-w-0">
      <h1 className="text-xl font-semibold text-foreground sm:text-2xl">{title}</h1>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{children}</p>
    </div>
  );
}

export function ContextGrid({ children }: { children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-none border border-border bg-muted">
      <div className="grid gap-0 sm:grid-cols-2 min-[1200px]:grid-cols-4">{children}</div>
    </div>
  );
}

export function ContextCell({
  label,
  edge,
  accent = false,
  children,
}: {
  accent?: boolean;
  children: ReactNode;
  edge: keyof typeof CELL_EDGE;
  label: string;
}) {
  const textTone = accent ? "text-primary" : "text-foreground";
  return (
    <div className={CELL_EDGE[edge]}>
      <div className="min-w-0 px-4 py-3">
        <Eyebrow size="tiny">{label}</Eyebrow>
        <div className={`mt-2 text-sm leading-5 ${textTone}`}>{children}</div>
      </div>
    </div>
  );
}

export function CellStack({ children }: { children: ReactNode }) {
  return <div className="space-y-1.5">{children}</div>;
}

export function CellTitle({ children }: { children: ReactNode }) {
  return <p className="font-semibold text-foreground">{children}</p>;
}

export function CellNote({
  children,
  offset = "none",
}: {
  children: ReactNode;
  offset?: keyof typeof NOTE_OFFSET;
}) {
  return (
    <p className={`${NOTE_OFFSET[offset]}text-xs leading-5 text-muted-foreground`}>{children}</p>
  );
}

export function CellText({ children }: { children: ReactNode }) {
  return <p>{children}</p>;
}
