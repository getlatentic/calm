import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { apiFetch } from "@/shared/api/client";
import { filterLearners } from "../lib/filterLearners";
import { PaginatedLearnerResponse } from "../types";

/** A class is a few dozen learners, so the whole class loads at once and search runs here. */
const CLASS_PAGE_SIZE = 100;

/** The learners of the class the teacher has open. */
export function useLearnerList() {
  const { currentWorkspace } = useTeachingWorkspace();
  const [search, setSearch] = useState("");

  const classId = currentWorkspace?.class_id ?? "";
  const grade = currentWorkspace?.grade_level ?? "";

  const learnersQuery = useQuery({
    queryKey: ["learners", "class", classId || grade],
    queryFn: () => {
      const params = new URLSearchParams({ page: "1", page_size: String(CLASS_PAGE_SIZE) });
      if (classId) params.set("class_id", classId);
      else params.set("grade", grade);
      return apiFetch<PaginatedLearnerResponse>(`/learners?${params.toString()}`);
    },
    enabled: Boolean(classId || grade),
  });

  const everyone = learnersQuery.data?.data;
  const learners = useMemo(() => filterLearners(everyone ?? [], search), [everyone, search]);

  return { learnersQuery, learners, total: everyone?.length ?? 0, search, setSearch };
}
