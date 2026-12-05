import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

const SIZE = {
  default: "text-xs tracking-[0.16em]",
  wide: "text-xs tracking-[0.18em]",
  small: "text-[11px] tracking-[0.18em]",
  tiny: "text-[0.65rem] tracking-[0.16em]",
} as const;

const TONE = {
  muted: "text-muted-foreground",
  primary: "text-primary",
  foreground: "text-foreground",
} as const;

export function Eyebrow({
  children,
  size = "default",
  tone = "muted",
}: {
  children: ReactNode;
  size?: keyof typeof SIZE;
  tone?: keyof typeof TONE;
}) {
  return (
    <p className={cn("font-semibold uppercase", SIZE[size], TONE[tone])}>{children}</p>
  );
}
