"use client";

import { useQuery } from "@tanstack/react-query";

import { listReplaySessions } from "@/shared/components/generation-trace/api";

/** Loads the recorded replay sessions (grouped by correlation_id), newest first. */
export function useReplaySessions() {
  const query = useQuery({
    queryKey: ["replaySessions"],
    queryFn: () => listReplaySessions(),
  });

  return {
    sessions: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
