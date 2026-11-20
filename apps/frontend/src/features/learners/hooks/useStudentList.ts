import { useState } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { usePagedQuery } from "@/shared/api/usePagedQuery";

import { listClassLearnerPage } from "../lib/classLearnersQuery";
import type { LearnerOrder } from "../lib/learnerOrder";

/** The class the teacher has open, a page at a time, searched by name, in the order chosen. */
export function useLearnerList() {
  const { currentWorkspace } = useTeachingWorkspace();
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<LearnerOrder>("attention");
  const workspaceId = currentWorkspace?.id ?? "";
  const { query, page, setPage } = usePagedQuery({
    queryKey: ["learners", "class", workspaceId, "page"],
    filters: [search, order],
    fetchPage: (next) => listClassLearnerPage(workspaceId, search, order, next),
    enabled: Boolean(workspaceId),
  });
  return { query, page, setPage, search, setSearch, order, setOrder };
}
