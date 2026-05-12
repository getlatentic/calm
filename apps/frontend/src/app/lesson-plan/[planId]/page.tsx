import { TeachingWorkspaceProvider } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";

export default async function Page({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = await params;
  return (
    <TeachingWorkspaceProvider>
      <LessonPlanGeneratorPage initialPlanId={planId} />
    </TeachingWorkspaceProvider>
  );
}
