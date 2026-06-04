"use client";

import { Suspense } from "react";

import { NewExperimentPage } from "@/features/experiments/pages/NewExperimentPage";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NewExperimentPage />
    </Suspense>
  );
}
