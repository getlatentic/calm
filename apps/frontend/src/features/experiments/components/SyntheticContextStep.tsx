import type { ReactNode } from "react";

import { ResearchDefaults } from "../lib/experiments";
import { type LessonContextParts, contextLine } from "../lib/syntheticContextLine";
import { StepNumber } from "./SyntheticSteps";

function ContextLine({ children }: { children: ReactNode }) {
  return <p className="text-[11px] text-muted-foreground">{children}</p>;
}

/** The lesson context a synthetic experiment is scoped to (from the experiment detail). */
export type LessonContext = LessonContextParts;

/**
 * Step 1 of the synthetic harness: the lesson context the synthetic teacher works from
 * (school · class · subject · grade · term — subtopic), plus the configured default
 * subtopic. Display-only — the context itself is chosen when the experiment is created.
 */
export function SyntheticContextStep({
  context,
  defaults,
}: {
  context?: LessonContext;
  defaults?: ResearchDefaults;
}) {
  const line = contextLine(context);
  return (
    <div className="flex items-start gap-3">
      <StepNumber number={1} />
      <div className="space-y-0.5">
        <p className="text-xs font-semibold text-foreground">Lesson context (subtopic)</p>
        <ContextLine>
          {line}
        </ContextLine>
        {defaults && (
          <ContextLine>
            Configured default: {defaults.term} · {defaults.subtopic}
          </ContextLine>
        )}
      </div>
    </div>
  );
}
