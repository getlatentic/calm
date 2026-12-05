import { useState } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { usePagedQuery } from "@/shared/api/usePagedQuery";

import type { LearnerOrder } from "../lib/learnerOrder";

import { type LearnerFilter, listClassLearnerPage } from "../lib/classLearnersQuery";

/** The class the teacher has open, a page at a time, searched, filtered, in the order chosen. */
export function useLearnerList() {
  const { currentWorkspace } = useTeachingWorkspace();
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<LearnerOrder>("attention");
  const [filter, setFilter] = useState<LearnerFilter>("all");
  const workspaceId = currentWorkspace?.id ?? "";
  const { query, page, setPage } = usePagedQuery({
    queryKey: ["learners", "class", workspaceId, "page"],
    filters: [search, order, filter],
    fetchPage: (next) => listClassLearnerPage(workspaceId, { search, order, filter }, next),
    enabled: Boolean(workspaceId),
  });
  return { query, page, setPage, search, setSearch, order, setOrder, filter, setFilter };
}
