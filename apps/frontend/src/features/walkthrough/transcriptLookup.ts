import type { Transcript, TranscriptKind } from "./studyData";

/** The first transcript of a kind, if the lesson published one. */
export const ofKind = (transcripts: Transcript[], kind: TranscriptKind) =>
  transcripts.find((transcript) => transcript.kind === kind);
