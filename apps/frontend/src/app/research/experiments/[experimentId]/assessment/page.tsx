"use client";

import { use } from "react";

import { AssessmentPreviewPage } from "@/features/experiments/pages/AssessmentPreviewPage";

export default function ResearcherAssessmentPreview({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <AssessmentPreviewPage experimentId={experimentId} />;
}
