import type { ContentSummary } from "@/features/content/types";
import type { PlanVersionSummary } from "@/features/lesson-plan/hooks/useSessionPlans";

const newest = <T,>(items: T[], at: (item: T) => string | null | undefined): T | null =>
  items.reduce<T | null>((best, item) => (best === null || (at(item) ?? "") > (at(best) ?? "") ? item : best), null);

/** The plan version a lesson's materials are made from: its latest approved one, if any. */
export function approvedVersionOf(versions: PlanVersionSummary[]): string | null {
  const approved = versions.filter((version) => version.status === "approved");
  return newest(approved, (version) => version.approved_at ?? version.created_at)?.version_id ?? null;
}

/** The class's copy of one material made from a plan version, the latest if made more than once. */
export function madeOfType(made: ContentSummary[], type: string): ContentSummary | null {
  const forTheClass = made.filter((content) => content.type === type && content.student_id === null);
  return newest(forTheClass, (content) => content.created_at);
}
