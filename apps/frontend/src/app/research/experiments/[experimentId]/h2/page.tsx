"use client";

import { use } from "react";

import { ExperimentHypothesisLabPage } from "@/features/experiments/pages/ExperimentHypothesisLabPage";

export default function Page({ params }: { params: Promise<{ experimentId: string }> }) {
  const { experimentId } = use(params);
  return <ExperimentHypothesisLabPage experimentId={experimentId} hypothesis="H2" />;
}
