import type { ReactNode } from "react";

const OUTLINE = {
  plain: "border border-border px-3 py-1 text-xs text-muted-foreground",
  card: "border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground",
} as const;

/** A small bordered label, such as a count or a condition code. */
export function Chip({ tone, children }: { children: ReactNode; tone: keyof typeof OUTLINE; }) {
  return <span className={`rounded-none ${OUTLINE[tone]}`}>{children}</span>;
}

const STATUS = {
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
} as const;

export type StatusTone = keyof typeof STATUS;

/** A filled label saying where something stands. */
export function StatusPill({
  tone,
  capitalize,
  children,
}: {
  capitalize?: boolean;
  children: ReactNode;
  tone: StatusTone;
}) {
  const casing = capitalize ? "capitalize " : "";
  return <span className={`rounded-none px-3 py-1 text-xs font-semibold ${casing}${STATUS[tone]}`}>{children}</span>;
}
