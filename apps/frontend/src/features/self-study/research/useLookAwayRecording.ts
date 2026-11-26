import { useEffect, useRef, useState } from "react";
import type { Session } from "@calm/attention";

import type { Cue, SecondRow } from "./lookAwayScript";

/**
 * The readout's newest slot is still filling, so each second is read from the one before it:
 * the slot that ended about 1.5 s ago, attributed to the cue running at that moment.
 */
const SETTLED_LAG_S = 1.5;

export interface LookAwayRun {
  /** The cue on screen now, and how many seconds it has left. */
  cue: Cue | null;
  secondsLeft: number;
  rows: readonly SecondRow[];
  done: boolean;
}

function cueAt(script: readonly Cue[], t: number): { cue: Cue; intoCue: number } | null {
  let start = 0;
  for (const cue of script) {
    if (t < start + cue.seconds) return { cue, intoCue: Math.floor(t - start) };
    start += cue.seconds;
  }
  return null;
}

/** A short tone, so a learner who cannot see the screen knows a cue has ended. */
function beep(): void {
  try {
    const audio = new AudioContext();
    const tone = audio.createOscillator();
    tone.frequency.value = 880;
    tone.connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.25);
    tone.onended = () => void audio.close();
  } catch {
    // Without audio the cue still ends on screen.
  }
}

/**
 * Runs the scripted test once `running` turns true: it steps through the cues, and once a second
 * records what the readout said, until the last cue has been read.
 */
export function useLookAwayRecording(session: Pick<Session, "getState">, script: readonly Cue[], running: boolean): LookAwayRun {
  const [run, setRun] = useState<LookAwayRun>({ cue: null, secondsLeft: 0, rows: [], done: false });
  const total = useRef(script.reduce((sum, cue) => sum + cue.seconds, 0));

  useEffect(() => {
    if (!running) return;
    const startedAt = performance.now();
    const rows: SecondRow[] = [];
    let lastCue: Cue | null = null;
    const timer = setInterval(() => {
      const t = (performance.now() - startedAt) / 1000;
      const now = cueAt(script, t);
      if (lastCue !== null && now?.cue !== lastCue && lastCue.beepAtEnd) beep();
      lastCue = now?.cue ?? null;

      const settled = cueAt(script, t - SETTLED_LAG_S);
      const slot = session.getState().trail?.at(-2);
      if (settled !== null && slot !== undefined && t - SETTLED_LAG_S >= rows.length) {
        rows.push({ t: rows.length, cue: settled.cue.id, expected: settled.cue.expected, intoCue: settled.intoCue, slot });
      }
      const done = t - SETTLED_LAG_S >= total.current;
      setRun({ cue: now?.cue ?? null, secondsLeft: now === null ? 0 : now.cue.seconds - now.intoCue, rows: [...rows], done });
      if (done) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [session, script, running]);

  return run;
}
