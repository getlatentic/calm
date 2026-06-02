"use client";

import { ReactNode } from "react";

type JourneyStepProps = {
  index: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
};

/** One numbered step in the rendered student-journey walkthrough. */
export function JourneyStep({ index, title, subtitle, children }: JourneyStepProps) {
  return (
    <section className="rounded-2xl border border-(--line) bg-white p-5">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--accent) text-sm font-semibold text-white">
          {index}
        </span>
        <div>
          <h2 className="text-lg font-semibold text-(--ink)">{title}</h2>
          {subtitle ? <p className="text-xs text-(--muted)">{subtitle}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}
