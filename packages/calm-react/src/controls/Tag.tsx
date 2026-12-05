import type { ReactNode } from "react";

const TONES = {
  accent: "bg-accent text-primary",
  success: "bg-success/10 text-success",
  outline: "border border-input bg-card text-muted-foreground",
};

/** A short label beside a heading or an answer, such as a section's band or a correct option. */
export function Tag({
  tone = "accent",
  children,
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-none px-2.5 py-1 text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
