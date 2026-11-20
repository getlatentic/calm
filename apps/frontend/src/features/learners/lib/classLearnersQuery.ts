import { queryOptions } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { PAGE_SIZE } from "@/shared/api/page";

import type { ClassLearnerPage, ClassLearnersResponse } from "../types";
import type { LearnerOrder } from "./learnerOrder";

/** The learners of a class, those needing the most help first, each with their latest test and notes. */
export const classLearnersQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["learners", "class", workspaceId],
    queryFn: () => apiFetch<ClassLearnersResponse>(`/teaching/workspaces/${workspaceId}/learners`),
    enabled: Boolean(workspaceId),
  });

/** One page of the class, searched by name, in the order asked for. */
export const listClassLearnerPage = (workspaceId: string, search: string, order: LearnerOrder, page: number) => {
  const params = new URLSearchParams({ search, order, page: String(page), page_size: String(PAGE_SIZE) });
  return apiFetch<ClassLearnerPage>(`/teaching/workspaces/${workspaceId}/learners/page?${params.toString()}`);
};
