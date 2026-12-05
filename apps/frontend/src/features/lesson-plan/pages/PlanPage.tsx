import { assertNever } from "@/shared/lib/assertNever";

import { LoadedPlan } from "../components/LoadedPlan";
import {
  PlanLoadFailed,
  PlanLoading,
  PlanMissing,
} from "../components/PlanLoadStates";
import { usePlanGenerator } from "../hooks/usePlanGenerator";
import { planLoadOf } from "../lib/planLoad";

/** A lesson plan as a document, with the decision and the agent beside it. */
export function PlanPage({ planId }: { planId: string }) {
  const generator = usePlanGenerator(planId);
  const load = planLoadOf(
    generator.planData,
    generator.loadFailed,
    generator.isFetching,
  );

  const retry = async () => {
    await generator.reload();
  };

  switch (load.kind) {
    case "failed":
      return <PlanLoadFailed onRetry={retry} />;
    case "loading":
      return <PlanLoading />;
    case "missing":
      return <PlanMissing />;
    case "ready":
      return (
        <LoadedPlan generator={generator} plan={load.plan} planId={planId} />
      );
    default:
      return assertNever(load);
  }
}
