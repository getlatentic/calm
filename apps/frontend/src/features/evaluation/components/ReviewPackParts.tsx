import type { ReactNode } from "react";

import { stepJumpLabel } from "../services/wording";
import { EvaluationReviewPackStep } from "../types";

export function PackHeader({
  label,
  heading,
  meta,
}: {
  heading: string;
  label?: string;
  meta: string;
}) {
  return (
    <div className="space-y-2">
      {label && <p className="text-sm font-medium text-muted-foreground">{label}</p>}
      <div className="space-y-1">
        <h3 className="text-2xl font-semibold text-foreground">{heading}</h3>
        <p className="text-base text-muted-foreground">{meta}</p>
      </div>
    </div>
  );
}

export function SectionJumpList({
  steps,
  anchorOf,
}: {
  anchorOf: (index: number) => string;
  steps: EvaluationReviewPackStep[];
}) {
  return (
    <div className="space-y-3 rounded-none border border-border bg-muted p-4">
      <p className="text-sm font-semibold text-foreground">Jump to section</p>
      <nav className="flex flex-wrap gap-2">
        {steps.map((step, index) => (
          <a
            key={step.step_id}
            className="rounded-none border border-border bg-white px-3 py-2 text-sm font-medium text-foreground transition hover:border-primary"
            href={`#${anchorOf(index)}`}
          >
            {stepJumpLabel(index, step.title)}
          </a>
        ))}
      </nav>
    </div>
  );
}

export function MisconceptionList({ items }: { items: string[] }) {
  return (
    <div className="rounded-none border border-border bg-muted p-4">
      <p className="text-sm font-semibold text-foreground">Known misconceptions</p>
      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function StepList({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}

export function StepHeader({ title, minutes }: { minutes?: null | number; title: string; }) {
  const hasMinutes = Boolean(minutes);
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <h4 className="text-lg font-semibold text-foreground">{title}</h4>
        {hasMinutes && (
          <p className="text-sm text-muted-foreground">Estimated reading time: {minutes} min</p>
        )}
      </div>
    </div>
  );
}

export function StepBlocks({ children }: { children: ReactNode }) {
  return <div className="mt-5 space-y-4">{children}</div>;
}

export function StepBlock({ children }: { children: ReactNode }) {
  return <div className="space-y-3">{children}</div>;
}

export function EmptyStep() {
  return (
    <p className="mt-4 text-sm text-muted-foreground">
      No learner-facing blocks were recorded for this section.
    </p>
  );
}
