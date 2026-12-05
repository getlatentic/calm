import { useState } from "react";

import { useLearnerName } from "@/features/learners/hooks/useLearnerName";
import { useRouter } from "@/shared/router";

import type { ContentItem } from "../types";

import { groundingLine } from "../status";
import { useContentTypes } from "./useContent";

/** What the review page of one material holds: the section read, whether the plan is beside it, and its names. */
export type ReviewedContentState = ReturnType<typeof useReviewedContent>;

export function useReviewedContent(item: ContentItem) {
  const router = useRouter();
  const [section, setSection] = useState(0);
  const [comparing, setComparing] = useState(false);
  const types = useContentTypes();
  const learnerName = useLearnerName(item.student_id ?? null);
  return {
    goBack: router.back,
    section,
    setSection,
    comparing,
    toggleComparing: () => setComparing((value) => !value),
    label: types.data?.find((type) => type.type === item.type)?.label ?? item.type,
    learnerName,
    grounding: groundingLine(item.provenance),
  };
}
