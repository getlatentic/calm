import type { ComponentProps } from "react";
import type { Control, UseFormRegisterReturn, UseFormReturn } from "react-hook-form";

import { assertNever } from "@/shared/lib/assertNever";

import {
  candidateFormKey,
  H2CandidateDrafts,
  H2RubricFormValues,
  H2SectionDraft,
  H2SectionFieldPrefix,
  isSectionComplete,
  sectionCandidatesStatus,
  sectionFormKey,
  sectionStatusSummary,
} from "../services/h2Rating";
import { CompactLearnerTrait, getLearnerSummary } from "../services/raterPresentation";
import { EvaluationReviewPackStep, H2PacketDetail } from "../types";
import {
  completion,
  isSectionAllRated,
  H2_BLOCKED_MESSAGE,
  H2Candidate,
  H2Section,
  missingSectionNames,
  H2Step,
  nextStepIndex,
  nextStepLabel,
  previousStepIndex,
  sectionRowTitle,
} from "./h2Progress";
import {
  firstMasteredSection,
  learnerProfileText,
  objectiveMisconception,
  objectiveText,
} from "./h2SectionContext";
import type { H2PacketHeader } from "./H2PacketHeader";
import { commentSummary, SaveFooter, SaveFooterFacts, saveFooter } from "./ratingSave";
import type { H2Navigation } from "./useH2Navigation";

export type CandidateVersion = {
  id: string;
  label: string;
  step: EvaluationReviewPackStep | null;
  learnerProfile: string | null;
};

export type RatingBandModel = {
  canGoPrevious: boolean;
  isRevealed: boolean;
  nextLabel: string;
  onNext: () => void;
  onPrevious: () => void;
  onRateNow: () => void;
  onSkipForNow: () => void;
  status: string;
  showWarning: boolean;
};

export type SectionStepModel = {
  kind: "section";
  header: ComponentProps<typeof H2PacketHeader>;
  versions: CandidateVersion[];
  band: RatingBandModel;
  groups: { id: string; label: string; status: string; namePrefix: H2SectionFieldPrefix }[];
  control: Control<H2RubricFormValues>;
};

export type FinalStepModel = {
  kind: "final";
  ratedCount: number;
  sectionCount: number;
  isComplete: boolean;
  checklist: { id: string; title: string; objective: string; complete: boolean; open: () => void }[];
  missingNames: string;
  commentsSummary: string;
  comments: {
    strengths: UseFormRegisterReturn;
    concerns: UseFormRegisterReturn;
    recommendation: UseFormRegisterReturn;
  };
  canSave: boolean;
  footer: SaveFooter;
};

export type H2StepModel = SectionStepModel | FinalStepModel;

type SectionStepInputs = {
  detail: H2PacketDetail;
  candidates: H2Candidate[];
  section: H2Section;
  index: number;
  traits: CompactLearnerTrait[];
  navigation: H2Navigation;
  liveDraft: (candidateKey: string, sectionKey: string) => H2SectionDraft;
  goToStep: (index: number) => void;
  control: Control<H2RubricFormValues>;
  onOpenPacketBrief?: () => void;
};

type CandidateDraft = { candidate: H2Candidate; draft: H2SectionDraft };

const sectionHeader = (
  inputs: SectionStepInputs,
  status: string
): SectionStepModel["header"] => {
  const { detail, section, index } = inputs;
  return {
    facts: {
      activeIndex: index,
      activeObjectiveMisconception: objectiveMisconception(detail, section),
      learnerTraits: inputs.traits,
      lessonSubtitle: detail.lesson_subtitle,
      lessonTitle: detail.lesson_title,
      masteredSection: firstMasteredSection(detail),
      objectiveCount: detail.objectives.length,
      sectionCount: detail.sections.length,
    },
    copy: {
      activeObjectiveText: objectiveText(detail, section),
      activeSectionTitle: section.title ?? "Current section",
      learnerSummary: getLearnerSummary(detail.focal_learner),
      sectionStatus: status,
    },
    onOpenPacketBrief: inputs.onOpenPacketBrief,
  };
};

