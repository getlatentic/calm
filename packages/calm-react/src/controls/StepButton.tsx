import type { ButtonHTMLAttributes } from "react";
import { twMerge } from "tailwind-merge";

/** What a reader moves through a material with: back is outlined, forward is the primary action. */
export function StepButton({
  variant,
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant: "back" | "forward";
  size?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      className={twMerge(
        "inline-flex items-center justify-center whitespace-nowrap rounded-none font-medium transition-colors duration-150 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-(--accent) disabled:cursor-not-allowed disabled:opacity-60",
        variant === "forward"
          ? "border border-transparent bg-(--accent) text-white hover:bg-(--accent-bright)"
          : "border border-(--line-2) bg-(--surface) text-(--ink) hover:bg-(--sunken)",
        size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm",
        className,
      )}
      {...props}
    />
  );
}
