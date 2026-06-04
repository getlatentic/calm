"use client";

import { Button } from "@/shared/components/ui/Button";

import { useReplayPlayer } from "./useReplayPlayer";
import { ReplaySpeed } from "./types";
import { ReplayCallDetail } from "./ReplayCallDetail";
import { ReplayCallRail } from "./ReplayCallRail";

const SPEEDS: ReplaySpeed[] = [1, 2, 4];

/**
 * The replay player: transport controls + a timeline rail of every recorded call,
 * with the current call shown in full beside it. Play advances the focus down the
 * rail; clicking a call jumps to it. One focal call at a time keeps the raw log
 * inspectable without overload.
 */
export function GenerationTracePlayer({ correlationId }: { correlationId: string }) {
  const player = useReplayPlayer(correlationId);
  const { events, revealed, isPlaying, speed, atEnd, isLoading } = player;

  if (isLoading) {
    return <p className="text-sm text-(--muted)">Loading recorded calls…</p>;
  }
  if (events.length === 0) {
    return <p className="text-sm text-(--muted)">No recorded calls for this session.</p>;
  }

  const pct = Math.round((revealed / events.length) * 100);
  const current = revealed > 0 ? events[revealed - 1] : null;

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-4 backdrop-blur">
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
                className={`rounded-none px-2 py-0.5 ${
                  speed === s ? "bg-(--accent) text-white" : "border border-(--line)"
                }`}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-none bg-(--line)/40">
            <div
              className="h-full rounded-none bg-(--accent) transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs font-medium text-(--muted)">
            {revealed} / {events.length}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[15rem_1fr]">
        <aside className="lg:sticky lg:top-40 lg:self-start lg:max-h-[70vh] lg:overflow-y-auto">
          <ReplayCallRail events={events} revealed={revealed} onJump={player.jumpTo} />
        </aside>

        <section>
          {current ? (
            <ReplayCallDetail event={current} index={revealed - 1} total={events.length} />
          ) : (
            <p className="rounded-2xl border border-dashed border-(--line) bg-(--surface) p-10 text-center text-sm text-(--muted)">
              Press Play, or pick a call on the left, to replay this generation.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
