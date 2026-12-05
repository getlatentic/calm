export type StudentNotes = { awaiting: number; made: number };
export type AssessmentState = { ready: boolean; sent: boolean };

type AssessmentRow = { has_assessment: boolean; plan_version_id: string; released: boolean };

/** How many of a lesson's student notes are made, and how many still wait on the teacher. */
export function studentNotesFor(
  planVersionId: null | string,
  made: ReadonlyMap<string, number> | undefined,
  pending: readonly { plan_version_id: string }[],
): StudentNotes {
  if (planVersionId == null) {
    return { made: 0, awaiting: 0 };
  }
  return {
    made: made?.get(planVersionId) ?? 0,
    awaiting: pending.filter((note) => note.plan_version_id === planVersionId).length,
  };
}

/** Whether a lesson's assessment is made and whether it has been sent to the class. */
export function assessmentFor(planVersionId: null | string, rows: readonly AssessmentRow[]): AssessmentState {
  const row = rows.find((candidate) => candidate.plan_version_id === planVersionId);
  return { ready: Boolean(row?.has_assessment), sent: Boolean(row?.released) };
}
