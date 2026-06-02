"use client";

import { use } from "react";

import ExperimentStoryPage from "@/features/experiments/pages/ExperimentStoryPage";

export default function ResearchExperimentStoryPage({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <ExperimentStoryPage experimentId={experimentId} />;
}
