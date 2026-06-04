"use client";

import { useState } from "react";
import Link from "next/link";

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
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm uppercase tracking-wide text-(--accent-deep)">Provenance</p>
          <h1 className="text-2xl font-semibold text-(--ink)">Generation replay (raw log)</h1>
          <p className="text-(--muted)">
            The raw record of every recorded LM call. To follow a single experiment end to end,
            use the{" "}
            <Link href="/research/story" className="font-semibold text-(--accent-deep) hover:underline">
              Experiment Story
            </Link>{" "}
            instead — this page is the provenance behind it.
          </p>
        </div>
      </header>

      {isError ? (
        <div className="mb-4 rounded-2xl border border-(--danger-tint) bg-(--danger-tint) px-5 py-4 text-sm text-(--danger-ink)">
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
          <p className="rounded-2xl border border-dashed border-(--line) bg-(--surface) p-10 text-center text-(--muted)">
            No recorded generations yet.
          </p>
        ) : null}
      </div>
    </main>
  );
}
