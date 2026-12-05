import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

const SPACING = {
  alone: undefined,
  close: "flex gap-2",
  wrapping: "flex flex-wrap items-center gap-3",
} as const;

/** The buttons that finish a form or panel, side by side; `alone` is one button at its own width. */
export function ButtonRow({
  spacing = "alone",
  className,
  children,
}: {
  spacing?: keyof typeof SPACING;
  className?: string;
  children: ReactNode;
}) {
  const classes = cn(SPACING[spacing], className) || undefined;
  return <div className={classes}>{children}</div>;
}
