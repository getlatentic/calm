"use client";

import { use } from "react";

import { TeacherExperimentPlanReviewPage } from "@/features/experiments/pages/TeacherExperimentPlanReviewPage";

/** Teacher Phase A review step for one experiment's draft plan. */
export default function Page({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <TeacherExperimentPlanReviewPage experimentId={experimentId} />;
}
