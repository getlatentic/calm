"use client";

import { use } from "react";

import PackReviewDetailPage from "@/features/pack-review/pages/PackReviewDetailPage";

export default function TeacherPackReviewDetailPage({
  params,
}: {
  params: Promise<{ artefactId: string }>;
}) {
  const { artefactId } = use(params);
  return <PackReviewDetailPage artefactId={artefactId} />;
}
