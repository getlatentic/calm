import { Elapsed } from "@/features/content-chat/LiveWork";

import type { PlanOutline } from "../hooks/useDraftingProgress";
import { Badge } from "@/shared/components/ui/badge";

const LABEL =
  "text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70";

/** A bar standing where text will be. */
const Pending = ({ width }: { width: string }) => (
  <div
    aria-hidden
    className="h-2.5 animate-pulse bg-muted"
    style={{ width }}
  />
);

/**
 * The plan being written: the objectives and steps already written, with bars where the rest will
 * come. The agent's own work is in the panel.
 */
export function PlanWriting({
  title,
  outline,
}: {
  title: string;
  outline: PlanOutline | null;
}) {
  const objectives = outline?.objectives ?? [];
  const steps = outline?.steps ?? [];
  return (
    <section aria-label="Writing the plan" className="flex flex-col gap-5">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
          <p className="text-xs text-muted-foreground">Writing the plan</p>
        </div>
        <Badge variant="outline" className="gap-2 text-foreground">
          <span
            aria-hidden
            className="h-2 w-2 animate-pulse rounded-full bg-primary"
          />
          <Elapsed />
        </Badge>
      </header>
      {objectives.length > 0 ? (
        <section aria-label="Objectives" className="flex flex-col gap-2">
          <h2 className={LABEL}>Objectives</h2>
          <ul className="flex flex-col gap-1 text-sm text-foreground">
            {objectives.map((objective) => (
              <li key={objective}>• {objective}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-label="Steps" className="flex flex-col gap-2">
        {steps.length > 0 ? <h2 className={LABEL}>Steps</h2> : null}
        <ol className="border border-border bg-card">
          {steps.map((step, index) => (
            <li
              key={`${index}-${step.title}`}
              className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0"
            >
              <span className="text-xs text-muted-foreground/70">{index + 1}</span>
              <span className="flex-1 text-sm font-semibold text-foreground">
                {step.title}
              </span>
              {step.minutes ? (
                <span className="text-xs text-muted-foreground/70">
                  {step.minutes} min
                </span>
              ) : null}
            </li>
          ))}
          <li className="flex flex-col gap-2 border-t border-border px-4 py-3 first:border-t-0">
            <Pending width="30%" />
            <Pending width="70%" />
          </li>
        </ol>
      </section>
    </section>
  );
}
