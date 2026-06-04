"use client";

import { use } from "react";

import ExperimentLivePage from "@/features/experiments/pages/ExperimentLivePage";

export default function Page({ params }: { params: Promise<{ experimentId: string }> }) {
  const { experimentId } = use(params);
  return <ExperimentLivePage experimentId={experimentId} />;
}
