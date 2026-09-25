import { useQuery } from "@tanstack/react-query";

import {
  getStudyInstrument,
  getStudyRatedSets,
  getStudyRatings,
  getStudyRatingsTally,
} from "./api";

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

export function useStudyRatedSets(planVersionId: string | null | undefined) {
  return useQuery({
    queryKey: ["studyRatedSets", planVersionId],
    queryFn: () => getStudyRatedSets(planVersionId as string),
    enabled: Boolean(planVersionId),
  });
}

export function useStudyInstrument() {
  return useQuery({ queryKey: ["studyInstrument"], queryFn: getStudyInstrument, staleTime: Infinity });
}
