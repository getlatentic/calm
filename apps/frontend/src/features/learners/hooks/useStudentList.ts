import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { apiFetch } from "@/shared/api/client";
import { arrangeLearners } from "../lib/arrangeLearners";
import { ClassLearnersResponse } from "../types";

/** The learners of the class the teacher has open, each with their latest class test. */
export function useLearnerList() {
  const { currentWorkspace } = useTeachingWorkspace();
  const [search, setSearch] = useState("");
  const workspaceId = currentWorkspace?.id ?? "";

  const learnersQuery = useQuery({
    queryKey: ["learners", "class", workspaceId],
    queryFn: () => apiFetch<ClassLearnersResponse>(`/teaching/workspaces/${workspaceId}/learners`),
    enabled: Boolean(workspaceId),
  });

  const everyone = learnersQuery.data?.learners;
  const learners = useMemo(() => arrangeLearners(everyone ?? [], search), [everyone, search]);

  return { learnersQuery, learners, total: everyone?.length ?? 0, search, setSearch };
}
