"use client";

import { use } from "react";

import ExperimentComparePage from "@/features/experiments/pages/ExperimentComparePage";

export default function ResearchExperimentComparePage({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <ExperimentComparePage experimentId={experimentId} />;
}
