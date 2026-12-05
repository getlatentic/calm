import type { AnySessionEvent } from "@calm/attention";

import { XIcon } from "lucide-react";
import { forwardRef, type ReactNode } from "react";

import type { CheckinStory, StoryStep } from "@/features/self-study/services/sessionStory";

import { eventRows, type LineTone, numberedSteps, stepLines } from "@/features/self-study/services/sessionDataView";
import { Button } from "@/shared/components/ui/button";

export const DataPanel = forwardRef<HTMLElement, { children: ReactNode }>(({ children }, ref) => (
    <aside ref={ref} aria-label="Session data" className="flex min-h-0 flex-col gap-4 overflow-y-auto border-line bg-surface px-5 py-5 lg:w-[23.5rem] lg:shrink-0 lg:border-l" data-testid="session-data">
      {children}
    </aside>
  ));

export function DataHeader({ onClose }: { onClose: () => void }) {
  return (
    <header className="flex items-center justify-between">
      <h2 className="text-[15px] font-semibold text-ink">Session data</h2>
      <Button aria-label="Close session data" size="icon-sm" variant="ghost" onClick={onClose}>
        <XIcon />
      </Button>
    </header>
  );
}

export function Caveat({ title, body }: { body: string; title: string; }) {
  return (
    <div className="grid gap-1 rounded-lg bg-accent-soft px-3.5 py-2.5 text-accent-deep">
      <p className="text-[13px] font-semibold">{title}</p>
      <p className="text-xs">{body}</p>
    </div>
  );
}

type EventLogProps = {
  events: readonly AnySessionEvent[];
  onDownload: () => void;
  origin: number;
}

export function EventLog({ events, origin, onDownload }: EventLogProps) {
  const rows = eventRows(events, origin);
  return (
    <details className="mt-auto text-xs text-ink-2">
      <summary className="cursor-pointer font-medium text-accent-deep">Raw event log ({events.length})</summary>
      <ol className="mt-2 grid max-h-64 gap-0.5 overflow-y-auto font-mono text-[11px]">
        {rows.map((row) => (
          <li key={row.id}>{row.text}</li>
        ))}
      </ol>
      <Button className="mt-2" size="sm" variant="outline" onClick={onDownload}>
        Download session data
      </Button>
    </details>
  );
}

const LINE_TONE: Record<LineTone, string> = { estimate: "text-ink-2", fact: "text-ink" };

function Step({ step, number }: { number: number; step: StoryStep; }) {
  const lines = stepLines(step);
  return (
    <li className="grid gap-1.5">
      <p className="flex items-center gap-2">
        <span aria-hidden className="grid size-5 place-items-center rounded-full bg-sunken text-[11px] font-semibold text-ink-2">
          {number}
        </span>
        <span className="text-[13px] font-semibold text-ink">{step.title}</span>
        <span className="text-[11px] text-faint">{step.source}</span>
      </p>
      <ul className="grid gap-1 pl-7">
        {lines.map((line) => (
          <li key={line.text} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2 text-xs">
            <span className="text-faint">{line.time}</span>
            <span className={LINE_TONE[line.tone]}>{line.text}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function Story({ story, number }: { number: number; story: CheckinStory; }) {
  const steps = numberedSteps(story.steps);
  return (
    <section aria-label={`Check-in ${number}`} className="grid gap-3">
      <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">Check-in {number}</h3>
      <ol className="grid gap-3">
        {steps.map((item) => (
          <Step key={item.step.title} number={item.number} step={item.step} />
        ))}
      </ol>
    </section>
  );
}
