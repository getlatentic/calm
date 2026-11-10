import { Elapsed } from "@/features/content-chat/LiveWork";
import { Button, buttonClass } from "@/shared/components/ui/Button";
import { Link } from "@/shared/router";

import { writePlanPath } from "../lib/planPaths";

/** The plan being written: it appears here when it is done, and the agent's work is in the panel. */
export function PlanWriting({ title }: { title: string }) {
  return (
    <section aria-label="Writing the plan" className="flex flex-col gap-4">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-(--ink)">{title}</h1>
          <p className="text-xs text-(--ink-2)">Writing the plan</p>
        </div>
        <span className="inline-flex items-center gap-2 border border-(--line-2) bg-(--surface) px-2.5 py-1 text-xs font-medium text-(--ink)">
          <span
            aria-hidden
            className="h-2 w-2 animate-pulse rounded-full bg-(--accent)"
          />
          <Elapsed />
        </span>
      </header>
      <div
        aria-hidden
        className="flex flex-col gap-3 border border-(--line) bg-(--surface) p-4"
      >
        {[3, 4, 3, 2].map((width, index) => (
          <div key={index} className="flex flex-col gap-2">
            <div className="h-3 w-1/3 animate-pulse bg-(--sunken)" />
            <div
              className="h-2.5 animate-pulse bg-(--sunken)"
              style={{ width: `${width * 20}%` }}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

/** The plan was not made: why, and the ways on. */
export function PlanFailed({
  lessonPeriodId,
  reason,
  onRetry,
}: {
  lessonPeriodId: string;
  reason: string;
  onRetry: () => void;
}) {
  return (
    <section
      role="alert"
      className="flex flex-col gap-3 border border-(--danger) bg-(--danger-tint) p-4"
    >
      <h2 className="text-sm font-semibold text-(--danger-ink)">
        The plan wasn&apos;t finished
      </h2>
      <p className="text-sm text-(--ink)">{reason}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onRetry}>Try again</Button>
        <Link
          href={writePlanPath(lessonPeriodId)}
          className={buttonClass({ variant: "ghost" })}
        >
          Write it by hand instead
        </Link>
      </div>
    </section>
  );
}
