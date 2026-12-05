import { expect, it } from "vitest";

import type { Transcript, TranscriptKind } from "./studyData";

import { resolveCleanedStep } from "./cleanedStepView";

const transcript = (kind: TranscriptKind) => ({ kind }) as Transcript;

it("waits until the transcripts have loaded", () => {
  expect(resolveCleanedStep(undefined)).toEqual({ kind: "waiting" });
});

it("is missing when no cleaned copy is published, even with a log", () => {
  expect(resolveCleanedStep([])).toEqual({ kind: "missing" });
  expect(resolveCleanedStep([transcript("cleaning_log")])).toEqual({ kind: "missing" });
});

it("carries the cleaned copy, and the log when there is one", () => {
  const cleaned = transcript("teacher_cleaned");
  const log = transcript("cleaning_log");
  expect(resolveCleanedStep([cleaned])).toEqual({ kind: "cleaned", cleaned, log: undefined });
  expect(resolveCleanedStep([log, cleaned])).toEqual({ kind: "cleaned", cleaned, log });
});
