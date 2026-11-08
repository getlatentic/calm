import { useState } from "react";

import { Link } from "@/shared/router";
import { GenerationTracePlayer } from "@/shared/components/generation-trace/GenerationTracePlayer";
import { RevisionSummary } from "@/shared/components/renderer/RevisionSummary";
import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { useContent, useContentReplay } from "../hooks/useContent";
import { canPlay, describeStep } from "../replaySteps";
import { ReplayStep } from "../types";

function StepCard({ step }: { step: ReplayStep }) {
  const [playing, setPlaying] = useState(false);
  const line = describeStep(step);
  const gate = step.kind === "feedback" || step.kind === "approved";
  return (
    <li className="space-y-2 rounded-2xl border border-(--line) bg-(--surface) p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={gate ? "accent" : "default"}>
          {gate ? "Teacher's decision" : "Engine"}
        </Badge>
        <h2 className="text-base font-semibold text-(--ink)">{line.title}</h2>
        <time className="ml-auto text-xs text-(--muted)" dateTime={step.at}>
          {new Date(step.at).toLocaleString()}
        </time>
      </div>
      {line.note && step.kind === "revised" ? (
        <RevisionSummary text={line.note} className="text-sm text-(--ink-2)" />
      ) : line.note ? (
        <p className="text-sm text-(--ink-2)">
          {step.kind === "feedback" ? `“${line.note}”` : line.note}
        </p>
      ) : null}
      {line.runLine ? <p className="text-xs text-(--muted)">{line.runLine}</p> : null}
      {step.run && canPlay(step) ? (
        playing ? (
          <div className="space-y-2 pt-2">
            <GenerationTracePlayer correlationId={step.run.correlation_id} />
            <Button size="sm" variant="ghost" onClick={() => setPlaying(false)}>
              Close the replay
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => setPlaying(true)}>
            Watch it being written
          </Button>
        )
      ) : null}
    </li>
  );
}

/** How a piece of content was made, in order: each engine run, the teacher's feedback and approval. */
export function ContentReplayPage({ contentId }: { contentId: string }) {
  const content = useContent(contentId);
  const replay = useContentReplay(contentId);
  const steps = replay.data ?? [];

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4 md:p-6">
      <header className="space-y-1">
        <Link
          href={`/research/teacher/content/${contentId}`}
          className="text-sm text-(--accent-deep) hover:underline"
        >
          ← Back to {content.data ? "the content" : "it"}
        </Link>
        <h1 className="text-2xl font-semibold text-(--ink)">How this was made</h1>
        <p className="text-sm text-(--muted)">
          Each step in the order it happened. Play an engine step to see its model calls and tool
          calls, taken from the log without waiting for the model.
        </p>
      </header>
      {replay.isLoading ? <p className="text-sm text-(--muted)">Loading…</p> : null}
      {replay.isError ? (
        <p className="text-sm text-(--danger-ink)">Couldn&apos;t load how this was made.</p>
      ) : null}
      {!replay.isLoading && !replay.isError && steps.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-(--line) p-8 text-center text-sm text-(--muted)">
          Nothing was recorded for this one.
        </p>
      ) : null}
      <ol className="space-y-3">
        {steps.map((step, index) => (
          <StepCard key={`${step.kind}-${index}`} step={step} />
        ))}
      </ol>
    </main>
  );
}
