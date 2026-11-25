import { forwardRef } from "react";
import type { AnySessionEvent, LessonManifest } from "@calm/attention";
import { XIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { clock, sessionStory, type CheckinStory, type StoryStep } from "@/features/self-study/services/sessionStory";

interface Props {
  events: readonly AnySessionEvent[];
  manifest: LessonManifest;
  replay: boolean;
  onDownload: () => void;
  onClose: () => void;
}

/**
 * How the helper decided, for anyone checking it: each check-in as the loop ran (observed,
 * decided, reflected, chose and acted, afterwards), with the raw event log one click away. The
 * caveat comes first: gaze is an estimate, and a recording cannot show that a strategy worked.
 */
export const SessionDataPanel = forwardRef<HTMLElement, Props>(function SessionDataPanel({ events, manifest, replay, onDownload, onClose }, ref) {
  const stories = sessionStory(events, manifest, replay);
  const origin = events.find((event) => event.kind === "session_started")?.tsMs ?? 0;
  return (
    <aside ref={ref} aria-label="Session data" data-testid="session-data" className="flex min-h-0 flex-col gap-4 overflow-y-auto border-line bg-surface px-5 py-5 lg:w-[23.5rem] lg:shrink-0 lg:border-l">
      <header className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-ink">Session data</h2>
        <Button variant="ghost" size="icon-sm" aria-label="Close session data" onClick={onClose}>
          <XIcon />
        </Button>
      </header>
      <div className="grid gap-1 rounded-lg bg-accent-soft px-3.5 py-2.5 text-accent-deep">
        <p className="text-[13px] font-semibold">{replay ? "Recorded gaze" : "Webcam gaze is an estimate"}</p>
        <p className="text-xs">{replay ? "This shows how CALM decides. It can’t show that the strategy worked." : "This shows how CALM decided, not what you were thinking."}</p>
      </div>
      {stories.length === 0 ? <p className="text-sm text-ink-2">No check-ins yet. They appear here as they happen.</p> : null}
      {stories.map((story, index) => (
        <Story key={story.id} story={story} number={index + 1} />
      ))}
      <details className="mt-auto text-xs text-ink-2">
        <summary className="cursor-pointer font-medium text-accent-deep">Raw event log ({events.length})</summary>
        <ol className="mt-2 grid max-h-64 gap-0.5 overflow-y-auto font-mono text-[11px]">
          {events.map((event) => (
            <li key={event.eventId}>
              {clock(event.tsMs - origin)} {event.kind}
            </li>
          ))}
        </ol>
        <Button variant="outline" size="sm" className="mt-2" onClick={onDownload}>
          Download session data
        </Button>
      </details>
    </aside>
  );
});

function Story({ story, number }: { story: CheckinStory; number: number }) {
  return (
    <section aria-label={`Check-in ${number}`} className="grid gap-3">
      <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">Check-in {number}</h3>
      <ol className="grid gap-3">
        {story.steps.map((step, index) => (
          <Step key={step.title} step={step} number={index + 1} />
        ))}
      </ol>
    </section>
  );
}

function Step({ step, number }: { step: StoryStep; number: number }) {
  return (
    <li className="grid gap-1.5">
      <p className="flex items-center gap-2">
        <span className="grid size-5 place-items-center rounded-full bg-sunken text-[11px] font-semibold text-ink-2" aria-hidden>
          {number}
        </span>
        <span className="text-[13px] font-semibold text-ink">{step.title}</span>
        <span className="text-[11px] text-faint">{step.source}</span>
      </p>
      <ul className="grid gap-1 pl-7">
        {step.lines.map((line) => (
          <li key={line.text} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2 text-xs">
            <span className="text-faint">{line.atMs === null ? "" : clock(line.atMs)}</span>
            <span className={line.estimate ? "text-ink-2" : "text-ink"}>{line.text}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}
