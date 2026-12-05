import { useState } from "react";

import { useRouter } from "@/shared/router";

import type { PlanSource } from "../api/reusePlan";

import { pendingChoiceOf, reuseErrorMessage, reuseIsReady } from "../lib/reuseChoice";
import { useReuseLessonPlan } from "./useReuseLessonPlan";

/**
 * Using an existing plan as a lesson's plan: the source picked, the curriculum chosen for each
 * objective that needs one, and the submit, which goes to the new plan once it is saved.
 */
export function useReuseLessonPlanPage(lessonPeriodId: string) {
  const router = useRouter();
  const reuse = useReuseLessonPlan(lessonPeriodId);
  const [source, setSource] = useState<null | PlanSource>(null);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const pending = pendingChoiceOf(reuse.data);

  return {
    pending,
    chosen,
    notReady: !reuseIsReady(source, pending, chosen),
    failure: reuse.isError ? { message: reuseErrorMessage(reuse.error) } : null,
    isSubmitting: reuse.isPending,
    chooseCurriculum: (objective: string, curriculum: string) =>
      setChosen((now) => ({ ...now, [objective]: curriculum })),
    pickSource: (next: null | PlanSource) => {
      setSource(next);
      setChosen({});
      reuse.reset();
    },
    submit: () => {
      if (!source) {
        return;
      }
      reuse.mutate(
        { source, choices: chosen },
        {
          onSuccess: (result) => {
            if (result.status === "reused") {
              router.push(`/app/lesson-plan/${result.plan.plan_id}`);
            }
          },
        },
      );
    },
  };
}
