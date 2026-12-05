type MadeByVersion = ReadonlyMap<string, number> | undefined;
type Pending = readonly { plan_version_id: string }[] | undefined;
type StudyResults = { imported: boolean; learners: readonly unknown[] } | undefined;

/** The notes the learners have for a plan version: every one made, and the ones awaiting review among them. */
export function noteCounts(
  madeByVersion: MadeByVersion,
  pending: Pending,
  planVersionId: string | null,
): { made: number; awaiting: number } {
  if (planVersionId === null) return { made: 0, awaiting: 0 };
  return {
    made: madeByVersion?.get(planVersionId) ?? 0,
    awaiting: (pending ?? []).filter((note) => note.plan_version_id === planVersionId).length,
  };
}

/** How many learners' results were imported for the lesson; none when nothing was imported. */
export function importedLearnerCount(results: StudyResults): number {
  return results?.imported ? results.learners.length : 0;
}
