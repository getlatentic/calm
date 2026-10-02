import { useState } from "react";

import { runningLine, toolLine } from "./toolLine";
import type { Step } from "./steps";
import { toolCount } from "./steps";

function Spinner() {
  return (
    <span
      aria-hidden
      className="inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-(--line) border-t-(--accent)"
    />
  );
}

function Mark({ failed }: { failed: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-white ${failed ? "bg-(--danger-ink)" : "bg-(--accent)"}`}
    >
      {failed ? "!" : "✓"}
    </span>
  );
}

/** One step on the timeline: its mark sits on the line that joins the steps. */
function Row({
  mark,
  children,
  failed = false,
}: {
  mark: React.ReactNode;
  children: React.ReactNode;
  failed?: boolean;
}) {
  return (
    <li
      className={`relative pl-7 before:absolute before:left-[7px] before:top-0 before:bottom-0 before:w-px before:bg-(--faint) ${failed ? "bg-(--danger-tint) text-(--danger-ink)" : ""}`}
    >
      <span className="absolute left-0 top-1.5 flex h-4 w-4 items-center justify-center">
        {mark}
      </span>
      {children}
    </li>
  );
}

/** A step with something to open: the title, what the agent said before it, and what it found. */
function Detailed({
  title,
  said,
  found,
  failed,
}: {
  title: string;
  said?: string;
  found?: string;
  failed: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!said && !found) return <div className="px-2 py-1">{title}</div>;
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-2 py-1 text-left hover:bg-black/5"
      >
        <span>{title}</span>
        <span aria-hidden className="ml-auto opacity-60">
          {open ? "▾" : "▸"}
        </span>
      </button>
      {open ? (
        <div
          className={`mx-2 mb-2 space-y-2 border px-3 py-2 ${failed ? "border-[#e7c9c5] bg-(--surface)" : "border-(--line) bg-(--surface) text-(--ink-2)"}`}
        >
          {said ? (
            <p className="whitespace-pre-wrap text-(--muted)">{said}</p>
          ) : null}
          {found ? (
            <p
              className={`whitespace-pre-wrap ${failed ? "" : "text-(--ink)"}`}
            >
              {found}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/**
 * The agent's tool calls in one turn, as steps on a timeline that grows as it works. A step is
 * one row, ticked when it is done, and a click on it opens what it found. The card is open while
 * the agent is at work and closes to a count once it has finished, so the reply that follows is
 * what the teacher reads.
 */
export function StepsCard({
  steps,
  active,
  workingOn,
}: {
  steps: readonly Step[];
  active: boolean;
  workingOn: string | null;
}) {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? active;
  const count = toolCount(steps);
  return (
    <li className="border border-(--line) bg-(--sunken) text-xs text-(--ink-2)">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setChosen(!open)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left"
      >
        {active ? <Spinner /> : <Mark failed={false} />}
        <span className="font-medium text-(--ink)">
          {active ? "Working on it" : "Worked on it"}
        </span>
        <span className="text-(--muted)">
          {count} {count === 1 ? "step" : "steps"}
        </span>
        <span aria-hidden className="ml-auto text-(--muted)">
          {open ? "▾" : "▸"}
        </span>
      </button>
      {open ? (
        <ol className="border-t border-(--line) px-2 py-2">
          {steps.map((step) =>
            step.from === "thinking" ? (
              <Row key={step.id} mark={<Mark failed={false} />}>
                <Detailed title="Thought" said={step.text} failed={false} />
              </Row>
            ) : (
              <Row
                key={step.id}
                mark={<Mark failed={step.failed} />}
                failed={step.failed}
              >
                <Detailed
                  title={`${step.failed ? "Could not: " : ""}${toolLine(step)}`}
                  said={step.said}
                  found={step.observed}
                  failed={step.failed}
                />
              </Row>
            ),
          )}
          {active && workingOn ? (
            <Row mark={<Spinner />}>
              <div className="px-2 py-1 text-(--ink)">
                {runningLine(workingOn)}…
              </div>
            </Row>
          ) : null}
        </ol>
      ) : null}
    </li>
  );
}
