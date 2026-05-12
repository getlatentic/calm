"use client";

import { useParams } from "next/navigation";
import { CreatePostClassReviewPackPage } from "@/features/post-class-review-packs/pages/CreatePostClassReviewPackPage";

export default function TeacherCreateReviewPackPage() {
  const params = useParams();
  const planVersionId = Array.isArray(params.plan_version_id)
    ? params.plan_version_id[0]
    : params.plan_version_id;
  return <CreatePostClassReviewPackPage planVersionId={planVersionId ?? ""} />;
}
