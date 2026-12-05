import type { ButtonHTMLAttributes } from "react";

import { twMerge } from "tailwind-merge";

const BASE =
  "inline-flex items-center justify-center whitespace-nowrap rounded-none font-medium transition-colors duration-150 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60";

const VARIANT = {
  forward: "border border-transparent bg-primary text-white hover:bg-primary",
  back: "border border-input bg-card text-foreground hover:bg-muted",
};

const SIZE = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
};

/** What a reader moves through a material with: back is outlined, forward is the primary action. */
export function StepButton({
  variant,
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: "md" | "sm";
  variant: "back" | "forward";
}) {
  const classes = twMerge(BASE, VARIANT[variant], SIZE[size], className);
  return <button className={classes} type="button" {...props} />;
}
