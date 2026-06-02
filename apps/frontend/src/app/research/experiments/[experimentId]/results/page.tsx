"use client";

import { use } from "react";

import ExperimentResultsPage from "@/features/experiments/pages/ExperimentResultsPage";

export default function ResearchExperimentResultsPage({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <ExperimentResultsPage experimentId={experimentId} />;
}
