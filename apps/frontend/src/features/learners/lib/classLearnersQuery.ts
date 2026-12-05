import { queryOptions } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { PAGE_SIZE } from "@/shared/api/page";

import type { ClassLearnerPage, ClassLearnersResponse, Standing } from "../types";
import type { LearnerOrder } from "./learnerOrder";

/** The learners of a class, those needing the most help first, each with their latest test and notes. */
export const classLearnersQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["learners", "class", workspaceId],
    queryFn: () => apiFetch<ClassLearnersResponse>(`/teaching/workspaces/${workspaceId}/learners`),
    enabled: Boolean(workspaceId),
  });

/** Which learners the list keeps: everyone, one standing, or those with notes to review. */
export type LearnerFilter = "all" | "to-review" | Standing;

/** One page of the class, searched by name and kept to the filter, in the order asked for. */
export const listClassLearnerPage = (
  workspaceId: string,
  { search, order, filter }: { filter: LearnerFilter; order: LearnerOrder; search: string },
  page: number,
) => {
  const params = new URLSearchParams({ search, order, page: String(page), page_size: String(PAGE_SIZE) });
  if (filter === "to-review") {
    params.set("to_review", "true");
  } else if (filter !== "all") {
    params.set("standing", filter);
  }
  return apiFetch<ClassLearnerPage>(`/teaching/workspaces/${workspaceId}/learners/page?${params.toString()}`);
};
