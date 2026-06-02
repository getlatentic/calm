"use client";

import { Badge } from "@/shared/components/ui/Badge";

import {
  contextChips,
  eventCompletionText,
  eventHadError,
  eventPromptText,
  kindLabel,
  parseDspySections,
  totalTokens,
} from "../lib/replayPresentation";
import { ReplayEvent } from "../types";

type ReplayEventCardProps = {
  event: ReplayEvent;
  index: number;
  isCurrent: boolean;
};

/** One recorded LM call rendered for replay: prompt + the model's generated output. */
export function ReplayEventCard({ event, index, isCurrent }: ReplayEventCardProps) {
  const sections = parseDspySections(eventCompletionText(event));
  const tokens = totalTokens(event);
  const errored = eventHadError(event);

  return (
    <article
      className={`rounded-2xl border p-4 transition ${
        isCurrent ? "border-(--accent) bg-white shadow-md" : "border-(--line) bg-white/70"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-(--muted)">#{index + 1}</span>
          <Badge variant={errored ? "error" : "accent"}>{kindLabel(event.kind)}</Badge>
          <span className="text-xs text-(--muted)">{event.model}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-(--muted)">
          {event.duration_ms != null ? <span>{(event.duration_ms / 1000).toFixed(1)}s</span> : null}
          {tokens != null ? <span>· {tokens} tok</span> : null}
        </div>
      </div>

      {contextChips(event).length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {contextChips(event).map((chip) => (
            <span
              key={chip.key}
              className="rounded-full border border-(--line) px-2 py-0.5 text-[11px] text-(--muted)"
            >
              {chip.key}: {chip.value}
            </span>
          ))}
        </div>
      ) : null}

      {isCurrent ? (
        <details className="mt-3" open={false}>
          <summary className="cursor-pointer text-xs font-medium text-(--accent-deep)">
            View prompt
          </summary>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-2 text-[11px] text-gray-600">
            {eventPromptText(event) || "(no prompt captured)"}
          </pre>
        </details>
      ) : null}

      <div className="mt-3 space-y-3">
        {sections.map((section, i) => (
          <div key={`${section.name}-${i}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
              {section.name.replace(/_/g, " ")}
            </p>
            <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-2 text-xs text-(--ink)">
              {section.content}
            </pre>
          </div>
        ))}
      </div>
    </article>
  );
}
