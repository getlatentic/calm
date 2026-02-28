"use client";

import PackRunnerPage from "@/features/pack-runner/pages/PackRunnerPage";
import { useParams } from "next/navigation";

export default function TeacherLessonPreviewDetailPage() {
  const params = useParams();
  const packId = Array.isArray(params.pack_id) ? params.pack_id[0] : params.pack_id;
  return (
    <PackRunnerPage
      mode="teacher"
      hideLibrary
      initialPackId={packId ?? null}
    />
  );
}
