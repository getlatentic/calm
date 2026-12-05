import { skipToken, useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

import { LearnerClasswork } from "./types";

export function useLearnerClasswork(planVersionId: null | string, studentId: string) {
  return useQuery({
    queryKey: ["studyClasswork", planVersionId, studentId],
    queryFn:
      planVersionId && studentId
        ? () =>
            apiFetch<LearnerClasswork>(
              `/assessments/study-classwork?plan_version_id=${encodeURIComponent(planVersionId)}&student_id=${encodeURIComponent(studentId)}`,
            )
        : skipToken,
  });
}
