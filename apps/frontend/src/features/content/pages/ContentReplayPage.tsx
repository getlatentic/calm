import { useState } from "react";

import { ChatTranscript } from "@/features/content-chat/ChatTranscript";
import { useRouter } from "@/shared/router";
import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { ContentView } from "../components/ContentView";
import {
  useContent,
  useContentApprovals,
  useContentReplay,
  useContentTypes,
} from "../hooks/useContent";
import { SPEEDS, useReplayPlayback } from "../hooks/useReplayPlayback";
import { contentStatus } from "../status";
import { ReplayEvent } from "../types";

const NONE: readonly ReplayEvent[] = [];

function Controls({
  contentId,
  events,
}: {
  contentId: string;
  events: readonly ReplayEvent[];
}) {
  const play = useReplayPlayback(contentId, events);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-(--line) px-4 py-3">
        <Button size="sm" onClick={play.toggle}>
          {play.done ? "Play again" : play.playing ? "Pause" : "Play"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={play.done}
          onClick={play.skipToEnd}
        >
          Skip to the end
        </Button>
        <div
          className="ml-auto inline-flex rounded-full border border-(--line) p-0.5"
          role="group"
          aria-label="Playback speed"
        >
          {SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              aria-pressed={play.speed === speed}
              onClick={() => play.setSpeed(speed)}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                play.speed === speed
                  ? "bg-(--accent-deep) text-white"
                  : "text-(--ink-2)"
              }`}
            >
              {speed}×
            </button>
          ))}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-4 py-3">
        <ChatTranscript transcript={play.transcript} queued={[]} />
      </div>
    </>
  );
}

/**
 * How a piece of content was made, played back from the log: the content as the teacher reviews
 * it, beside the chat with the agent that wrote it. The chat is drawn as it was live and plays
 * from the log; no model is called.
 */
export function ContentReplayPage({ contentId }: { contentId: string }) {
  const router = useRouter();
  const [section, setSection] = useState(0);
  const content = useContent(contentId);
  const replay = useContentReplay(contentId);
  const approvals = useContentApprovals(contentId);
  const types = useContentTypes();
  const item = content.data;
  const label = types.data?.find((type) => type.type === item?.type)?.label;
  const approved = approvals.data?.at(-1);

  if (content.isLoading) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-sm text-(--muted)">
        Loading…
      </main>
    );
  }
  if (content.isError || !item) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-center">
        <h1 className="text-xl font-semibold text-(--ink)">Not found</h1>
      </main>
    );
  }
  return (
    <main className="mx-auto grid w-full max-w-[96rem] gap-4 p-4 md:h-[88dvh] md:grid-cols-[minmax(0,1fr)_28rem] md:grid-rows-[minmax(0,1fr)] md:p-5">
      <div className="flex min-h-0 min-w-0 flex-col gap-3">
        <header className="shrink-0 space-y-0.5">
          <div className="flex items-baseline gap-3">
            <button
              type="button"
              onClick={router.back}
              className="text-sm text-(--accent-deep) hover:underline"
            >
              ← Back
            </button>
            <p className="text-xs uppercase tracking-wide text-(--accent-deep)">
              {label ?? item.type} · replay
            </p>
            <Badge variant={contentStatus(item).variant}>
              {contentStatus(item).label}
            </Badge>
          </div>
          <p className="text-xs text-(--muted)">
            Version {item.version}
            {approved
              ? ` · approved${approved.approved_by ? ` by ${approved.approved_by}` : ""} on ${new Date(approved.approved_at).toLocaleDateString()}`
              : ""}
          </p>
        </header>
        <ContentView
          item={item}
          section={section}
          onSectionChange={setSection}
        />
      </div>
      <aside
        aria-label="Chat with the agent"
        className="flex min-h-[24rem] flex-col rounded-2xl border border-(--line) bg-(--surface) md:min-h-0"
      >
        <header className="border-b border-(--line) px-4 py-3">
          <h1 className="text-base font-semibold text-(--ink)">
            Chat with the agent
          </h1>
        </header>
        {replay.isLoading ? (
          <p className="p-4 text-sm text-(--muted)">Loading…</p>
        ) : replay.isError ? (
          <p className="p-4 text-sm text-(--danger-ink)">
            Couldn&apos;t load how this was made.
          </p>
        ) : (replay.data ?? NONE).length === 0 ? (
          <p className="p-4 text-sm text-(--muted)">
            Nothing was recorded for this one.
          </p>
        ) : (
          <Controls contentId={contentId} events={replay.data ?? NONE} />
        )}
      </aside>
    </main>
  );
}
