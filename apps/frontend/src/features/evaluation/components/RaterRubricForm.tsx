"use client";

import { EvaluationPacketDetail, EvaluationRatingSaveRequest } from "../types";
import { H1RubricForm } from "./H1RubricForm";
import { H2RubricForm } from "./H2RubricForm";

type RaterRubricFormProps = {
  detail: EvaluationPacketDetail;
  isSaving: boolean;
  onSubmit: (payload: EvaluationRatingSaveRequest) => Promise<void>;
};

/** Dispatches to the thesis-aligned H1 or H2 rubric form. */
export function RaterRubricForm({
  detail,
  isSaving,
  onSubmit,
}: RaterRubricFormProps) {
  if (detail.hypothesis === "H1") {
    return <H1RubricForm detail={detail} isSaving={isSaving} onSubmit={onSubmit} />;
  }

  return <H2RubricForm detail={detail} isSaving={isSaving} onSubmit={onSubmit} />;
}
