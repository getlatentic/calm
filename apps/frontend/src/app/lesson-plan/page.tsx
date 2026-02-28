"use client";

import { TeacherProvider } from "@/features/personalization/context/TeacherContext";
import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";

export default function Page() {
  return (
    <TeacherProvider>
      <LessonPlanGeneratorPage />
    </TeacherProvider>
  );
}
