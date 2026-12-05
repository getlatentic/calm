type CommentFields = {
  strengths?: string;
  concerns?: string;
  recommendation?: string;
};

export type SaveFooter = {
  saveLabel: string;
  showSave: boolean;
  showNext: boolean;
  status: string;
};

export type SaveFooterFacts = {
  canSave: boolean;
  blockedMessage: string;
  hasSavedRating: boolean;
  hasUnsavedChanges: boolean;
  hasNextPacket: boolean;
  lastSavedAt: string | null;
};

export const commentSummary = (notes: CommentFields, emptyLabel: string): string => {
  const count = [notes.strengths, notes.concerns, notes.recommendation].filter((value) =>
    value?.trim()
  ).length;
  if (count === 0) {
    return emptyLabel;
  }
  return `${count} comment field${count === 1 ? "" : "s"} added`;
};

export const formatSavedLabel = (timestamp: string | null): string => {
  if (!timestamp) {
    return "No changes saved yet";
  }
  const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(
    new Date(timestamp)
  );
  return `Saved at ${time}`;
};

const statusMessage = (facts: SaveFooterFacts, showNext: boolean): string => {
  if (!facts.canSave) {
    return facts.blockedMessage;
  }
  if (showNext) {
    return "This rating is saved. Open the next revision note when you are ready.";
  }
  if (facts.hasUnsavedChanges) {
    return "Unsaved changes";
  }
  return formatSavedLabel(facts.lastSavedAt);
};

/**
 * What the rating footer offers: save while there is something unsaved, and
 * move on to the next note once everything is saved and a next note exists.
 */
export const saveFooter = (facts: SaveFooterFacts): SaveFooter => {
  const showSave = !facts.hasSavedRating || facts.hasUnsavedChanges;
  const showNext = facts.hasNextPacket && facts.hasSavedRating && !facts.hasUnsavedChanges;
  return {
    showSave,
    showNext,
    saveLabel: facts.hasNextPacket ? "Save & open next revision note" : "Save rating",
    status: statusMessage(facts, showNext),
  };
};
