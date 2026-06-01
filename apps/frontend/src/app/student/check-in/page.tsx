"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import {
  StudentProvider,
  useStudentAuth,
} from "@/features/student/context/StudentContext";
import StudentLoginPage from "@/features/student/pages/StudentLoginPage";
import { DiagnosticCapturePage } from "@/features/student/pages/DiagnosticCapturePage";

function CheckInRoot() {
  const { student, isLoading } = useStudentAuth();
  const searchParams = useSearchParams();
  const artefactId = searchParams.get("artefact_id") ?? "";
  const planVersionId = searchParams.get("plan_version_id") ?? "";

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-soft">
        <div className="text-muted-foreground animate-pulse">Loading...</div>
      </div>
    );
  }
  if (!student) {
    return <StudentLoginPage />;
  }
  return <DiagnosticCapturePage planVersionId={planVersionId} artefactId={artefactId} />;
}

export default function Page() {
  return (
    <StudentProvider>
      <Suspense fallback={null}>
        <CheckInRoot />
      </Suspense>
    </StudentProvider>
  );
}
