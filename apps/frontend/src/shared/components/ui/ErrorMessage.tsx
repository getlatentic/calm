import type { ReactNode } from "react";

const TEXT_SIZE = {
  sm: "text-sm text-destructive",
  xs: "text-xs text-destructive",
} as const;

/** A line of text that says something went wrong, announced to screen readers when `alert` is set. */
export function ErrorMessage({
  children,
  size = "sm",
  alert = false,
}: {
  children: ReactNode;
  size?: "sm" | "xs";
  alert?: boolean;
}) {
  const role = alert ? "alert" : undefined;
  return (
    <p role={role} className={TEXT_SIZE[size]}>
      {children}
    </p>
  );
}
