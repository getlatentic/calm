"use client";

import { useParams } from "next/navigation";
import { LearnerDetailPage } from "@/features/learners/pages/StudentDetailPage";

export default function Page() {
  const params = useParams<{ learnerId: string }>();
  return <LearnerDetailPage learnerId={params.learnerId} />;
}
