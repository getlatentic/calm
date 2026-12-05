import type { LessonManifest, SupportKind } from "@calm/attention";
import type { ReviewNoteSection } from "@calm/react";

import { type RefObject, useMemo } from "react";

import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";

import { type AttentionAgentHandle, useAttentionAgent } from "@/shared/hooks/attention/useAttentionAgent";
import { noteToManifest } from "@/shared/lib/attention/noteLesson";

/** All guests on one browser share what the agent learns, since a guest has no account. */
const GUEST_LEARNER = "guest";

/** Supports carried out in the note itself, which the learner says they have finished. */
const IN_NOTE: ReadonlySet<SupportKind> = new Set(["worked_example", "reread_section", "practice", "hint"]);

/** A support the learner chose that is carried out in the note: where, and whether they have finished it. */
export type StrategyInNote = {
  finished: boolean;
  label: string;
  sectionId: string;
  support: SupportKind;
};

type Options = {
  neutral: readonly RefObject<HTMLElement | null>[];
  onGoToSection: (index: number) => void;
  pane: RefObject<HTMLElement | null>;
  planVersionId: string;
  section: number;
  sessionId: string;
  steps: ReviewNoteSection[];
  title: string;
};

/** The support the latest check-in sent the learner to in the note, until a new check-in begins. */
export function strategyInNote(
  latest: CheckinRecord | undefined,
  manifest: LessonManifest,
  reflecting: boolean,
): null | StrategyInNote {
  if (latest?.outcome.kind !== "chose" || !IN_NOTE.has(latest.outcome.support)) {
    return null;
  }
  const { actionId, support, helped } = latest.outcome;
  const action = manifest.actions.find((a) => a.id === actionId);
  if (action?.sectionId === undefined) {
    return null;
  }
  return { support, sectionId: action.sectionId, label: action.label, finished: reflecting || helped !== null };
}

/**
 * The attention agent for one self-study note, with what the page draws from it: the check-ins,
 * the strategy under way in the note, and where gaze left the note when a check-in began.
 */
export function useReadingCompanion({
  sessionId,
  planVersionId,
  title,
  steps,
  pane,
  neutral,
  section,
  onGoToSection,
}: Options) {
  const manifest = useMemo(
    () => noteToManifest({ artefact_id: sessionId, plan_version_id: planVersionId, subtopic: title, steps }),
    [sessionId, planVersionId, title, steps],
  );
  const agent: AttentionAgentHandle = useAttentionAgent({
    manifest,
    learnerKey: GUEST_LEARNER,
    content: pane,
    neutral,
    currentSectionId: steps.at(section)?.step_id ?? steps.at(0)?.step_id ?? "",
    onGoToSection: (stepId) => {
      const index = steps.findIndex((step) => step.step_id === stepId);
      if (index >= 0) {
        onGoToSection(index);
      }
    },
  });
  const { state, openCheckin, checkins } = agent;
  const latest = openCheckin === null ? checkins.at(-1) : undefined;
  return {
    agent,
    manifest,
    strategy: strategyInNote(latest, manifest, state.overlay?.kind === "reflection"),
    /** The section on screen when gaze brought the open check-in, shown as where the learner was. */
    lastRead: openCheckin?.start === "gaze" ? openCheckin.sectionId : null,
  };
}
