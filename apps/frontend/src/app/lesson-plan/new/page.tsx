"use client";

import { Suspense } from "react";

import { TeachingWorkspaceProvider } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";

export default function LessonPlanNewPage() {
  return (
    <Suspense fallback={null}>
      <TeachingWorkspaceProvider>
        <LessonPlanGeneratorPage />
      </TeachingWorkspaceProvider>
    </Suspense>
  );
}
