import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createPackRevisionThread, submitPackRevisionTurn } from "../api/packReview";
import { PackManifest, SubmitPackTurnResult } from "../types";

/**
 * Drives the revision chat for an artefact (a pack unless ``artefactType`` says
 * otherwise): load/create its thread (turns + manifest seed) and submit feedback
 * turns. On success it calls onRevised with the new manifest so the caller can
 * re-render it, then refreshes the turn list.
 */
export function usePackRevisionChat<M = PackManifest>(
  artefactId: string | undefined,
  onRevised: (manifest: M) => void,
  artefactType: string = "post_class_review_pack"
) {
  const queryClient = useQueryClient();
  const threadKey = ["packRevisionThread", artefactType, artefactId];

  const threadQuery = useQuery({
    queryKey: threadKey,
    queryFn: () => createPackRevisionThread<M>(artefactId as string, artefactType),
    enabled: Boolean(artefactId),
  });

  const threadId = threadQuery.data?.revision_thread_id;

  const submitMutation = useMutation({
    mutationFn: (payload: { instruction: string }) =>
      submitPackRevisionTurn<M>(threadId as string, payload),
    onSuccess: (result: SubmitPackTurnResult<M>) => {
      onRevised(result.session_plan);
      void queryClient.invalidateQueries({ queryKey: threadKey });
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
