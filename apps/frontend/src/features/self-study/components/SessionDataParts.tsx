import type { AnySessionEvent } from "@calm/attention";

import { XIcon } from "lucide-react";
import { forwardRef, type ReactNode } from "react";

import type { CheckinStory, StoryStep } from "@/features/self-study/services/sessionStory";

import { eventRows, type LineTone, numberedSteps, stepLines } from "@/features/self-study/services/sessionDataView";
import { Button } from "@/shared/components/ui/button";

export const DataPanel = forwardRef<HTMLElement, { children: ReactNode }>(({ children }, ref) => (
  <aside
    ref={ref}
    aria-label="Session data"
    className="border-line bg-surface flex min-h-0 flex-col gap-4 overflow-y-auto px-5 py-5 lg:w-[23.5rem] lg:shrink-0 lg:border-l"
    data-testid="session-data"
  >
    {children}
  </aside>
));

export function DataHeader({ onClose }: { onClose: () => void }) {
  return (
    <header className="flex items-center justify-between">
      <h2 className="text-ink text-[15px] font-semibold">Session data</h2>
      <Button aria-label="Close session data" size="icon-sm" variant="ghost" onClick={onClose}>
        <XIcon />
      </Button>
    </header>
  );
}

export function Caveat({ title, body }: { body: string; title: string }) {
  return (
    <div className="bg-accent-soft text-accent-deep grid gap-1 rounded-lg px-3.5 py-2.5">
      <p className="text-[13px] font-semibold">{title}</p>
      <p className="text-xs">{body}</p>
    </div>
  );
}

type EventLogProps = {
  events: readonly AnySessionEvent[];
  onDownload: () => void;
  origin: number;
};

export function EventLog({ events, origin, onDownload }: EventLogProps) {
  const rows = eventRows(events, origin);
  return (
    <details className="text-ink-2 mt-auto text-xs">
      <summary className="text-accent-deep cursor-pointer font-medium">Raw event log ({events.length})</summary>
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

function Step({ step, number }: { number: number; step: StoryStep }) {
  const lines = stepLines(step);
  return (
    <li className="grid gap-1.5">
      <p className="flex items-center gap-2">
        <span
          aria-hidden
          className="bg-sunken text-ink-2 grid size-5 place-items-center rounded-full text-[11px] font-semibold"
        >
          {number}
        </span>
        <span className="text-ink text-[13px] font-semibold">{step.title}</span>
        <span className="text-faint text-[11px]">{step.source}</span>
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

export function Story({ story, number }: { number: number; story: CheckinStory }) {
  const steps = numberedSteps(story.steps);
  return (
    <section aria-label={`Check-in ${number}`} className="grid gap-3">
      <h3 className="text-ink-2 text-xs font-semibold tracking-wide uppercase">Check-in {number}</h3>
      <ol className="grid gap-3">
        {steps.map((item) => (
          <Step key={item.step.title} number={item.number} step={item.step} />
        ))}
      </ol>
    </section>
  );
}
