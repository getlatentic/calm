"use client";

import { use } from "react";

import { TeacherExperimentPlanReviewPage } from "@/features/experiments/pages/TeacherExperimentPlanReviewPage";

/** Teacher Phase A review step for one lesson's draft plan (read + accept). */
export default function Page({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <TeacherExperimentPlanReviewPage experimentId={experimentId} />;
}
