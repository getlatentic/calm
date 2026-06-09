"use client";

import PackRunnerPage from "@/features/pack-runner/pages/PackRunnerPage";
import { useParams } from "next/navigation";

export default function TeacherLessonPreviewDetailPage() {
  const params = useParams<{ artefactId: string }>();
  const packId = params.artefactId;
  return (
    <PackRunnerPage
      mode="teacher"
      hideLibrary
      initialPackId={packId ?? null}
    />
  );
}
