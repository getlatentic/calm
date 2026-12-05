/** Which part of the on-behalf page is drawn while the class and its classwork load. */
export type EntryStage = "loading" | "failed" | "ready";

export function resolveEntryStage(input: { loading: boolean; contextLoaded: boolean; contextFailed: boolean }): EntryStage {
  if (input.loading) return "loading";
  if (input.contextFailed || !input.contextLoaded) return "failed";
  return "ready";
}

/** What follows the student picker: the entry form, the note that everyone is recorded, or nothing. */
export type EntryFollowUp = "form" | "allRecorded" | "nothing";

export function resolveEntryFollowUp(input: { hasSelected: boolean; availableCount: number; learnerCount: number }): EntryFollowUp {
  if (input.hasSelected) return "form";
  if (input.availableCount === 0 && input.learnerCount > 0) return "allRecorded";
  return "nothing";
}
