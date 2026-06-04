"use client";

import { Suspense } from "react";

import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";

export default function TeacherLessonPlanNewPage() {
  return (
    <Suspense fallback={null}>
      <LessonPlanGeneratorPage />
    </Suspense>
  );
}
