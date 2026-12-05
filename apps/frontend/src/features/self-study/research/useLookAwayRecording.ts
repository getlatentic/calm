import type { Session } from "@calm/attention";

import { useEffect, useState } from "react";

import type { Cue } from "./lookAwayScript";

import { type LookAwayRun, nextRun, NOT_STARTED, shouldBeep } from "./lookAwayRun";

/** A short tone, so a learner who cannot see the screen knows a cue has ended. */
function beep(): void {
  try {
    const audio = new AudioContext();
    const tone = audio.createOscillator();
    tone.frequency.value = 880;
    tone.connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.25);
    tone.addEventListener("ended", () => {
      audio.close().catch(() => undefined);
    });
  } catch {
    // Without audio the cue still ends on screen.
  }
}

/**
 * Runs the scripted test once `running` turns true: once a second it steps the run on and records
 * the readout's settled second, until the last cue has been read.
 */
export function useLookAwayRecording(
  session: Pick<Session, "getState">,
  script: readonly Cue[],
  running: boolean,
): LookAwayRun {
  const [run, setRun] = useState<LookAwayRun>(NOT_STARTED);

  useEffect(() => {
    if (!running) {
      return undefined;
    }
    const startedAt = performance.now();
    let current = NOT_STARTED;
    const timer = setInterval(() => {
      const t = (performance.now() - startedAt) / 1000;
      const next = nextRun(script, current.rows, t, session.getState().trail?.at(-2));
      if (shouldBeep(current.cue, next.cue)) {
        beep();
      }
      current = next;
      setRun(next);
      if (next.done) {
        clearInterval(timer);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [session, script, running]);

  return run;
}
