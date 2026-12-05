import type { ReactNode } from "react";

import { RichText } from "@calm/react";

import { Row } from "@/shared/components/ui/Layout";

/** The outlined card one step is shown in. */
export function StepCardBox({ stepId, children }: { children: ReactNode; stepId: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-white" data-step-id={stepId}>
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
    <header className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3">
      <Row gap={2}>
        <span className="text-xs font-bold text-muted-foreground/70">Step {number}</span>
        <span className="rounded-none bg-accent px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-primary uppercase">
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
  return <div className="grid gap-0 border-b border-border sm:grid-cols-2">{children}</div>;
}

/** One side of the activity pair; the teacher's has a rule after it. */
export function ActivitySide({ ruled = false, children }: { children: ReactNode; ruled?: boolean }) {
  const className = ruled ? "p-3 border-r border-border" : "p-3";
  return <div className={className}>{children}</div>;
}

/** One column of a step's activities; each activity is markdown with maths. */
export function ActivityList({ label, activities }: { activities: string[]; label: string }) {
  return (
    <>
      <p className="mb-1 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase">{label}</p>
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
  return <div className="border-b border-border p-4">{children}</div>;
}

export function StepBlocks({ children }: { children: ReactNode }) {
  return <div className="space-y-3 p-4">{children}</div>;
}
