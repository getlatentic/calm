import { timelineOf } from "../lib/planSummary";
import type { LessonStepStructured } from "@/shared/types/lesson-schema";

/** The lesson as a bar: a segment per step, as wide as the step is long. A segment goes to its step. */
export function PlanTimeline({
  steps,
  selected,
  onSelect,
}: {
  steps: LessonStepStructured[];
  selected: string | null;
  onSelect: (stepId: string) => void;
}) {
  const segments = timelineOf(steps);
  return (
    <nav aria-label="Steps of the lesson" className="flex gap-1">
      {segments.map((segment) => (
        <button
          key={segment.stepId}
          type="button"
          aria-current={segment.stepId === selected ? "step" : undefined}
          onClick={() => onSelect(segment.stepId)}
          style={{ flexGrow: segment.share, flexBasis: 0 }}
          className="group flex min-w-24 flex-col gap-1.5 text-left"
        >
          <span
            className={`h-1 w-full ${segment.stepId === selected ? "bg-(--ink)" : "bg-(--line-2) group-hover:bg-(--ink-2)"}`}
          />
          <span className="flex min-w-0 gap-2 text-xs">
            <span className="text-(--ink-2)">{segment.number}</span>
            <span
              className={`truncate ${segment.stepId === selected ? "font-semibold text-(--ink)" : "text-(--ink-2)"}`}
            >
              {segment.title}
            </span>
          </span>
          {segment.minutes != null ? (
            <span className="text-xs text-(--faint)">
              {segment.minutes} min
            </span>
          ) : null}
        </button>
      ))}
    </nav>
  );
}
