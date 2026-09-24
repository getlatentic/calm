import { useQuery } from "@tanstack/react-query";

import { getStudyRatings, getStudyRatingsTally } from "./api";

export function useStudyRatings(noteId: string | undefined) {
  return useQuery({
    queryKey: ["studyRatings", noteId],
    queryFn: () => getStudyRatings(noteId as string),
    enabled: Boolean(noteId),
  });
}

export function useStudyRatingsTally(planVersionIds: string[]) {
  return useQuery({
    queryKey: ["studyRatingsTally", planVersionIds],
    queryFn: () => getStudyRatingsTally(planVersionIds),
    enabled: planVersionIds.length > 0,
  });
}
