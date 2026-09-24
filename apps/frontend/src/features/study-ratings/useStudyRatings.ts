import { useQuery } from "@tanstack/react-query";

import { getStudyRatings } from "./api";

export function useStudyRatings(noteId: string | undefined) {
  return useQuery({
    queryKey: ["studyRatings", noteId],
    queryFn: () => getStudyRatings(noteId as string),
    enabled: Boolean(noteId),
  });
}
