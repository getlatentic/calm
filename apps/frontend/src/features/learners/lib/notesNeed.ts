/** What waits on the teacher, beside the learner list: the notes to review, and whose they are. */
export function notesNeedDetail(notesToReview: number, whose: string): string {
  const owner = whose ? ` for ${whose}` : "";
  return `${notesToReview} to review${owner}`;
}
