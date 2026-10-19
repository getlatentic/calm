import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createPackRevisionThread,
  submitPackRevisionTurn,
} from "../api/packReview";
import { PackManifest, SubmitPackTurnResult } from "../types";

/**
 * Drives the revision chat for a pack: load/create its thread (turns + manifest
 * seed) and submit feedback turns. On success it calls onRevised with the new
 * manifest so the caller can re-render the pack, then refreshes the turn list.
 */
export function usePackRevisionChat(
  artefactId: string | undefined,
  onRevised: (manifest: PackManifest) => void,
) {
  const queryClient = useQueryClient();

  const threadQuery = useQuery({
    queryKey: ["packRevisionThread", artefactId],
    queryFn: () => createPackRevisionThread(artefactId as string),
    enabled: Boolean(artefactId),
  });

  const threadId = threadQuery.data?.revision_thread_id;

  const submitMutation = useMutation({
    mutationFn: (payload: { instruction: string }) =>
      submitPackRevisionTurn(threadId as string, payload),
    onSuccess: (result: SubmitPackTurnResult) => {
      onRevised(result.session_plan);
      void queryClient.invalidateQueries({
        queryKey: ["packRevisionThread", artefactId],
      });
    },
  });

  return {
    turns: threadQuery.data?.turns ?? [],
    submit: submitMutation.mutate,
    isSubmitting: submitMutation.isPending,
    hasError: submitMutation.isError,
    canSubmit: Boolean(threadId),
  };
}
