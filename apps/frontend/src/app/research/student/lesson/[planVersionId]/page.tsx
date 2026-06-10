"use client";

import { use } from "react";

import { StudentProvider } from "@/features/student/context/StudentContext";
import { StudentLessonPage } from "@/features/student/pages/StudentLessonPage";

/** One lesson's stages for a student (assessment → survey → review note). */
export default function Page({
  params,
}: {
  params: Promise<{ planVersionId: string }>;
}) {
  const { planVersionId } = use(params);
  return (
    <StudentProvider>
      <StudentLessonPage planVersionId={planVersionId} />
    </StudentProvider>
  );
}
