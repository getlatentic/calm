"use client";

import { Suspense } from "react";

import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";

export default function TeacherLessonPlanPage() {
  return (
    <Suspense fallback={null}>
      <LessonPlanGeneratorPage />
    </Suspense>
  );
}
