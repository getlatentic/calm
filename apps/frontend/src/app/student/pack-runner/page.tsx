"use client";

import { Suspense } from "react";

import PackRunnerPage from "@/features/pack-runner/pages/PackRunnerPage";

export default function StudentPackRunnerPage() {
  return (
    <Suspense fallback={null}>
      <PackRunnerPage mode="student" hideLibrary />
    </Suspense>
  );
}
