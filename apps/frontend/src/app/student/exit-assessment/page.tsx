"use client";

import { StudentProvider } from "@/features/student/context/StudentContext";
import StudentExitAssessmentPage from "@/features/student/pages/StudentExitAssessmentPage";

export default function Page() {
  return (
    <StudentProvider>
      <StudentExitAssessmentPage />
    </StudentProvider>
  );
}
