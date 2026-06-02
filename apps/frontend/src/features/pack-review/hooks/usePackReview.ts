"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { approvePack, getPackArtefact } from "../api/packReview";
import { PackArtefact, PackManifest } from "../types";

/**
 * Drives one pack's review: loads the pack artefact, exposes an approve action,
 * and lets a revision turn replace the rendered manifest in the cache so the
 * preview re-renders in place. The pack key is shared with the revision chat hook.
 */
export function usePackReview(artefactId: string | undefined) {
  const queryClient = useQueryClient();
  const packKey = ["packArtefact", artefactId];

  const packQuery = useQuery({
    queryKey: packKey,
    queryFn: () => getPackArtefact(artefactId as string),
    enabled: Boolean(artefactId),
  });

  const approveMutation = useMutation({
    mutationFn: () => approvePack(artefactId as string),
    onSuccess: (artefact) => {
      queryClient.setQueryData<PackArtefact>(packKey, artefact);
      void queryClient.invalidateQueries({ queryKey: ["pendingPacks"] });
    },
  });

  const applyRevisedManifest = (manifest: PackManifest) => {
    queryClient.setQueryData<PackArtefact>(packKey, (old) =>
      old ? { ...old, manifest, review_status: "pending" } : old
    );
  };

  return {
    pack: packQuery.data,
    isLoading: packQuery.isLoading,
    isError: packQuery.isError,
    approve: approveMutation.mutate,
    isApproving: approveMutation.isPending,
    isApproved: packQuery.data?.review_status === "approved",
    approveError: approveMutation.isError,
    applyRevisedManifest,
  };
}
