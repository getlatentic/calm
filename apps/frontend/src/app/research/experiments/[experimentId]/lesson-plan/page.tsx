"use client";

import { use } from "react";

import { LessonPlanPreviewPage } from "@/features/experiments/pages/LessonPlanPreviewPage";

export default function ResearcherLessonPlanPreview({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <LessonPlanPreviewPage experimentId={experimentId} />;
}
