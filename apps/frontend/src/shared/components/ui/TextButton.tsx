import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

import { Button } from "./button";

const TONE = {
  remove: "px-0 text-muted-foreground hover:text-destructive hover:no-underline",
  add: "px-0 font-semibold text-primary",
  cancel: "h-auto px-0 font-normal text-muted-foreground underline-offset-2 hover:text-foreground",
  quiet: "h-auto p-0 text-xs font-normal text-muted-foreground underline hover:text-foreground",
} as const;

const SIZE = {
  remove: "sm",
  add: "sm",
  cancel: "default",
  quiet: "default",
} as const;

const COMPACT = {
  remove: "h-auto font-normal",
  add: "h-auto",
  cancel: "",
  quiet: "",
} as const;

/** A button that reads as a word: remove, add, cancel, or a quiet aside. `compact` drops its height. */
export function TextButton({
  tone,
  compact = false,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "variant" | "size"> & {
  tone: keyof typeof TONE;
  compact?: boolean;
}) {
  return (
    <Button
      variant="link"
      size={SIZE[tone]}
      className={cn(TONE[tone], compact && COMPACT[tone], className)}
      {...props}
    />
  );
}
