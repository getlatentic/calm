import { useState } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import { openWeek, planBySession, type WeekChoice } from "../lib/syllabusView";
import { useCoursePlanStatuses } from "./useCoursePlanStatuses";
import { type SchemeOfWork, useSchemeOfWork } from "./useSchemeOfWork";

export type SyllabusView =
  | { kind: "loading" }
  | { kind: "empty" }
  | {
      kind: "weeks";
      term: string;
      weeks: SchemeOfWork[];
      planOf: (sessionId: string) => string | undefined;
      isOpen: (weekNumber: number) => boolean;
      toggle: (weekNumber: number) => void;
    };

/**
 * The syllabus of a class and subject for the browser to draw. Until the person opens or closes a
 * week for the selected lesson, the week of that lesson is open, and week 1 when none is selected.
 */
export function useSyllabus(
  tcsId: string | undefined,
  selectedSessionId: string | undefined
): SyllabusView {
  const { currentWorkspace, teacherId } = useTeachingWorkspace();
  const { data: scheme, isLoading } = useSchemeOfWork(tcsId || currentWorkspace?.term_class_subject_id);
  const { data: plans } = useCoursePlanStatuses({
    term: scheme?.term,
    teacherId: teacherId || undefined,
  });
  const [choice, setChoice] = useState<WeekChoice | null>(null);

  if (isLoading) return { kind: "loading" };
  if (!scheme || scheme.weeks.length === 0) return { kind: "empty" };

  const plan = planBySession(plans);
  const open = openWeek(scheme.weeks, selectedSessionId, choice);
  return {
    kind: "weeks",
    term: scheme.term,
    weeks: scheme.weeks,
    planOf: (sessionId) => plan.get(sessionId),
    isOpen: (weekNumber) => open === weekNumber,
    toggle: (weekNumber) =>
      setChoice({ session: selectedSessionId, week: open === weekNumber ? null : weekNumber }),
  };
}
