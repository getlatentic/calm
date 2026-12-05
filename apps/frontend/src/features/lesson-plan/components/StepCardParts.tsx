import type { ReactNode } from "react";

import { RichText } from "@calm/react";

import { Row } from "@/shared/components/ui/Layout";

/** The outlined card one step is shown in. */
export function StepCardBox({ stepId, children }: { children: ReactNode; stepId: string; }) {
  return (
    <div className="rounded-xl border border-border bg-white overflow-hidden" data-step-id={stepId}>
      {children}
    </div>
  );
}

/** A step's number, kind, title and length. */
export function StepCardHeader({
  number,
  kind,
  title,
  minutes,
}: {
  kind: string;
  minutes: null | number | undefined;
  number: number;
  title: string;
}) {
  const hasMinutes = minutes != null;
  return (
    <header className="flex items-center justify-between border-b border-border px-4 py-3 bg-muted/50">
      <Row gap={2}>
        <span className="text-xs font-bold text-muted-foreground/70">Step {number}</span>
        <span className="rounded-none bg-accent text-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
          {kind}
        </span>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </Row>
      <Row className="text-xs text-muted-foreground/70" gap={3}>
        {hasMinutes && <span>{minutes} min</span>}
      </Row>
    </header>
  );
}

/** The teacher's activities and the students', side by side on a wide screen. */
export function ActivityPair({ children }: { children: ReactNode }) {
  return <div className="grid sm:grid-cols-2 gap-0 border-b border-border">{children}</div>;
}

/** One side of the activity pair; the teacher's has a rule after it. */
export function ActivitySide({ ruled = false, children }: { children: ReactNode; ruled?: boolean; }) {
  const className = ruled ? "p-3 border-r border-border" : "p-3";
  return <div className={className}>{children}</div>;
}

/** One column of a step's activities; each activity is markdown with maths. */
export function ActivityList({ label, activities }: { activities: string[]; label: string; }) {
  return (
    <>
      <p className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wider mb-1">
        {label}
      </p>
      <ul className="space-y-0.5">
        {activities.map((a, i) => (
          <li key={i} className="prose max-w-none text-xs text-muted-foreground">
            <RichText text={a} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** The step's own text, set off by a rule below. */
export function StepNarrative({ children }: { children: ReactNode }) {
  return <div className="p-4 border-b border-border">{children}</div>;
}

export function StepBlocks({ children }: { children: ReactNode }) {
  return <div className="p-4 space-y-3">{children}</div>;
}
