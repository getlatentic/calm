"use client";

import { use } from "react";

import InvestigationDetailPage from "@/features/experiments/pages/InvestigationDetailPage";

export default function ResearchInvestigationDetailPage({
  params,
}: {
  params: Promise<{ investigationId: string }>;
}) {
  const { investigationId } = use(params);
  return <InvestigationDetailPage investigationId={investigationId} />;
}
