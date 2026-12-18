import { useState } from "react";

import { Button } from "@/shared/components/ui/button";

import type { Step } from "./steps";
import type { WorkingOn } from "./transcript";

import { stepRow } from "./stepRows";
import { toolCount } from "./steps";
import { Chevron, Mark, Part, Row, StepDetail, StepDetails, StepList, StepsItem, StepText } from "./StepsParts";
import { runningLine } from "./toolLine";

/** A step with something to open: the title, and in a click what came before it and what it found. */
function Detailed({ title, said, found, failed }: { failed: boolean; found?: string; said?: string; title: string }) {
  const [open, setOpen] = useState(false);
  const tone = failed ? "text-destructive" : "text-foreground";
  const foundLabel = failed ? "Why it failed" : "Found";
  const toggle = () => setOpen(!open);
  if (!said && !found) {
    return <StepText tone={tone}>{title}</StepText>;
  }
  return (
    <>
      <Button
        aria-expanded={open}
        className={`h-auto w-full justify-start gap-0 rounded-none px-2 py-1.5 text-left text-xs font-normal whitespace-normal hover:text-inherit aria-expanded:bg-transparent aria-expanded:text-inherit ${tone}`}
        variant="ghost"
        onClick={toggle}
      >
        <span>{title}</span>
        <Chevron open={open} />
      </Button>
      {open && (
        <StepDetails>
          {said && (
            <StepDetail tone="text-muted-foreground">
              <Part label="Before this step">{said}</Part>
            </StepDetail>
          )}
          {found && (
            <StepDetail tone={tone}>
              <Part label={foundLabel}>{found}</Part>
            </StepDetail>
          )}
        </StepDetails>
      )}
    </>
  );
}

function StepRows({ steps, workingLine }: { steps: readonly Step[]; workingLine: null | string }) {
  return (
    <StepList>
      {steps.map((step) => {
        const row = stepRow(step);
        return (
          <Row key={row.id} state={row.state}>
            <Detailed failed={row.failed} found={row.found} said={row.said} title={row.title} />
          </Row>
        );
      })}
      {workingLine && (
        <Row state="running">
          <StepText tone="text-foreground">{workingLine}</StepText>
        </Row>
      )}
    </StepList>
  );
}

/**
 * The agent's tool calls in one turn, as steps on a timeline that grows as it works. A step is
 * one row, ticked when it is done, and a click on it opens what came before it and what it
 * found. The card is open while the agent is at work and closes to a count once it has
 * finished, so the reply that follows is what the teacher reads.
 */
export function StepsCard({
  steps,
  active,
  workingOn,
}: {
  active: boolean;
  steps: readonly Step[];
  workingOn: null | WorkingOn;
}) {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? active;
  const count = toolCount(steps);
  const toggle = () => setChosen(!open);
  const markState = active ? "running" : "done";
  const title = active ? "Working on it" : "Worked on it";
  const stepWord = count === 1 ? "step" : "steps";
  const workingLine = active && workingOn ? `${runningLine(workingOn.tool, workingOn.unit)}…` : null;
  return (
    <StepsItem>
      <Button
        aria-expanded={open}
        className="h-auto w-full justify-start gap-2 rounded-xl px-1 py-1.5 text-left text-xs font-normal whitespace-normal"
        variant="ghost"
        onClick={toggle}
      >
        <Mark state={markState} />
        <span className="text-[13px] font-medium text-foreground">{title}</span>
        <span className="text-muted-foreground">
          {count} {stepWord}
        </span>
        <Chevron open={open} />
      </Button>
      {open && <StepRows steps={steps} workingLine={workingLine} />}
    </StepsItem>
  );
}
