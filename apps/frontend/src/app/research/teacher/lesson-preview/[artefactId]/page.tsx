"use client";

import { useParams } from "next/navigation";

import LessonPreviewPage from "@/features/pack-review/pages/LessonPreviewPage";

export default function TeacherLessonPreviewDetailPage() {
  const params = useParams<{ artefactId: string }>();
  return <LessonPreviewPage artefactId={params.artefactId} />;
}
