"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";

import { Button } from "@/shared/components/ui/Button";

import { ensureBasePack } from "../api/packReview";

/**
 * Opens the class-level base study pack for a lesson so the teacher can
 * review/revise/approve it (step 4a). The base is generated (as pending) on first
 * use, then the teacher is taken to its review screen.
 */
export function ReviewBasePackButton({ planVersionId }: { planVersionId: string }) {
  const router = useRouter();
  const ensure = useMutation({
    mutationFn: () => ensureBasePack(planVersionId),
    onSuccess: (artefact) => router.push(`/research/teacher/pack-reviews/${artefact.artefact_id}`),
  });

  return (
    <Button
      size="sm"
      variant="ghost"
      onClick={() => ensure.mutate()}
      isLoading={ensure.isPending}
    >
      Review base pack
    </Button>
  );
}
