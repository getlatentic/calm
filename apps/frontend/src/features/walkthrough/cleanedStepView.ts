import { type Transcript } from "./studyData";
import { ofKind } from "./transcriptLookup";

export type CleanedStepView =
  { cleaned: Transcript; kind: "cleaned"; log: Transcript | undefined } | { kind: "missing" } | { kind: "waiting" };

/** What the cleaning step shows: the wait, a note that no cleaned copy is published, or the cleanings and their log. */
export function resolveCleanedStep(transcripts: Transcript[] | undefined): CleanedStepView {
  if (!transcripts) {
    return { kind: "waiting" };
  }
  const cleaned = ofKind(transcripts, "teacher_cleaned");
  if (!cleaned) {
    return { kind: "missing" };
  }
  return { kind: "cleaned", cleaned, log: ofKind(transcripts, "cleaning_log") };
}
