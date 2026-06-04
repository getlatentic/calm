"use client";

import { Suspense } from "react";

import { ResearchLearnerDirectoryPage } from "@/features/learners/pages/ResearchLearnerDirectoryPage";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ResearchLearnerDirectoryPage />
    </Suspense>
  );
}
