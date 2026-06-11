import { useParams } from "react-router";

import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";
import { TeachingWorkspaceProvider } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

/** `/lesson-plan/:planId` — workspace-scoped generator editing one plan. */
export function LessonPlanEditTopRoute() {
  const { planId = "" } = useParams();
  return (
    <TeachingWorkspaceProvider>
      <LessonPlanGeneratorPage initialPlanId={planId} />
    </TeachingWorkspaceProvider>
  );
}
