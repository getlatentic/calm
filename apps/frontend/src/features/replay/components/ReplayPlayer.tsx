"use client";

import { Button } from "@/shared/components/ui/Button";

import { useReplayPlayer } from "../hooks/useReplayPlayer";
import { ReplaySpeed } from "../types";
import { ReplayEventCard } from "./ReplayEventCard";

const SPEEDS: ReplaySpeed[] = [1, 2, 4];

/** The timeline player: controls + progress + the events revealed so far, newest first. */
export function ReplayPlayer({ correlationId }: { correlationId: string }) {
  const player = useReplayPlayer(correlationId);
  const { events, revealed, isPlaying, speed, atEnd, isLoading } = player;

  if (isLoading) {
    return <p className="text-sm text-(--muted)">Loading recorded calls…</p>;
  }
  if (events.length === 0) {
    return <p className="text-sm text-(--muted)">No recorded calls for this session.</p>;
  }

  const pct = Math.round((revealed / events.length) * 100);
  const shown = events.slice(0, revealed);

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 space-y-3 rounded-2xl border border-(--line) bg-white/95 p-4 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          {isPlaying ? (
            <Button size="sm" variant="secondary" onClick={player.pause}>
              Pause
            </Button>
          ) : (
            <Button size="sm" onClick={player.play}>
              {atEnd ? "Replay" : revealed === 0 ? "Play" : "Resume"}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={player.stepBack} disabled={revealed === 0}>
            ‹ Back
          </Button>
          <Button size="sm" variant="ghost" onClick={player.step} disabled={atEnd}>
            Step ›
          </Button>
          <Button size="sm" variant="ghost" onClick={player.restart} disabled={revealed === 0}>
            Restart
          </Button>
          <div className="ml-auto flex items-center gap-1 text-xs text-(--muted)">
            <span>Speed</span>
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => player.setSpeed(s)}
                className={`rounded-full px-2 py-0.5 ${
                  speed === s ? "bg-(--accent) text-white" : "border border-(--line)"
                }`}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-(--line)/40">
            <div className="h-full rounded-full bg-(--accent) transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs font-medium text-(--muted)">
            {revealed} / {events.length}
          </span>
        </div>
      </div>

      {revealed === 0 ? (
        <p className="rounded-2xl border border-dashed border-(--line) bg-white/60 p-6 text-center text-sm text-(--muted)">
          Press Play to replay this generation call-by-call.
        </p>
      ) : null}

      <div className="space-y-3">
        {shown
          .map((event, index) => ({ event, index }))
          .reverse()
          .map(({ event, index }) => (
            <ReplayEventCard
              key={event.id}
              event={event}
              index={index}
              isCurrent={index === revealed - 1}
            />
          ))}
      </div>
    </div>
  );
}
