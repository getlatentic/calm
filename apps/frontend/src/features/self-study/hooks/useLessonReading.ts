import { type RefObject, useMemo, useState } from "react";

import type { StudySession } from "@/features/self-study/api/selfStudy";
import type { AttentionAgentHandle } from "@/shared/hooks/attention/useAttentionAgent";

import { useNoteQuestions } from "@/features/self-study/components/NoteQuestions";
import {
  firstSlideOf,
  lessonSlides,
} from "@/features/self-study/services/lessonSlides";
import {
  tourStep,
  type TourStep,
} from "@/features/self-study/services/tourStep";

import { useReadingCompanion } from "./useReadingCompanion";
import { useReadingEntrance } from "./useReadingEntrance";
import { useReadingPlace } from "./useReadingPlace";
import { useSessionDataToggle } from "./useSessionDataToggle";

/** The boxes the reading screen owns: its root, scroll pane, chat panel and session-data panel. */
export type ReadingBoxes = {
  chat: RefObject<HTMLElement | null>;
  data: RefObject<HTMLElement | null>;
  pane: RefObject<HTMLDivElement | null>;
  view: RefObject<HTMLDivElement | null>;
}

/** The slide shown, and the moves between slides and sections. */
function useSlides(session: StudySession, pane: RefObject<HTMLDivElement | null>) {
  const slides = useMemo(() => lessonSlides(session.steps), [session.steps]);
  const [slide, setSlide] = useState(0);
  const section = slides[slide]?.sectionIndex ?? 0;
  const showSlide = (index: number) => {
    setSlide(index);
    pane.current?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goTo = (sectionIndex: number) =>
    showSlide(firstSlideOf(slides, sectionIndex));
  return { slides, slide, section, showSlide, goTo };
}

function isWaiting(state: AttentionAgentHandle["state"]): boolean {
  return state.phase === "active" && state.overlay !== null && state.overlay.kind !== "review";
}

function useSectionIds(session: StudySession) {
  return useMemo(() => session.steps.map((step) => step.step_id), [session.steps]);
}

/** Which dialogs and panels are open, and which tour tips were put away. */
function useReadingPanels() {
  const [choosing, setChoosing] = useState(false);
  const [without, setWithout] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [dismissed, setDismissed] = useState<ReadonlySet<TourStep>>(new Set());
  const dismiss = (step: TourStep) =>
    setDismissed(new Set([...dismissed, step]));
  return { choosing, setChoosing, without, setWithout, chatOpen, setChatOpen, dismissed, dismiss };
}

/**
 * Studying one lesson: the slide shown, the focus-support agent and its check-ins, which dialogs
 * and panels are open, and the guided-tour tip to show.
 */
export function useLessonReading(
  session: StudySession,
  guided: boolean,
  boxes: ReadingBoxes,
) {
  const { view, pane, chat, data } = boxes;
  const neutral = useMemo(() => [chat, data], [chat, data]);
  const nav = useSlides(session, pane);
  const { section, goTo } = nav;
  const questions = useNoteQuestions(session.session_id);
  const sectionIds = useSectionIds(session);
  const { agent, manifest, strategy, lastRead } = useReadingCompanion({
    sessionId: session.session_id,
    planVersionId: session.plan_version_id,
    title: session.title,
    steps: session.steps,
    pane,
    neutral,
    section,
    onGoToSection: goTo,
  });
  const { session: helper, state, checkins, openCheckin } = agent;
  const panels = useReadingPanels();
  // Started once focus support is set up or under way, or the learner chose to study without it.
  const started = state.phase !== "idle" || panels.without;
  useReadingEntrance(view, session.session_id, started);
  useReadingPlace(session.session_id, section, started);
  const sessionData = useSessionDataToggle(checkins.length);
  const latest = checkins.at(-1);
  const tip = tourStep(state, { guided, dismissed: panels.dismissed, chatOpen: panels.chatOpen });

  return {
    ...nav,
    ...panels,
    questions,
    sectionIds,
    agent,
    helper,
    state,
    checkins,
    openCheckin,
    manifest,
    strategy,
    lastRead,
    started,
    sessionData,
    current: session.steps.at(section),
    stepStart: openCheckin?.start ?? latest?.start ?? "scheduled",
    waiting: isWaiting(state),
    tip,
  };
}
