import { useState } from "react";

import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { usePendingPacks } from "@/features/pack-review/hooks/usePendingPacks";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { useLessonReviews } from "@/features/teaching-workspace/hooks/useLessonReviews";
import { useWorkspaceLessons } from "@/features/teaching-workspace/hooks/useWorkspaceLessons";

import { landingHeading, landingSubtitle } from "../lib/landingText";
import {
  lessonToStart,
  type LessonToStart,
  type LessonWaiting,
  longestWaiting,
  nothingPlanned,
  termsOf,
  type WeekRow,
  weekRows,
} from "../lib/weeks";

export type ClassLandingView =
  | {
      goToThisWeek: () => void;
      hasThisWeek: boolean;
      heading: string;
      isOpen: (week: WeekRow) => boolean;
      kind: "ready";
      nothingPlanned: boolean;
      openTermId: string;
      packsToReview: number;
      schemeFailed: boolean;
      schemeLoading: boolean;
      subtitle: string;
      switchTerm: (term: TeachingWorkspace) => void;
      terms: TeachingWorkspace[];
      toggle: (week: WeekRow) => void;
      toStart: LessonToStart | null;
      waitingMost: LessonWaiting | null;
      weeks: WeekRow[];
    }
  | { kind: "loading" }
  | { kind: "no-class" };

/** The week the teacher chose to open or close; before they choose, this week is open. */
function useOpenWeek(thisWeek: undefined | WeekRow) {
  const [chosenWeek, setChosenWeek] = useState<null | string | undefined>(undefined);
  const openWeek = chosenWeek === undefined ? (thisWeek?.id ?? null) : chosenWeek;
  return {
    isOpen: (week: WeekRow) => openWeek === week.id,
    toggle: (week: WeekRow) => setChosenWeek(openWeek === week.id ? null : week.id),
    goToThisWeek: () => {
      if (!thisWeek) {
        return;
      }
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

  if (isLoading) {
    return { kind: "loading" };
  }
  if (!currentWorkspace) {
    return { kind: "no-class" };
  }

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
    toStart: waitingMost
      ? null
      : lessonToStart(weeks, new Set(lessons.todo.map((lesson) => lesson.lesson_period_id)), reviews),
    schemeFailed: scheme.isError,
    schemeLoading: scheme.isLoading,
    weeks,
    isOpen: openWeek.isOpen,
    toggle: openWeek.toggle,
    packsToReview: packs.packs.length,
  };
}
