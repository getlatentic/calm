"use client";

import { useQuery } from "@tanstack/react-query";

import { listPendingPacks } from "../api/packReview";

/**
 * Loads the teacher review queue: per-student packs awaiting approval, newest
 * first. Optionally scoped to one lesson (plan_version_id).
 */
export function usePendingPacks(planVersionId?: string) {
  const query = useQuery({
    queryKey: ["pendingPacks", planVersionId ?? "all"],
    queryFn: () => listPendingPacks(planVersionId),
  });

  return {
    packs: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
