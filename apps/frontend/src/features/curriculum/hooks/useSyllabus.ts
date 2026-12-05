import { useState } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { nonEmpty } from "@/shared/lib/nonEmpty";

import { openWeek, planBySession, type WeekChoice } from "../lib/syllabusView";
import { useCoursePlanStatuses } from "./useCoursePlanStatuses";
import { type SchemeOfWork, useSchemeOfWork } from "./useSchemeOfWork";

export type SyllabusView =
  | {
      isOpen: (weekNumber: number) => boolean;
      kind: "weeks";
      planOf: (sessionId: string) => string | undefined;
      term: string;
      toggle: (weekNumber: number) => void;
      weeks: SchemeOfWork[];
    }
  | { kind: "empty" }
  | { kind: "loading" };

/**
 * The syllabus of a class and subject for the browser to draw. Until the person opens or closes a
 * week for the selected lesson, the week of that lesson is open, and week 1 when none is selected.
 */
export function useSyllabus(tcsId: string | undefined, selectedSessionId: string | undefined): SyllabusView {
  const { currentWorkspace, teacherId } = useTeachingWorkspace();
  const { data: scheme, isLoading } = useSchemeOfWork(nonEmpty(tcsId) ?? currentWorkspace?.term_class_subject_id);
  const { data: plans } = useCoursePlanStatuses({
    term: scheme?.term,
    teacherId: nonEmpty(teacherId),
  });
  const [choice, setChoice] = useState<null | WeekChoice>(null);

  if (isLoading) {
    return { kind: "loading" };
  }
  if (!scheme || scheme.weeks.length === 0) {
    return { kind: "empty" };
  }

  const plan = planBySession(plans);
  const open = openWeek(scheme.weeks, selectedSessionId, choice);
  return {
    kind: "weeks",
    term: scheme.term,
    weeks: scheme.weeks,
    planOf: (sessionId) => plan.get(sessionId),
    isOpen: (weekNumber) => open === weekNumber,
    toggle: (weekNumber) => setChoice({ session: selectedSessionId, week: open === weekNumber ? null : weekNumber }),
  };
}
