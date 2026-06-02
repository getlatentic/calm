"use client";

import { use } from "react";

import DiagnosticReviewPage from "@/features/diagnostic-review/pages/DiagnosticReviewPage";

export default function TeacherDiagnosticReviewPage({
  params,
}: {
  params: Promise<{ planVersionId: string }>;
}) {
  const { planVersionId } = use(params);
  return <DiagnosticReviewPage planVersionId={planVersionId} />;
}
