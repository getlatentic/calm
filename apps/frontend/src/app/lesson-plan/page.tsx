"use client";

import { TeachingWorkspaceProvider } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";

export default function Page() {
  return (
    <TeachingWorkspaceProvider>
      <LessonPlanGeneratorPage />
    </TeachingWorkspaceProvider>
  );
}
