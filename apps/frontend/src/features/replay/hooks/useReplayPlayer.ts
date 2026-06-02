"use client";

import { useEffect, useMemo, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { listReplayEvents } from "../api/replay";
import { playbackDelayMs } from "../lib/replayPresentation";
import { ReplaySpeed } from "../types";

/**
 * Drives timed playback of one session's recorded LM calls: loads the events
 * (seq order) and reveals them one at a time on a compressed, speed-scaled timer,
 * so the workflow re-plays "as if happening live" without the original latency.
 * `revealed` is how many events are shown; the latest is events[revealed - 1].
 */
export function useReplayPlayer(correlationId: string | null) {
  const eventsQuery = useQuery({
    queryKey: ["replayEvents", correlationId],
    queryFn: () => listReplayEvents(correlationId as string),
    enabled: Boolean(correlationId),
  });
  const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data]);

  const [revealed, setRevealed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<ReplaySpeed>(1);

  // Reset playback whenever the selected session changes.
  useEffect(() => {
    setRevealed(0);
    setIsPlaying(false);
  }, [correlationId]);

  // The reveal timer: while playing, schedule the next event then advance.
  useEffect(() => {
    if (!isPlaying) return;
    if (revealed >= events.length) {
      setIsPlaying(false);
      return;
    }
    const delay = playbackDelayMs(events[revealed], speed);
    const timer = setTimeout(() => setRevealed((n) => n + 1), delay);
    return () => clearTimeout(timer);
  }, [isPlaying, revealed, events, speed]);

  const atEnd = revealed >= events.length && events.length > 0;

  return {
    events,
    revealed,
    isPlaying,
    speed,
    atEnd,
    isLoading: eventsQuery.isLoading,
    play: () => {
      if (atEnd) setRevealed(0);
      setIsPlaying(true);
    },
    pause: () => setIsPlaying(false),
    step: () => {
      setIsPlaying(false);
      setRevealed((n) => Math.min(n + 1, events.length));
    },
    stepBack: () => {
      setIsPlaying(false);
      setRevealed((n) => Math.max(n - 1, 0));
    },
    jumpTo: (index: number) => {
      setIsPlaying(false);
      setRevealed(Math.min(Math.max(index + 1, 0), events.length));
    },
    restart: () => {
      setIsPlaying(false);
      setRevealed(0);
    },
    setSpeed,
  };
}
