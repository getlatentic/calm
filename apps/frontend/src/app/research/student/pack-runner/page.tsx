"use client";

import { Suspense } from "react";

import { StudentProvider } from "@/features/student/context/StudentContext";
import { StudentReviewNotePage } from "@/features/student/pages/StudentReviewNotePage";

export default function StudentPackRunnerPage() {
  return (
    <Suspense fallback={null}>
      <StudentProvider>
        <StudentReviewNotePage />
      </StudentProvider>
    </Suspense>
  );
}
