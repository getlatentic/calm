"use client";

import { useParams } from "next/navigation";
import CreatePersonalizationPage from "@/features/personalization/pages/CreatePersonalizationPage";

export default function TeacherCreatePersonalizationPage() {
  const params = useParams();
  const planVersionId = Array.isArray(params.plan_version_id)
    ? params.plan_version_id[0]
    : params.plan_version_id;
  return <CreatePersonalizationPage planVersionId={planVersionId ?? ""} />;
}
