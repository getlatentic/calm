import { useEffect, useMemo, useState } from "react";

import { useReplayPositions } from "../context/ReplayPositionContext";
import { pauseAfter, transcriptAt } from "../replayPlayback";
import { ReplayEvent } from "../types";

export const SPEEDS = [1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/**
 * Plays logged chat events one at a time into a transcript, as the chat drew them live. It
 * starts on its own, a finished replay can be played again, and a replay left and come back to
 * carries on from where it was.
 */
export function useReplayPlayback(
  contentId: string,
  events: readonly ReplayEvent[],
) {
  const positions = useReplayPositions();
  const [start] = useState(() => positions.recall(contentId));
  const [shown, setShown] = useState(start?.shown ?? 0);
  const [playing, setPlaying] = useState(start?.playing ?? true);
  const [speed, setSpeed] = useState<Speed>(start?.speed ?? 1);
  const total = events.length;
  const done = shown >= total;

  useEffect(() => {
    positions.remember(contentId, { shown, playing, speed });
  }, [positions, contentId, shown, playing, speed]);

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
