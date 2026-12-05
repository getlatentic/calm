import type { ReactNode } from "react";

import { MutedText } from "@/shared/components/ui/Text";

export function IntroLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col items-center gap-4 text-center">{children}</div>;
}

export function IntroHeading({ title, hint }: { hint: string; title: string; }) {
  return (
    <header className="flex flex-col gap-1">
      <h2 className="text-2xl font-semibold text-foreground">{title}</h2>
      <MutedText>{hint}</MutedText>
    </header>
  );
}

/** The materials offered as a first step, one chip each. */
export function MakeList({ children }: { children: ReactNode }) {
  return (
    <ul aria-label="Make" className="flex flex-wrap justify-center gap-2">
      {children}
    </ul>
  );
}
