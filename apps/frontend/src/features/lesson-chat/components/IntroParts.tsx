import type { ReactNode } from "react";

export function IntroLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col items-center gap-4 text-center">{children}</div>;
}

export function IntroHeading({ children }: { children: string }) {
  return <h2 className="text-2xl font-semibold text-foreground">{children}</h2>;
}

/** The materials offered as a first step, one chip each. */
export function MakeList({ children }: { children: ReactNode }) {
  return (
    <ul aria-label="Make" className="flex flex-wrap justify-center gap-2">
      {children}
    </ul>
  );
}
