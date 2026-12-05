import { UseFormReturn } from "react-hook-form";

import { useRouter } from "@/shared/router";

import { H2CandidateDrafts, H2RubricFormValues } from "../services/h2Rating";
import { EvaluationNoteFields, H2CandidateScoresSaveRequest, H2PacketDetail } from "../types";
import { toScorePayload } from "./h2Payload";
import { completion, H2Candidate } from "./h2Progress";
import { useSavedRating } from "./useSavedRating";

type UseH2SaveArgs = {
  detail: H2PacketDetail;
  candidates: H2Candidate[];
  form: UseFormReturn<H2RubricFormValues>;
  saved: ReturnType<typeof useSavedRating>;
  accumulated: H2CandidateDrafts;
  /** The accumulated drafts with the mounted section's live edits folded in. */
  currentDrafts: () => H2CandidateDrafts;
  commitDrafts: (drafts: H2CandidateDrafts) => void;
  nextPacketHref?: string;
  onSubmit: (payload: {
    candidate_section_scores: H2CandidateScoresSaveRequest[];
    notes?: EvaluationNoteFields | null;
  }) => Promise<void>;
};

/** The form's submit handler: sends every section's scores, then records the save. */
export function useH2Save(args: UseH2SaveArgs) {
  const { detail, candidates, form, saved, nextPacketHref } = args;
  const router = useRouter();

  const save = async (values: H2RubricFormValues) => {
    if (!completion(detail.sections, candidates, args.accumulated).isComplete) {
      return;
    }
    const drafts = args.currentDrafts();
    await args.onSubmit({
      candidate_section_scores: toScorePayload(detail.sections, candidates, drafts),
      notes: values.notes,
    });
    saved.markSaved();
    args.commitDrafts(drafts);
    form.reset({ candidate_scores: drafts, notes: values.notes });
    if (nextPacketHref) {
      router.push(nextPacketHref);
    }
  };

  return form.handleSubmit(save);
}
