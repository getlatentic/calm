"use client";

import { use } from "react";

import { ConditionPackPreviewPage } from "@/features/experiments/pages/ConditionPackPreviewPage";

/**
 * Dynamic catch-all for the per-condition preview routes (C0–C3). Next.js
 * resolves explicit folders first (`/h1`, `/h2`, `/run`, `/live`, `/results`,
 * `/story`, `/compare`, `/lesson-plan`, `/assessment`), so this dynamic route
 * only fires for unmatched segments — typically the condition codes
 * `c0` / `c1` / `c2` / `c3`. The page itself validates the segment and shows a
 * friendly "unknown condition" card for anything else.
 */
export default function ResearcherConditionPackPreview({
  params,
}: {
  params: Promise<{ experimentId: string; conditionCode: string }>;
}) {
  const { experimentId, conditionCode } = use(params);
  return <ConditionPackPreviewPage experimentId={experimentId} conditionCode={conditionCode} />;
}
