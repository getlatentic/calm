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
  children?: ReactNode;
  eyebrow: ReactNode;
  eyebrowSize?: "normal" | "small";
  eyebrowTone?: "muted" | "primary";
  title: ReactNode;
}) {
  return (
    <header className="space-y-1">
      <Eyebrow size={eyebrowSize} tone={eyebrowTone}>
        {eyebrow}
      </Eyebrow>
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      {children}
    </header>
  );
}
