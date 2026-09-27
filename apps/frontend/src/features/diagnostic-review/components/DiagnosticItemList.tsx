import { ClassTestText } from "@/shared/components/renderer/ClassTestText";
import { Badge } from "@/shared/components/ui/Badge";
import { humaniseMisconceptionCode } from "@/shared/utils/misconception";

import { useReviewedPlan } from "../hooks/useReviewedPlan";
import { objectiveLabel } from "../lib/objectiveLabel";
import { DiagnosticItem } from "../types";

/** Teacher view of the MCQ diagnostic: each item with its answer key + distractor tags. */
export function DiagnosticItemList({
  items,
  planVersionId,
}: {
  items: DiagnosticItem[];
  planVersionId: string;
}) {
  const objectives = useReviewedPlan(planVersionId).data?.objectives ?? [];

  if (items.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-(--line) bg-(--surface) p-6 text-center text-sm text-(--muted)">
        No diagnostic items yet for this lesson — generate the assessment to start.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <article
          key={item.item_id || `item-${index}`}
          className="rounded-2xl border border-(--line) bg-white p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-(--muted)">
              {[`Q${index + 1}`, objectiveLabel(objectives, item.lesson_objective_id)]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <Badge variant="outline">{item.difficulty}</Badge>
          </div>
          <div className="mt-2 font-medium text-(--ink)">
            <ClassTestText text={item.stem} />
          </div>

          <ul className="mt-3 space-y-1">
            {Object.entries(item.options).map(([key, text]) => {
              const isCorrect = key === item.correct_option;
              const misconception = item.distractor_misconceptions?.[key];
              return (
                <li
                  key={key}
                  className={`flex flex-wrap items-center gap-2 rounded-lg px-2 py-1 text-sm ${
                    isCorrect ? "bg-(--success-tint) text-(--success-ink)" : "text-(--ink)"
                  }`}
                >
                  <span className="font-semibold">{key}.</span>
                  <ClassTestText text={text} />
                  {isCorrect ? <Badge variant="success">correct</Badge> : null}
                  {misconception ? (
                    <span className="text-xs text-(--muted)">
                      ↳ {humaniseMisconceptionCode(misconception)}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </article>
      ))}
    </div>
  );
}
