"use client";

import { useState } from "react";

import { ReplayPlayer } from "../components/ReplayPlayer";
import { ReplaySessionList } from "../components/ReplaySessionList";
import { useReplaySessions } from "../hooks/useReplaySessions";

/**
 * Presentation replay mode (M6): pick a recorded generation session and replay its
 * LM calls call-by-call, "as if happening live", from the persisted replay log —
 * no live latency. Backs the thesis demo and serves as inspectable research data.
 */
export default function ReplayPage() {
  const { sessions, isLoading, isError } = useReplaySessions();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <main className="mx-auto w-full max-w-[80rem] p-6 md:p-8">
      <header className="mb-6">
        <p className="text-sm uppercase tracking-wide text-(--accent-deep)">Presentation</p>
        <h1 className="text-2xl font-semibold text-(--ink)">Generation replay</h1>
        <p className="text-(--muted)">
          Re-play any recorded generation — lesson plan, diagnostic, pack, or revision — instantly
          from the replay log.
        </p>
      </header>

      {isError ? (
        <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
          Couldn&apos;t load the replay log. Is the backend running?
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <aside className="lg:sticky lg:top-6 lg:self-start lg:max-h-[85vh] lg:overflow-y-auto">
          <ReplaySessionList
            sessions={sessions}
            isLoading={isLoading}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </aside>

        <section>
          {selectedId ? (
            <ReplayPlayer key={selectedId} correlationId={selectedId} />
          ) : (
            <p className="rounded-2xl border border-dashed border-(--line) bg-white/60 p-10 text-center text-(--muted)">
              Select a session on the left to replay it.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
