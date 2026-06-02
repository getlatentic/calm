"use client";

import { use } from "react";

import StudentJourneyPage from "@/features/experiments/pages/StudentJourneyPage";

export default function ResearchStudentJourneyPage({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <StudentJourneyPage experimentId={experimentId} />;
}
