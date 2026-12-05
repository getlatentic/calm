import { useState } from "react";

import { useRouter } from "@/shared/router";

import type { PlanSource } from "../api/reusePlan";

import { pendingChoiceOf, reuseErrorMessage, reuseIsReady } from "../lib/reuseChoice";
import { useReuseExperimentPlan } from "./useReuseExperimentPlan";

/** The reuse-a-plan form: which source is picked, the curriculum chosen per objective, and the submit. */
export function useReusePlanForm(experimentId: string) {
  const router = useRouter();
  const reuse = useReuseExperimentPlan(experimentId);
  const [source, setSource] = useState<null | PlanSource>(null);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const pending = pendingChoiceOf(reuse.data);
  const notReady = !reuseIsReady(source, pending, chosen);
  const failure = reuse.isError ? { message: reuseErrorMessage(reuse.error) } : null;
  const chooseCurriculum = (objective: string, curriculum: string) =>
    setChosen((now) => ({ ...now, [objective]: curriculum }));
  const pickSource = (next: null | PlanSource) => {
    setSource(next);
    setChosen({});
    reuse.reset();
  };

  const submit = () => {
    if (!source) {
      return;
    }
    reuse.mutate(
      { source, choices: chosen },
      {
        onSuccess: (result) => {
          if (result.status === "reused") {
            router.push(`/app/experiment-plans/${experimentId}/plan`);
          }
        },
      },
    );
  };

  return { pending, chosen, notReady, failure, isSubmitting: reuse.isPending, chooseCurriculum, pickSource, submit };
}
