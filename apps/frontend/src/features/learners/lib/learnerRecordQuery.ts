import { queryOptions } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

import type { LearnerProfile } from "../types";

/** One learner's record. */
export const learnerRecordQuery = (learnerId: string) =>
  queryOptions({
    queryKey: ["learner", learnerId],
    queryFn: () => apiFetch<LearnerProfile>(`/learners/${learnerId}`),
    enabled: Boolean(learnerId),
  });
