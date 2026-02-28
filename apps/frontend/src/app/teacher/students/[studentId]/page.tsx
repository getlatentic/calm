"use client";

import { useParams } from "next/navigation";
import { StudentDetailPage } from "@/features/students/pages/StudentDetailPage";

export default function Page() {
  const params = useParams<{ studentId: string }>();
  return <StudentDetailPage studentId={params.studentId} />;
}
