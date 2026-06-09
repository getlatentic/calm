"use client";

import { use } from "react";

import { TeacherLessonPrepPage } from "@/features/experiments/pages/TeacherLessonPrepPage";

/** One lesson's preparation workspace (the full step-by-step checklist + actions). */
export default function Page({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = use(params);
  return <TeacherLessonPrepPage experimentId={experimentId} />;
}
