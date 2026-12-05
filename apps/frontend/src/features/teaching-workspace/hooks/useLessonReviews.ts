import { useQuery } from "@tanstack/react-query";

import { type LessonReview, listLessonReviews } from "../api/lessonReviews";

const NONE: LessonReview[] = [];

/** What waits for the teacher in each lesson of the workspace's subject. */
export function useLessonReviews(workspaceId: null | string) {
  const query = useQuery({
    queryKey: ["lessonReviews", workspaceId ?? "empty"],
    queryFn: () => listLessonReviews(workspaceId ?? ""),
    enabled: Boolean(workspaceId),
  });
  return { reviews: query.data ?? NONE };
}
