import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  RevisionHighlight,
  SubmitTurnResult,
  createRevisionThread,
  submitRevisionTurn,
} from "../api/revisionChat";
import { PlanGenerationResponse } from "./usePlanGenerator";

/**
 * Drive the revision chat for a lesson plan: load/create its thread (turns +
 * seed) and submit feedback turns. On success the revised version replaces the
 * plan in the React Query cache so the main plan view re-renders in place.
 */
export function useRevisionChat(planId: string | undefined) {
  const queryClient = useQueryClient();

  const threadQuery = useQuery({
    queryKey: ["revisionThread", planId],
    queryFn: () => createRevisionThread(planId as string),
    enabled: Boolean(planId),
  });

  const threadId = threadQuery.data?.revision_thread_id;

  const submitMutation = useMutation({
    mutationFn: (payload: { instruction: string; highlight?: RevisionHighlight | null }) =>
      submitRevisionTurn(threadId as string, payload),
    onSuccess: (result: SubmitTurnResult) => {
      if (planId) {
        queryClient.setQueryData<PlanGenerationResponse>(["plan", planId], (old) =>
          old
            ? {
                ...old,
                session_plan: result.session_plan as PlanGenerationResponse["session_plan"],
                version_id: result.result_version_id,
                version_status: "draft",
              }
            : old
        );
        // What the revised plan still leaves unmet is worked out on the server.
        void queryClient.invalidateQueries({ queryKey: ["plan", planId] });
      }
      void queryClient.invalidateQueries({ queryKey: ["revisionThread", planId] });
    },
  });

  return {
    thread: threadQuery.data,
    turns: threadQuery.data?.turns ?? [],
    isLoadingThread: threadQuery.isLoading,
    submit: submitMutation.mutate,
    isSubmitting: submitMutation.isPending,
    hasError: submitMutation.isError,
    canSubmit: Boolean(threadId),
  };
}
