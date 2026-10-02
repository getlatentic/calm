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
      className={`w-3 shrink-0 text-center ${failed ? "text-(--danger-ink)" : "text-(--accent)"}`}
    >
      {failed ? "!" : "✓"}
    </span>
  );
}

/** What the agent thought before it acted: one line, and the whole on a click. */
function Thought({ text }: { text: string }) {
  return (
    <details className="text-(--muted)">
      <summary className="cursor-pointer select-none pl-5">Thought</summary>
      <p className="mt-1 ml-5 whitespace-pre-wrap border-l-2 border-(--line) pl-3">
        {text}
      </p>
    </details>
  );
}

/**
 * The agent's tool calls in one run, as steps that are added as it works: each done step is
 * ticked and the one in progress turns. The card is open while the agent is at work and closes
 * to a count once it has finished, so the reply that follows is what the teacher reads.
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
        <ol className="space-y-1 border-t border-(--line) px-3 py-2">
          {steps.map((step) =>
            step.from === "thinking" ? (
              <li key={step.id}>
                <Thought text={step.text} />
              </li>
            ) : (
              <li
                key={step.id}
                className={step.failed ? "text-(--danger-ink)" : ""}
              >
                <div className="flex items-center gap-2">
                  <Mark failed={step.failed} />
                  {step.failed ? "Could not: " : ""}
                  {toolLine(step)}
                </div>
                {step.observed ? (
                  <p
                    className={`ml-5 line-clamp-2 ${step.failed ? "" : "text-(--muted)"}`}
                    title={step.observed}
                  >
                    {step.observed}
                  </p>
                ) : null}
              </li>
            ),
          )}
          {active && workingOn ? (
            <li className="flex items-center gap-2 text-(--ink)">
              <Spinner />
              {runningLine(workingOn)}…
            </li>
          ) : null}
        </ol>
      ) : null}
    </li>
  );
}
