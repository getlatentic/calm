import { useEffect, useMemo, useState } from "react";

import { pauseAfter, transcriptAt } from "../replayPlayback";
import { ReplayEvent } from "../types";

export const SPEEDS = [1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/**
 * Plays logged chat events one at a time into a transcript, as the chat drew them live. It
 * starts on its own, and a finished replay can be played again.
 */
export function useReplayPlayback(events: readonly ReplayEvent[]) {
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<Speed>(1);
  const total = events.length;
  const done = shown >= total;

  useEffect(() => {
    if (!playing || done) return;
    const timer = setTimeout(
      () => setShown((count) => count + 1),
      pauseAfter(events[shown], speed),
    );
    return () => clearTimeout(timer);
  }, [events, playing, done, shown, speed]);

  const transcript = useMemo(
    () => transcriptAt(events, shown),
    [events, shown],
  );
  return {
    transcript,
    shown,
    total,
    done,
    playing: playing && !done,
    speed,
    setSpeed,
    toggle: () => {
      if (done) setShown(0);
      setPlaying(done ? true : !playing);
    },
    skipToEnd: () => setShown(total),
    restart: () => {
      setShown(0);
      setPlaying(true);
    },
  };
}
