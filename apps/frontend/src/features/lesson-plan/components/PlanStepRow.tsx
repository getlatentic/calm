import { ContentBlockRenderer } from "@calm/react";
import { ExplanationBlock } from "@calm/react";
import { RichText } from "@calm/react";
import type {
  ContentBlock,
  LessonStepStructured,
} from "@calm/react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";

const OVERLINE =
  "text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70";

function Activities({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className={OVERLINE}>{label}</h4>
      <ul className="flex flex-col gap-1.5">
        {items.map((item, at) => (
          <li key={at} className="flex gap-2 text-sm text-foreground">
            <span aria-hidden="true" className="text-muted-foreground">
              ▪
            </span>
            <span className="prose max-w-none">
              <RichText text={item} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One step as a row that opens: its length and share of the lesson show closed; its activities and content show open. */
export function PlanStepRow({
  step,
  number,
  share,
  open,
  onToggle,
  mark,
}: {
  step: LessonStepStructured;
  number: number;
  /** The step's share of the lesson, in percent. */
  share: number;
  open: boolean;
  onToggle: (open: boolean) => void;
  /** The agent changed this step, or is changing it now. */
  mark?: "changed" | "revising";
}) {
  const minutes = step.duration_minutes ?? step.estimated_minutes;
  const teacher =
    step.activities?.filter((a) => a.who === "teacher").map((a) => a.what) ??
    [];
  const students =
    step.activities?.filter((a) => a.who === "student").map((a) => a.what) ??
    [];
  const narrative = step.content?.trim();
  const blocks = step.blocks ?? [];

  return (
    <Collapsible
      id={`step-${step.step_id}`}
      data-step-id={step.step_id}
      open={open}
      onOpenChange={onToggle}
      className={`group border-t border-border first:border-t-0 ${
        mark === "revising"
          ? "outline outline-2 -outline-offset-2 outline-primary"
          : ""
      }`}
    >
      <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-muted">
        <span className="w-5 shrink-0 text-xs text-muted-foreground">{number}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
            {step.title}
            {mark === "changed" ? (
              <span className="bg-accent px-1.5 py-0.5 text-[11px] font-medium text-primary">
                Changed
              </span>
            ) : null}
            {mark === "revising" ? (
              <span className="text-[11px] font-medium text-primary">
                The agent is changing this
              </span>
            ) : null}
          </span>
          <span aria-hidden="true" className="h-0.5 bg-border">
            <span
              className="block h-full bg-muted-foreground"
              style={{ width: `${Math.max(share, 4)}%` }}
            />
          </span>
        </span>
        {minutes != null ? (
          <span className="shrink-0 text-xs text-muted-foreground/70">{minutes} min</span>
        ) : null}
        <svg
          viewBox="0 0 16 16"
          width="14"
          height="14"
          aria-hidden="true"
          className="shrink-0 text-muted-foreground transition-transform group-data-open:rotate-90"
        >
          <path
            d="M6 3.5L10.5 8 6 12.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4 px-4 pb-5 pl-12">
        <div className="grid gap-6 sm:grid-cols-2">
          <Activities label="Teacher" items={teacher} />
          <Activities label="Students" items={students} />
        </div>
        {narrative || blocks.length > 0 ? (
          <Collapsible>
            <CollapsibleTrigger className="cursor-pointer text-left text-xs font-semibold text-muted-foreground hover:text-foreground">
              Lesson content for this step
            </CollapsibleTrigger>
            <CollapsibleContent>
            <div className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
              {narrative ? (
                <ExplanationBlock
                  block={{
                    id: `${step.step_id}-content`,
                    type: "explanation",
                    content: narrative,
                  }}
                />
              ) : null}
              {blocks.map((block: ContentBlock, at: number) => (
                <div key={block.id || `block-${at}`} data-block-id={block.id}>
                  <ContentBlockRenderer block={block} />
                </div>
              ))}
            </div>
            </CollapsibleContent>
          </Collapsible>
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
