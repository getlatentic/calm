"use client";

import { use } from "react";

import { RaterAssignmentsPage } from "@/features/rater-assignments/pages/RaterAssignmentsPage";

/** Route entry for ``/research/experiments/[experimentId]/raters``. */
export default function Page({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <RaterAssignmentsPage experimentId={experimentId} />;
}
