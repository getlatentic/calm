import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  buildInitialDrafts,
  H2CandidateDrafts,
  H2RubricFormValues,
  sectionFormKey,
} from "../services/h2Rating";
import { getCompactLearnerTraits } from "../services/raterPresentation";
import { EvaluationNoteFields, H2CandidateScoresSaveRequest, H2PacketDetail } from "../types";
import { h2FormDefaults } from "./h2Payload";
import { orderedCandidates, stepAt } from "./h2Progress";
import { H2StepModel, h2StepModel } from "./h2StepModels";
import { useH2Drafts } from "./useH2Drafts";
import { useH2Navigation } from "./useH2Navigation";
import { useH2Save } from "./useH2Save";
import { useSavedRating } from "./useSavedRating";

type UseH2RatingArgs = {
  detail: H2PacketDetail;
  nextPacketHref?: string;
  onOpenPacketBrief?: () => void;
  onSubmit: (payload: {
    candidate_section_scores: H2CandidateScoresSaveRequest[];
    notes?: EvaluationNoteFields | null;
  }) => Promise<void>;
};

function useH2Packet(detail: H2PacketDetail) {
  return {
    candidates: useMemo(() => orderedCandidates(detail), [detail]),
    seed: useMemo(() => buildInitialDrafts(detail), [detail]),
    traits: useMemo(
      () => getCompactLearnerTraits(detail.focal_learner.preferences),
      [detail.focal_learner.preferences]
    ),
  };
}

function useH2Form(detail: H2PacketDetail, seed: H2CandidateDrafts) {
  const form = useForm<H2RubricFormValues>({
    mode: "onChange",
    shouldUnregister: false,
    defaultValues: h2FormDefaults(detail, seed),
  });
  return { form, notes: useWatch({ control: form.control, name: "notes" }) };
}

/** Models one blinded H2 rating: the step the rater is on, the drafts behind it, and saving. */
export function useH2Rating(args: UseH2RatingArgs): {
  step: H2StepModel;
  submit: () => Promise<void>;
} {
  const { detail, nextPacketHref } = args;
  const { candidates, seed, traits } = useH2Packet(detail);
  const saved = useSavedRating(detail.existing_rating);
  const { form, notes } = useH2Form(detail, seed);
  // FormState is a subscription proxy: read isDirty here, in render, so the compiler
  // keeps the read and the footer re-renders on the first edit.
  const { isDirty } = form.formState;
  const drafts = useH2Drafts(form.control, candidates, seed);
  const navigation = useH2Navigation(detail.sections, candidates, seed);
  const current = stepAt(detail.sections, navigation.activeIndex);
  const liveSection = () =>
    current.kind === "section"
      ? drafts.withLiveSection(sectionFormKey(current.index))
      : drafts.accumulated;

  const goToStep = (index: number) => {
    drafts.commit(liveSection());
    navigation.goTo(index);
  };

  const submit = useH2Save({
    ...args,
    candidates,
    form,
    saved,
    accumulated: drafts.accumulated,
    currentDrafts: liveSection,
    commitDrafts: drafts.commit,
  });

  const step = h2StepModel(current, {
    detail,
    candidates,
    traits,
    navigation,
    accumulated: drafts.accumulated,
    liveDraft: drafts.liveDraft,
    goToStep,
    form,
    notes,
    onOpenPacketBrief: args.onOpenPacketBrief,
    saved: {
      hasSavedRating: saved.hasSavedRating,
      lastSavedAt: saved.lastSavedAt,
      hasUnsavedChanges: isDirty,
      hasNextPacket: Boolean(nextPacketHref),
    },
  });

  return { step, submit };
}
