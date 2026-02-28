"use client";

import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";
import { use } from "react";

export default function TeacherLessonPlanEditPage({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = use(params);
  return <LessonPlanGeneratorPage initialPlanId={planId} />;
}
