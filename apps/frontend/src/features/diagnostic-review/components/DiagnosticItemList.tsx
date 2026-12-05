import { ClassTestItems, type DiagnosticItem } from "@calm/react";

import { useReviewedPlan } from "../hooks/useReviewedPlan";

/** The class test of a plan version, with the plan's objectives each question names. */
export function DiagnosticItemList({
  items,
  planVersionId,
  paged = false,
}: {
  items: DiagnosticItem[];
  /** One objective's questions at a time, filling the height it is given, for the review page. */
  paged?: boolean;
  planVersionId: string;
}) {
  const objectives = useReviewedPlan(planVersionId).data?.objectives ?? [];
  return <ClassTestItems items={items} objectives={objectives} paged={paged} />;
}
