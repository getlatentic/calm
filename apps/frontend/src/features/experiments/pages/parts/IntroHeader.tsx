import type { ReactNode } from "react";

import { Eyebrow } from "./Text";

/** The top of a page: a small label, the title, and the lines that explain it. */
export function IntroHeader({
  eyebrow,
  eyebrowTone,
  eyebrowSize,
  title,
  children,
}: {
  eyebrow: ReactNode;
  eyebrowTone?: "primary" | "muted";
  eyebrowSize?: "small" | "normal";
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="space-y-1">
      <Eyebrow tone={eyebrowTone} size={eyebrowSize}>
        {eyebrow}
      </Eyebrow>
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      {children}
    </header>
  );
}
