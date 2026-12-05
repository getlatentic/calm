import type { AnySessionEvent } from "@calm/attention";

import type { Cue, scoreRecording, SecondRow } from "./lookAwayScript";

type RecordingInput = {
  browser: string;
  events: readonly AnySessionEvent[];
  rows: readonly SecondRow[];
  savedAt: Date;
  score: ReturnType<typeof scoreRecording>;
  screen: { height: number; width: number };
  script: readonly Cue[];
};

/** The downloaded recording: what was asked, what the readout said each second, the score and the session log. */
export function recordingFile({ browser, events, rows, savedAt, score, screen, script }: RecordingInput) {
  return {
    file: {
      test: "look-away",
      version: 1,
      savedAt: savedAt.toISOString(),
      browser,
      screen,
      script,
      rows,
      score,
      events,
    },
    name: `calm-look-away-test-${savedAt.toISOString().slice(0, 16)}.json`,
  };
}
