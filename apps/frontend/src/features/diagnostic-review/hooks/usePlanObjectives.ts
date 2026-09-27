import { useQuery } from "@tanstack/react-query";

import { getPlanObjectives } from "../api/diagnosticReview";

/** The lesson plan's objectives, so a class test names each question's objective in words. */
export const usePlanObjectives = (planVersionId: string) =>
  useQuery({
    queryKey: ["planObjectives", planVersionId],
    queryFn: () => getPlanObjectives(planVersionId),
    enabled: Boolean(planVersionId),
  });