const sectionBand = (
  inputs: SectionStepInputs,
  drafts: CandidateDraft[],
  status: string
): RatingBandModel => {
  const { section, index, navigation, goToStep } = inputs;
  const sectionCount = inputs.detail.sections.length;
  return {
    canGoPrevious: index > 0,
    isRevealed: navigation.isRevealed(section.section_id),
    nextLabel: nextStepLabel(index, sectionCount),
    onNext: () => {
      if (drafts.every(({ draft }) => isSectionComplete(draft))) {
        goToStep(nextStepIndex(index, sectionCount));
      } else {
        navigation.warn(section.section_id);
      }
    },
    onPrevious: () => goToStep(previousStepIndex(index)),
    onRateNow: () => navigation.reveal(section.section_id),
    onSkipForNow: () => goToStep(nextStepIndex(index, sectionCount)),
    status,
    showWarning: navigation.showsWarning(section.section_id),
  };
};

export const sectionStepModel = (inputs: SectionStepInputs): SectionStepModel => {
  const { detail, candidates, section, index } = inputs;
  const sectionKey = sectionFormKey(index);
  const drafts = candidates.map((candidate) => ({
    candidate,
    draft: inputs.liveDraft(candidateFormKey(candidate.display_order), sectionKey),
  }));
  const status = sectionCandidatesStatus(
    drafts.map(({ candidate, draft }) => ({ label: candidate.label, draft }))
  );
  const profile = learnerProfileText(detail, inputs.traits);

  return {
    kind: "section",
    control: inputs.control,
    header: sectionHeader(inputs, status),
    versions: candidates.map((candidate, position) => ({
      id: candidate.candidate_id,
      label: candidate.label,
      step: section.candidate_steps[candidate.candidate_id] ?? null,
      learnerProfile: position === 0 ? profile : null,
    })),
    band: sectionBand(inputs, drafts, status),
    groups: drafts.map(({ candidate, draft }) => ({
      id: candidate.candidate_id,
      label: candidate.label,
      status: sectionStatusSummary(draft),
      namePrefix: `candidate_scores.${candidateFormKey(candidate.display_order)}.${sectionKey}`,
    })),
  };
};

type FinalStepInputs = {
  detail: H2PacketDetail;
  candidates: H2Candidate[];
  accumulated: H2CandidateDrafts;
  goToStep: (index: number) => void;
  commentsSummary: string;
  comments: FinalStepModel["comments"];
  saved: Omit<SaveFooterFacts, "canSave" | "blockedMessage">;
};

export const finalStepModel = (inputs: FinalStepInputs): FinalStepModel => {
  const { detail, candidates, accumulated } = inputs;
  const { ratedCount, missing, isComplete } = completion(detail.sections, candidates, accumulated);

  return {
    kind: "final",
    ratedCount,
    sectionCount: detail.sections.length,
    isComplete,
    checklist: detail.sections.map((section, index) => ({
      id: section.section_id,
      title: sectionRowTitle(section, index),
      objective: section.objective_text ?? "Objective not available",
      complete: isSectionAllRated(candidates, accumulated, sectionFormKey(index)),
      open: () => inputs.goToStep(index),
    })),
    missingNames: missingSectionNames(missing),
    commentsSummary: inputs.commentsSummary,
    comments: inputs.comments,
    canSave: isComplete,
    footer: saveFooter({ ...inputs.saved, canSave: isComplete, blockedMessage: H2_BLOCKED_MESSAGE }),
  };
};

type H2StepInputs = {
  detail: H2PacketDetail;
  candidates: H2Candidate[];
  traits: CompactLearnerTrait[];
  navigation: H2Navigation;
  accumulated: H2CandidateDrafts;
  liveDraft: (candidateKey: string, sectionKey: string) => H2SectionDraft;
  goToStep: (index: number) => void;
  form: UseFormReturn<H2RubricFormValues>;
  notes: Partial<H2RubricFormValues["notes"]> | undefined;
  saved: FinalStepInputs["saved"];
  onOpenPacketBrief?: () => void;
};

export const h2StepModel = (current: H2Step, inputs: H2StepInputs): H2StepModel => {
  const { form } = inputs;
  switch (current.kind) {
    case "section":
      return sectionStepModel({
        ...inputs,
        section: current.section,
        index: current.index,
        control: form.control,
      });
    case "final":
      return finalStepModel({
        ...inputs,
        commentsSummary: commentSummary(inputs.notes ?? {}, "Optional revision-note comments"),
        comments: {
          strengths: form.register("notes.strengths"),
          concerns: form.register("notes.concerns"),
          recommendation: form.register("notes.recommendation"),
        },
      });
    default:
      return assertNever(current);
  }
};
