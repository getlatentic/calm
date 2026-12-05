/** Which part of the on-behalf page is drawn while the class and its classwork load. */
export type EntryStage = "failed" | "loading" | "ready";

export function resolveEntryStage(input: {
  contextFailed: boolean;
  contextLoaded: boolean;
  loading: boolean;
}): EntryStage {
  if (input.loading) {
    return "loading";
  }
  if (input.contextFailed || !input.contextLoaded) {
    return "failed";
  }
  return "ready";
}

/** What follows the student picker: the entry form, the note that everyone is recorded, or nothing. */
export type EntryFollowUp = "allRecorded" | "form" | "nothing";

export function resolveEntryFollowUp(input: {
  availableCount: number;
  hasSelected: boolean;
  learnerCount: number;
}): EntryFollowUp {
  if (input.hasSelected) {
    return "form";
  }
  if (input.availableCount === 0 && input.learnerCount > 0) {
    return "allRecorded";
  }
  return "nothing";
}
