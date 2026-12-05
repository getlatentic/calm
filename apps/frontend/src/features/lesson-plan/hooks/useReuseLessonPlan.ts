import { useMutation, useQueryClient } from "@tanstack/react-query";

import { type PlanSource, reuseLessonPlan } from "../api/reusePlan";

/** Use an existing plan as a lesson's plan, and refresh what the lesson shows. */
export const useReuseLessonPlan = (lessonPeriodId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { choices: Record<string, string>; source: PlanSource }) =>
      reuseLessonPlan(lessonPeriodId, variables.source, variables.choices),
    onSuccess: (result) => {
      if (result.status !== "reused") {
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ["sessionPlans"] });
      void queryClient.invalidateQueries({ queryKey: ["workspaceLessons"] });
    },
  });
};
