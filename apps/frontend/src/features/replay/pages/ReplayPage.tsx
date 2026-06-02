"use client";

import { useState } from "react";

import { GenerationTracePlayer } from "@/shared/components/generation-trace/GenerationTracePlayer";

import { ReplaySessionSelector } from "../components/ReplaySessionSelector";
import { useReplaySessions } from "../hooks/useReplaySessions";

/**
 * Presentation replay mode (M6): pick a recorded generation session and replay its
 * LM calls call-by-call from the persisted log — no live latency. The session strip
 * picks the workflow; the player shows a timeline rail of its calls with the current
 * call rendered in full. Backs the thesis demo and serves as inspectable research data.
 */
export default function ReplayPage() {
  const { sessions, isLoading, isError } = useReplaySessions();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeId = selectedId ?? sessions[0]?.correlation_id ?? null;

  return (
    <main className="mx-auto w-full max-w-[80rem] p-6 md:p-8">
      <header className="mb-6 space-y-1">
        <p className="text-sm uppercase tracking-wide text-(--accent-deep)">Presentation</p>
        <h1 className="text-2xl font-semibold text-(--ink)">Generation replay</h1>
        <p className="text-(--muted)">
          Re-play any recorded generation — lesson plan, diagnostic, pack, or revision — call by
          call, instantly from the replay log.
        </p>
      </header>

      {isError ? (
        <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
          Couldn&apos;t load the replay log. Is the backend running?
        </div>
      ) : null}

      <ReplaySessionSelector
        sessions={sessions}
        isLoading={isLoading}
        selectedId={activeId}
        onSelect={setSelectedId}
      />

      <div className="mt-6">
        {activeId ? (
          <GenerationTracePlayer key={activeId} correlationId={activeId} />
        ) : !isLoading ? (
          <p className="rounded-2xl border border-dashed border-(--line) bg-white/60 p-10 text-center text-(--muted)">
            No recorded generations yet.
          </p>
        ) : null}
      </div>
    </main>
  );
}
