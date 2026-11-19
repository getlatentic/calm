import type { ReactNode } from "react";

const TONES = {
  accent: "bg-(--accent-soft) text-(--accent)",
  success: "bg-(--success-tint) text-(--success-ink)",
  outline: "border border-(--line-2) bg-(--surface) text-(--ink-2)",
};

/** A short label beside a heading or an answer, such as a section's band or a correct option. */
export function Tag({
  tone = "accent",
  children,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-none px-2.5 py-1 text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
