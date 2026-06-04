"use client";

import { use } from "react";

import ExperimentRunPage from "@/features/experiments/pages/ExperimentRunPage";

export default function Page({ params }: { params: Promise<{ experimentId: string }> }) {
  const { experimentId } = use(params);
  return <ExperimentRunPage experimentId={experimentId} />;
}
