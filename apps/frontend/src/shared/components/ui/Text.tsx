import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

type Props = ComponentProps<"p"> & { size?: "xs" | "sm" };

const SIZE = { xs: "text-xs", sm: "text-sm" } as const;

/** A line of quiet explanatory text; `as="span"` sets it inline. */
export function MutedText({
  size = "sm",
  as = "p",
  className,
  ...props
}: Props & { as?: "p" | "span" }) {
  const classes = cn(SIZE[size], "text-muted-foreground", className);
  return as === "span" ? <span className={classes} {...props} /> : <p className={classes} {...props} />;
}

/** A line of ordinary body text. */
export function BodyText({ size = "sm", className, ...props }: Props) {
  return <p className={cn(SIZE[size], "text-foreground", className)} {...props} />;
}

/** A line that says something went wrong. */
export function ErrorText({
  size = "sm",
  as = "p",
  className,
  ...props
}: Props & { as?: "p" | "span" }) {
  const classes = cn(SIZE[size], "text-destructive", className);
  return as === "span" ? <span className={classes} {...props} /> : <p className={classes} {...props} />;
}
