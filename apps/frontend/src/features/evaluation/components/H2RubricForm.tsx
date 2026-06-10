"use client";

import { useRouter } from "next/navigation";
import { ReactNode, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/shared/components/ui/Button";

import { CompactScoreField } from "./CompactScoreField";
import { EvaluationDisclosure } from "./EvaluationDisclosure";
import { H2PacketHeader } from "./H2PacketHeader";
import { ReviewPackStepCard } from "./ReviewPackStepCard";
import {
  formatMasteredSection,
  getCompactLearnerTraits,
  getLearnerSummary,
} from "../services/raterPresentation";
import { EvaluationNoteFields, H2PacketDetail } from "../types";

const H2_SCORE_OPTIONS = [
  { value: 1, label: "1 Poor" },
  { value: 2, label: "2 Weak" },
  { value: 3, label: "3 Adequate" },
  { value: 4, label: "4 Good" },
  { value: 5, label: "5 Excellent" },
];

const H2_MISCONCEPTION_OPTIONS = [{ value: "na", label: "N/A" }, ...H2_SCORE_OPTIONS];

const H2_FIELD_COPY = {
  learner_state_suitability: {
    label: "Fit for this learner",
    description: "Does this section match the learner's objective-level need?",
  },
  scaffolding_appropriateness: {
    label: "Teaching support",
    description: "Is the amount of help, explanation, worked example, hint, or feedback suitable?",
  },
  challenge_calibration: {
    label: "Challenge level",
    description: "Is the difficulty too easy, too hard, or appropriate for this learner?",
  },
  misconception_support: {
    label: "Misconception help",
    description:
      "Does the section address the recorded misconception? Use N/A only when none applies.",
  },
  objective_preservation: {
    label: "Keeps the lesson goal",
    description: "Does the learner version keep the original lesson goal and scope intact?",
  },
} as const;

const SCORE_WORD = {
  1: "Poor",
  2: "Weak",
  3: "Adequate",
  4: "Good",
  5: "Excellent",
  na: "N/A",
} as const;

type H2ScaleValue = 1 | 2 | 3 | 4 | 5;
type H2MisconceptionValue = H2ScaleValue | "na";

type H2SectionDraft = {
  learner_state_suitability?: H2ScaleValue;
  scaffolding_appropriateness?: H2ScaleValue;
  challenge_calibration?: H2ScaleValue;
  misconception_support?: H2MisconceptionValue;
  objective_preservation?: H2ScaleValue;
};

type FormValues = {
  section_scores: Record<string, H2SectionDraft>;
  notes: {
    strengths: string;
    concerns: string;
    recommendation: string;
  };
};

type H2RubricFormProps = {
  detail: H2PacketDetail;
  isSaving: boolean;
  onOpenPacketBrief?: () => void;
  nextPacketHref?: string;
  onSubmit: (payload: {
    section_scores: Array<{
      section_id: string;
      learner_state_suitability: number;
      scaffolding_appropriateness: number;
      challenge_calibration: number;
      misconception_support?: number | null;
      objective_preservation: number;
    }>;
    notes?: EvaluationNoteFields | null;
  }) => Promise<void>;
};

const isValidScore = (value: unknown): value is H2ScaleValue =>
  value === 1 || value === 2 || value === 3 || value === 4 || value === 5;

const isValidMisconceptionScore = (value: unknown): value is H2MisconceptionValue =>
  value === "na" || isValidScore(value);

const isSectionStarted = (draft?: H2SectionDraft) =>
  Boolean(
    draft &&
      (draft.learner_state_suitability !== undefined ||
        draft.scaffolding_appropriateness !== undefined ||
        draft.challenge_calibration !== undefined ||
        draft.misconception_support !== undefined ||
        draft.objective_preservation !== undefined)
  );

const isSectionComplete = (draft?: H2SectionDraft) =>
  Boolean(
    draft &&
      isValidScore(draft.learner_state_suitability) &&
      isValidScore(draft.scaffolding_appropriateness) &&
      isValidScore(draft.challenge_calibration) &&
      isValidMisconceptionScore(draft.misconception_support) &&
      isValidScore(draft.objective_preservation)
  );

const notesSummary = (notes: FormValues["notes"]) => {
  const count = [notes.strengths, notes.concerns, notes.recommendation].filter((value) =>
    value.trim()
  ).length;
  if (count === 0) {
    return "Optional reading-note comments";
  }
  return `${count} comment field${count === 1 ? "" : "s"} added`;
};

const formatSavedLabel = (timestamp: string | null) => {
  if (!timestamp) {
    return "No changes saved yet";
  }

  return `Saved at ${new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp))}`;
};

const sectionStatusSummary = (draft?: H2SectionDraft) => {
  if (!draft || !isSectionStarted(draft)) {
    return "Not rated yet";
  }

  const summary = [
    isValidScore(draft.learner_state_suitability)
      ? `Fit ${SCORE_WORD[draft.learner_state_suitability]}`
      : null,
    isValidScore(draft.scaffolding_appropriateness)
      ? `Support ${SCORE_WORD[draft.scaffolding_appropriateness]}`
      : null,
    isValidScore(draft.challenge_calibration)
      ? `Challenge ${SCORE_WORD[draft.challenge_calibration]}`
      : null,
    isValidMisconceptionScore(draft.misconception_support)
      ? `Misconception ${SCORE_WORD[draft.misconception_support]}`
      : null,
    isValidScore(draft.objective_preservation)
      ? `Goal ${SCORE_WORD[draft.objective_preservation]}`
      : null,
  ].filter(Boolean);

  if (summary.length === 0) {
    return "Not rated yet";
  }
  if (!isSectionComplete(draft)) {
    return `In progress · ${summary.join(" · ")}`;
  }
  return summary.join(" · ");
};

const buildInitialSectionScores = (detail: H2PacketDetail): Record<string, H2SectionDraft> =>
  Object.fromEntries(
    detail.sections.map((section) => {
      const storedScore = detail.existing_rating?.section_scores?.[section.section_id];
      return [
        section.section_id,
        {
          learner_state_suitability: isValidScore(storedScore?.learner_state_suitability)
            ? storedScore.learner_state_suitability
            : undefined,
          scaffolding_appropriateness: isValidScore(storedScore?.scaffolding_appropriateness)
            ? storedScore.scaffolding_appropriateness
            : undefined,
          challenge_calibration: isValidScore(storedScore?.challenge_calibration)
            ? storedScore.challenge_calibration
            : undefined,
          misconception_support:
            storedScore?.misconception_support === null
              ? "na"
              : isValidScore(storedScore?.misconception_support)
              ? storedScore.misconception_support
              : undefined,
          objective_preservation: isValidScore(storedScore?.objective_preservation)
            ? storedScore.objective_preservation
            : undefined,
        },
      ];
    })
  );

const formatLearnerProfileText = (
  detail: H2PacketDetail,
  learnerTraits: ReturnType<typeof getCompactLearnerTraits>
) => {
  const summary = getLearnerSummary(detail.focal_learner);
  const traitText = learnerTraits.map((trait) => `${trait.key}: ${trait.value}`).join(" · ");

  if (!traitText) {
    return summary;
  }

  return `${summary} · ${traitText}`;
};

const WorkspacePane = ({
  title,
  description,
  headerDetail,
  children,
}: {
  title: string;
  description: string;
  headerDetail?: ReactNode;
  children: ReactNode;
}) => (
  <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-none border border-[color:var(--line)] bg-[color:var(--panel)]">
    <header className="shrink-0 border-b border-[color:var(--line)] px-4 py-3">
      <p className="text-sm font-semibold text-[color:var(--ink)]">{title}</p>
      <p className="mt-1 text-sm leading-6 text-[color:var(--muted)]">{description}</p>
      {headerDetail ? <div className="mt-3">{headerDetail}</div> : null}
    </header>
    <div className="min-h-0 p-4 min-[1200px]:overflow-y-auto">{children}</div>
  </section>
);

const RatingRail = ({
  canGoPrevious,
  children,
  isRevealed,
  nextLabel,
  onNext,
  onPrevious,
  onRateNow,
  onSkipForNow,
  sectionStatus,
  showWarning,
}: {
  canGoPrevious: boolean;
  children?: ReactNode;
  isRevealed: boolean;
  nextLabel: string;
  onNext: () => void;
  onPrevious: () => void;
  onRateNow: () => void;
  onSkipForNow: () => void;
  sectionStatus: string;
  showWarning: boolean;
}) => (
  <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-none border border-[color:var(--line)] bg-[color:var(--panel)] xl:w-[16rem] xl:shrink-0">
    <header className="shrink-0 border-b border-[color:var(--line)] px-4 py-3">
      <p className="text-sm font-semibold text-[color:var(--ink)]">Section rating</p>
      <p className="mt-1 text-sm leading-6 text-[color:var(--muted)]">
        {isRevealed
          ? "Score this section while both versions stay in view."
          : "Read both versions first, then reveal the section rating controls."}
      </p>
      <p className="mt-2 text-xs font-medium text-[color:var(--accent-deep)]">{sectionStatus}</p>
    </header>

    <div className="min-h-0 flex-1 p-4 min-[1200px]:overflow-y-auto">
      {isRevealed ? (
        <div className="space-y-3">{children}</div>
      ) : (
        <div className="space-y-3 rounded-none border border-dashed border-[color:var(--line)] bg-white px-4 py-4">
          <p className="text-sm leading-6 text-[color:var(--muted)]">
            Keep the standard and learner versions in view, then open the scoring controls when
            you are ready to judge this section.
          </p>
          <Button onClick={onRateNow} size="sm" type="button">
            Rate this section
          </Button>
        </div>
      )}
    </div>

    <div className="shrink-0 border-t border-[color:var(--line)] bg-(--surface) px-4 py-4">
      {showWarning ? (
        <div className="mb-4 rounded-none border border-[color:var(--line)] bg-[color:var(--panel)] px-4 py-3">
          <p className="text-sm leading-6 text-[color:var(--muted)]">
            This section is not fully rated yet. Rate it now or skip it and return before the
            final save.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={onRateNow} size="sm" type="button">
              Rate now
            </Button>
            <Button onClick={onSkipForNow} size="sm" type="button" variant="outline">
              Skip for now
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          disabled={!canGoPrevious}
          onClick={onPrevious}
          size="sm"
          type="button"
          variant="outline"
        >
          Previous
        </Button>
        <Button onClick={onNext} size="sm" type="button">
          {nextLabel}
        </Button>
      </div>
    </div>
  </section>
);

/** Renders the H2 packet workspace as a guided section-by-section comparison flow. */
export function H2RubricForm({
  detail,
  isSaving,
  onOpenPacketBrief,
  nextPacketHref,
  onSubmit,
}: H2RubricFormProps) {
  const router = useRouter();
  const initialSectionScores = useMemo(() => buildInitialSectionScores(detail), [detail]);
  const learnerTraits = useMemo(
    () => getCompactLearnerTraits(detail.focal_learner.preferences),
    [detail.focal_learner.preferences]
  );
  const initialIndex = useMemo(() => {
    const firstIncomplete = detail.sections.findIndex(
      (section) => !isSectionComplete(initialSectionScores[section.section_id])
    );
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  }, [detail.sections, initialSectionScores]);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [revealedSections, setRevealedSections] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      detail.sections.map((section) => [
        section.section_id,
        isSectionStarted(initialSectionScores[section.section_id]),
      ])
    )
  );
  const [navigationWarningFor, setNavigationWarningFor] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    detail.existing_rating?.submitted_at ?? detail.existing_rating?.updated_at ?? null
  );
  const [hasSavedRating, setHasSavedRating] = useState(Boolean(detail.existing_rating));

  const form = useForm<FormValues>({
    mode: "onChange",
    defaultValues: {
      section_scores: initialSectionScores,
      notes: {
        strengths: String(detail.existing_rating?.notes?.strengths ?? ""),
        concerns: String(detail.existing_rating?.notes?.concerns ?? ""),
        recommendation: String(detail.existing_rating?.notes?.recommendation ?? ""),
      },
    },
  });

  const sectionScores = useWatch({
    control: form.control,
    name: "section_scores",
  });
  const notes = useWatch({
    control: form.control,
    name: "notes",
  });

  const isFinalStep = activeIndex >= detail.sections.length;
  const activeSection = isFinalStep ? null : detail.sections[activeIndex];
  const activeDraft = activeSection ? sectionScores?.[activeSection.section_id] : undefined;
  const learnerProfileText = formatLearnerProfileText(detail, learnerTraits);
  const activeObjectiveId = activeSection?.lesson_objective_id ?? null;
  const activeObjectiveText =
    detail.objectives.find(
      (objective) => objective.lesson_objective_id === activeObjectiveId
    )?.objective_text ?? activeSection?.objective_text ?? "Objective unavailable";
  const activeObjectiveMisconception =
    detail.focal_learner.objective_states?.find(
      (state) => state.lesson_objective_id === activeObjectiveId
    )?.misconception_description ?? null;
  const activeSectionTitle = activeSection?.title ?? "Current section";
  const masteredSection = detail.focal_learner.mastered_sections[0]
    ? formatMasteredSection(detail.focal_learner.mastered_sections[0])
    : null;
  const ratedCount = detail.sections.filter((section) =>
    isSectionComplete(sectionScores?.[section.section_id])
  ).length;
  const missingSections = detail.sections.filter(
    (section) => !isSectionComplete(sectionScores?.[section.section_id])
  );
  const canFinalize = missingSections.length === 0;
  const canSave = canFinalize;
  const hasUnsavedChanges = form.formState.isDirty;
  const showSaveAction = !hasSavedRating || hasUnsavedChanges;
  const showNextAction = Boolean(nextPacketHref && hasSavedRating && !hasUnsavedChanges);
  const nextActionLabel = hasUnsavedChanges ? "Save and open next revision note" : "Open next revision note";
  const statusMessage = !canSave
    ? "Finish every section score before saving"
    : showNextAction && !showSaveAction
    ? "This rating is saved. Open the next revision note when you are ready."
    : hasUnsavedChanges
    ? "Unsaved changes"
    : formatSavedLabel(lastSavedAt);

  const revealSection = (sectionId: string) => {
    setNavigationWarningFor(null);
    setRevealedSections((current) => ({
      ...current,
      [sectionId]: true,
    }));
  };

  const goToStep = (nextIndex: number) => {
    setNavigationWarningFor(null);
    setActiveIndex(nextIndex);
  };

  const handleNext = () => {
    if (!activeSection) {
      return;
    }
    if (!isSectionComplete(sectionScores?.[activeSection.section_id])) {
      setNavigationWarningFor(activeSection.section_id);
      return;
    }
    goToStep(Math.min(detail.sections.length, activeIndex + 1));
  };

  const saveValues = async (values: FormValues, navigateToNext: boolean) => {
    if (!canSave) {
      return;
    }

    await onSubmit({
      section_scores: detail.sections.map((section) => {
        const draft = values.section_scores[section.section_id];
        return {
          section_id: section.section_id,
          learner_state_suitability: Number(draft.learner_state_suitability),
          scaffolding_appropriateness: Number(draft.scaffolding_appropriateness),
          challenge_calibration: Number(draft.challenge_calibration),
          misconception_support:
            draft.misconception_support === "na"
              ? null
              : Number(draft.misconception_support),
          objective_preservation: Number(draft.objective_preservation),
        };
      }),
      notes: values.notes,
    });

    const savedAt = new Date().toISOString();
    setLastSavedAt(savedAt);
    setHasSavedRating(true);
    form.reset(values);
    if (navigateToNext && nextPacketHref) {
      router.push(nextPacketHref);
    }
  };

  return (
    <form
      className="flex min-h-0 flex-col gap-4 px-4 py-4 min-[1200px]:h-full min-[1200px]:overflow-hidden min-[1200px]:px-6"
      onSubmit={form.handleSubmit(async (values) => {
        await saveValues(values, true);
      })}
    >
      {isFinalStep ? (
        <>
          <section className="shrink-0 rounded-none border border-[color:var(--line)] bg-white px-5 py-4">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-medium text-[color:var(--muted)]">Finalize this revision note</p>
                <h1 className="text-2xl font-semibold text-[color:var(--ink)]">
                  Finish the learner comparison
                </h1>
                <p className="text-sm leading-6 text-[color:var(--muted)]">
                  Review any missing sections, then save the revision note.
                </p>
              </div>
              <div className="rounded-none border border-[color:var(--line)] bg-[color:var(--panel)] px-4 py-3 xl:w-[22rem] xl:shrink-0">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
                  Completion
                </p>
                <p className="mt-2 text-base font-semibold text-[color:var(--ink)]">
                  {ratedCount} of {detail.sections.length} sections rated
                </p>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  {canFinalize
                    ? "All section comparisons are complete."
                    : "You need to finish every section before saving."}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-none border border-[color:var(--line)] bg-white p-4 min-[1200px]:flex-1 min-[1200px]:min-h-0 min-[1200px]:overflow-hidden">
            <div className="flex flex-col gap-4 min-[1200px]:h-full min-[1200px]:min-h-0 min-[1200px]:flex-row">
              <div className="min-h-0 min-w-0 flex-1 rounded-none border border-[color:var(--line)] bg-[color:var(--panel)] p-4 min-[1200px]:overflow-y-auto">
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-[color:var(--ink)]">Section checklist</p>
                  {detail.sections.map((section, index) => {
                    const complete = isSectionComplete(sectionScores?.[section.section_id]);
                    return (
                      <button
                        key={section.section_id}
                        className="flex w-full items-center justify-between rounded-none border border-[color:var(--line)] bg-white px-4 py-3 text-left transition hover:border-[color:var(--accent)]"
                        onClick={() => goToStep(index)}
                        type="button"
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-[color:var(--ink)]">
                            {section.title ?? `Section ${index + 1}`}
                          </p>
                          <p className="text-sm text-[color:var(--muted)]">
                            {section.objective_text ?? "Objective not available"}
                          </p>
                        </div>
                        <span
                          className={`rounded-none px-3 py-1 text-xs font-semibold ${
                            complete
                              ? "bg-[color:var(--accent-soft)] text-[color:var(--accent-deep)]"
                              : "bg-white text-[color:var(--muted)]"
                          }`}
                        >
                          {complete ? "Rated" : "Needs rating"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="min-h-0 shrink-0 rounded-none border border-[color:var(--line)] bg-[color:var(--panel)] p-4 min-[1200px]:w-[22rem] min-[1200px]:overflow-y-auto">
                <div className="space-y-6">
                  <EvaluationDisclosure
                    defaultOpen={false}
                    summary={notesSummary(
                      notes ?? {
                        strengths: "",
                        concerns: "",
                        recommendation: "",
                      }
                    )}
                    title="Add comments"
                  >
                    <div className="space-y-3">
                      <textarea
                        className="min-h-24 w-full rounded-none border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                        placeholder="Strengths"
                        {...form.register("notes.strengths")}
                      />
                      <textarea
                        className="min-h-24 w-full rounded-none border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                        placeholder="Concerns"
                        {...form.register("notes.concerns")}
                      />
                      <textarea
                        className="min-h-24 w-full rounded-none border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
                        placeholder="Recommendation"
                        {...form.register("notes.recommendation")}
                      />
                    </div>
                  </EvaluationDisclosure>

                  {!canFinalize ? (
                    <div className="rounded-none border border-[color:var(--line)] bg-white px-4 py-3 text-sm text-[color:var(--muted)]">
                      Finish these sections before saving:{" "}
                      {missingSections
                        .map((section) => section.title ?? section.objective_text ?? section.section_id)
                        .join(", ")}
                    </div>
                  ) : null}

                  <div className="space-y-3 border-t border-[color:var(--line)] pt-4">
                    <p className="text-sm text-[color:var(--muted)]">{statusMessage}</p>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {showSaveAction ? (
                        <Button disabled={!canSave} isLoading={isSaving} size="sm" type="submit">
                          {nextPacketHref ? "Save & open next revision note" : "Save rating"}
                        </Button>
                      ) : null}
                      {showNextAction ? (
                        <Button
                          disabled={!canSave}
                          isLoading={isSaving}
                          onClick={form.handleSubmit(async (values) => {
                            await saveValues(values, true);
                          })}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          {nextActionLabel}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : activeSection ? (
        <>
          <H2PacketHeader
            activeIndex={activeIndex}
            activeObjectiveText={activeObjectiveText}
            activeObjectiveMisconception={activeObjectiveMisconception}
            activeSectionTitle={activeSectionTitle}
            learnerSummary={getLearnerSummary(detail.focal_learner)}
            learnerTraits={learnerTraits}
            lessonSubtitle={detail.lesson_subtitle}
            lessonTitle={detail.lesson_title}
            masteredSection={masteredSection}
            objectiveCount={detail.objectives.length}
            sectionStatus={sectionStatusSummary(activeDraft)}
            onOpenPacketBrief={onOpenPacketBrief}
            sectionCount={detail.sections.length}
          />

          <section className="rounded-none border border-[color:var(--line)] bg-white p-3 min-[1200px]:flex-1 min-[1200px]:min-h-0 min-[1200px]:overflow-hidden">
            <div className="flex h-full min-h-0 flex-col gap-3 xl:flex-row">
              <div className="min-h-0 min-w-0 xl:h-full xl:flex-1">
                <WorkspacePane
                  description="The standard note section with no learner-specific tailoring."
                  title="Standard section"
                >
                  <ReviewPackStepCard step={activeSection.base_step} tone="base" />
                </WorkspacePane>
              </div>

              <div className="min-h-0 min-w-0 xl:h-full xl:flex-1">
                <WorkspacePane
                  description="The learner-specific section prepared for this learner profile."
                  headerDetail={
                    <div className="rounded-none border border-[color:var(--line)] bg-white px-3 py-3">
                      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                        Learner context in view
                      </p>
                      <p className="mt-2 text-sm font-semibold text-[color:var(--ink)]">
                        {learnerProfileText}
                      </p>
                    </div>
                  }
                  title="Learner version"
                >
                  {activeSection.candidate_missing || !activeSection.candidate_step ? (
                    <div className="rounded-none border border-dashed border-[color:var(--danger)] bg-[color:var(--danger-tint)] p-4">
                      <p className="text-sm font-semibold text-[color:var(--danger)]">
                        Personalised section missing
                      </p>
                      <p className="mt-1 text-sm text-[color:var(--ink)]">
                        The personalised pack produced no section for this objective. Penalise
                        objective preservation accordingly.
                      </p>
                    </div>
                  ) : (
                    <ReviewPackStepCard step={activeSection.candidate_step} tone="candidate" />
                  )}
                </WorkspacePane>
              </div>

              <RatingRail
                canGoPrevious={activeIndex > 0}
                isRevealed={Boolean(revealedSections[activeSection.section_id])}
                nextLabel={
                  activeIndex === detail.sections.length - 1
                    ? "Finalize rating"
                    : "Next section"
                }
                onNext={handleNext}
                onPrevious={() => goToStep(Math.max(0, activeIndex - 1))}
                onRateNow={() => revealSection(activeSection.section_id)}
                onSkipForNow={() =>
                  goToStep(Math.min(detail.sections.length, activeIndex + 1))
                }
                sectionStatus={sectionStatusSummary(activeDraft)}
                showWarning={navigationWarningFor === activeSection.section_id}
              >
                <Controller
                  control={form.control}
                  name={`section_scores.${activeSection.section_id}.learner_state_suitability` as const}
                  render={({ field }) => (
                    <CompactScoreField
                      description={H2_FIELD_COPY.learner_state_suitability.description}
                      label={H2_FIELD_COPY.learner_state_suitability.label}
                      onChange={(nextValue) => field.onChange(nextValue as H2ScaleValue)}
                      options={H2_SCORE_OPTIONS}
                      value={field.value}
                    />
                  )}
                />

                <Controller
                  control={form.control}
                  name={`section_scores.${activeSection.section_id}.scaffolding_appropriateness` as const}
                  render={({ field }) => (
                    <CompactScoreField
                      description={H2_FIELD_COPY.scaffolding_appropriateness.description}
                      label={H2_FIELD_COPY.scaffolding_appropriateness.label}
                      onChange={(nextValue) => field.onChange(nextValue as H2ScaleValue)}
                      options={H2_SCORE_OPTIONS}
                      value={field.value}
                    />
                  )}
                />

                <Controller
                  control={form.control}
                  name={`section_scores.${activeSection.section_id}.challenge_calibration` as const}
                  render={({ field }) => (
                    <CompactScoreField
                      description={H2_FIELD_COPY.challenge_calibration.description}
                      label={H2_FIELD_COPY.challenge_calibration.label}
                      onChange={(nextValue) => field.onChange(nextValue as H2ScaleValue)}
                      options={H2_SCORE_OPTIONS}
                      value={field.value}
                    />
                  )}
                />

                <Controller
                  control={form.control}
                  name={`section_scores.${activeSection.section_id}.misconception_support` as const}
                  render={({ field }) => (
                    <CompactScoreField
                      description={H2_FIELD_COPY.misconception_support.description}
                      label={H2_FIELD_COPY.misconception_support.label}
                      onChange={(nextValue) =>
                        field.onChange(
                          nextValue === "na" ? "na" : (Number(nextValue) as H2ScaleValue)
                        )
                      }
                      options={H2_MISCONCEPTION_OPTIONS}
                      value={field.value}
                    />
                  )}
                />

                <Controller
                  control={form.control}
                  name={`section_scores.${activeSection.section_id}.objective_preservation` as const}
                  render={({ field }) => (
                    <CompactScoreField
                      description={H2_FIELD_COPY.objective_preservation.description}
                      label={H2_FIELD_COPY.objective_preservation.label}
                      onChange={(nextValue) => field.onChange(nextValue as H2ScaleValue)}
                      options={H2_SCORE_OPTIONS}
                      value={field.value}
                    />
                  )}
                />
              </RatingRail>
            </div>
          </section>
        </>
      ) : null}
    </form>
  );
}
