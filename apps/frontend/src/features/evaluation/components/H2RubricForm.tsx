import { assertNever } from "@/shared/lib/assertNever";

import { H2FinalStep } from "./H2FinalStep";
import { H2SectionStep } from "./H2SectionStep";
import type { H2StepModel } from "./h2StepModels";
import { useH2Rating } from "./useH2Rating";
import { EvaluationNoteFields, H2CandidateScoresSaveRequest, H2PacketDetail } from "../types";

type H2RubricFormProps = {
  detail: H2PacketDetail;
  isSaving: boolean;
  onOpenPacketBrief?: () => void;
  nextPacketHref?: string;
  onSubmit: (payload: {
    candidate_section_scores: H2CandidateScoresSaveRequest[];
    notes?: EvaluationNoteFields | null;
  }) => Promise<void>;
};

type StepBodyProps = { step: H2StepModel; isSaving: boolean; onSave: () => void };

function StepBody({ step, isSaving, onSave }: StepBodyProps) {
  switch (step.kind) {
    case "section":
      return <H2SectionStep model={step} />;
    case "final":
      return <H2FinalStep isSaving={isSaving} model={step} onSave={onSave} />;
    default:
      return assertNever(step);
  }
}

/**
 * The BLINDED H2 packet workspace: anonymous candidate versions compared section
 * by section, each candidate scored independently. The form never knows which
 * candidate is the class pack and which is personalised; scores are keyed by
 * `candidate_id` and de-anonymised server-side.
 */
export function H2RubricForm({
  detail,
  isSaving,
  onOpenPacketBrief,
  nextPacketHref,
  onSubmit,
}: H2RubricFormProps) {
  const { step, submit } = useH2Rating({ detail, nextPacketHref, onOpenPacketBrief, onSubmit });

  return (
    <form
      className="flex min-h-0 flex-col gap-4 px-4 py-4 min-[1200px]:h-full min-[1200px]:overflow-hidden min-[1200px]:px-6"
      onSubmit={submit}
    >
      <StepBody isSaving={isSaving} onSave={submit} step={step} />
    </form>
  );
}
