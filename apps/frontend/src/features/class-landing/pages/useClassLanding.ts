import { useState } from "react";

import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { usePendingPacks } from "@/features/pack-review/hooks/usePendingPacks";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { useLessonReviews } from "@/features/teaching-workspace/hooks/useLessonReviews";
import { useWorkspaceLessons } from "@/features/teaching-workspace/hooks/useWorkspaceLessons";
import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { landingHeading, landingSubtitle } from "../lib/landingText";
import {
  lessonToStart,
  longestWaiting,
  nothingPlanned,
  termsOf,
  weekRows,
  type LessonToStart,
  type LessonWaiting,
  type WeekRow,
} from "../lib/weeks";

export type ClassLandingView =
  | { kind: "loading" }
  | { kind: "no-class" }
  | {
      kind: "ready";
      heading: string;
      subtitle: string;
      terms: TeachingWorkspace[];
      openTermId: string;
      switchTerm: (term: TeachingWorkspace) => void;
      hasThisWeek: boolean;
      goToThisWeek: () => void;
      nothingPlanned: boolean;
      waitingMost: LessonWaiting | null;
      toStart: LessonToStart | null;
      schemeFailed: boolean;
      schemeLoading: boolean;
      weeks: WeekRow[];
      isOpen: (week: WeekRow) => boolean;
      toggle: (week: WeekRow) => void;
      packsToReview: number;
    };

/** The week the teacher chose to open or close; before they choose, this week is open. */
function useOpenWeek(thisWeek: WeekRow | undefined) {
  const [chosenWeek, setChosenWeek] = useState<string | null | undefined>(undefined);
  const openWeek = chosenWeek === undefined ? (thisWeek?.id ?? null) : chosenWeek;
  return {
    isOpen: (week: WeekRow) => openWeek === week.id,
    toggle: (week: WeekRow) => setChosenWeek(openWeek === week.id ? null : week.id),
    goToThisWeek: () => {
      if (!thisWeek) return;
      setChosenWeek(thisWeek.id);
      document.getElementById(`week-${thisWeek.id}`)?.scrollIntoView({ block: "center" });
    },
  };
}

/** What the class landing shows: its weeks and lessons, and what waits for the teacher. */
export function useClassLanding(): ClassLandingView {
  const { workspaces, currentWorkspace, setWorkspace, isLoading } = useTeachingWorkspace();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  const lessons = useWorkspaceLessons(currentWorkspace?.id ?? null);
  const { reviews } = useLessonReviews(currentWorkspace?.id ?? null);
  const packs = usePendingPacks();
  const weeks = weekRows(scheme.data, reviews);
  const thisWeek = weeks.find((week) => week.current);
  const openWeek = useOpenWeek(thisWeek);

  if (isLoading) return { kind: "loading" };
  if (!currentWorkspace) return { kind: "no-class" };

  const waitingMost = longestWaiting(weeks, reviews, new Date());
  return {
    kind: "ready",
    heading: landingHeading(currentWorkspace),
    subtitle: landingSubtitle(currentWorkspace, scheme.data?.current_week_number, weeks.length),
    terms: termsOf(workspaces, currentWorkspace),
    openTermId: currentWorkspace.id,
    switchTerm: setWorkspace,
    hasThisWeek: thisWeek !== undefined,
    goToThisWeek: openWeek.goToThisWeek,
    nothingPlanned: nothingPlanned(lessons.lessons.length, lessons.todo.length),
    waitingMost,
    toStart: waitingMost ? null : lessonToStart(weeks, new Set(lessons.todo.map((lesson) => lesson.lesson_period_id)), reviews),
    schemeFailed: scheme.isError,
    schemeLoading: scheme.isLoading,
    weeks,
    isOpen: openWeek.isOpen,
    toggle: openWeek.toggle,
    packsToReview: packs.packs.length,
  };
}
