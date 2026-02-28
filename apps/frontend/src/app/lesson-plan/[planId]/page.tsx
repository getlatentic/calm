import { TeacherProvider } from "@/features/personalization/context/TeacherContext";
import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";

export default async function Page({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = await params;
  return (
    <TeacherProvider>
      <LessonPlanGeneratorPage initialPlanId={planId} />
    </TeacherProvider>
  );
}
