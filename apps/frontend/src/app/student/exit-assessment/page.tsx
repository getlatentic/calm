"use client";

import { Suspense } from "react";

import { StudentProvider } from "@/features/student/context/StudentContext";
import StudentExitAssessmentPage from "@/features/student/pages/StudentExitAssessmentPage";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <StudentProvider>
        <StudentExitAssessmentPage />
      </StudentProvider>
    </Suspense>
  );
}
