import type { ReactNode } from "react";

import { objectiveCount, objectiveLine, objectiveNumber } from "../services/wording";
import { EvaluationObjective } from "../types";
import { Eyebrow } from "./Eyebrow";

export function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-col gap-3 px-4 py-4 min-[1200px]:h-full min-[1200px]:overflow-hidden min-[1200px]:px-6">
      {children}
    </div>
  );
}

export function SummaryBar({ children }: { children: ReactNode }) {
  return (
    <section className="shrink-0 rounded-none border border-border bg-muted/90 px-4 py-3">
      <div className="flex flex-col gap-4 min-[1200px]:flex-row min-[1200px]:items-start">
        {children}
      </div>
    </section>
  );
}

export function LessonSummary({ label, title }: { label: string; title: string }) {
  return (
    <div className="space-y-2 min-[1200px]:w-[20rem] min-[1200px]:shrink-0">
      <Eyebrow>{label}</Eyebrow>
      <p className="text-sm font-semibold text-foreground">{title}</p>
    </div>
  );
}

export function ObjectivesInView({ objectives }: { objectives: EvaluationObjective[] }) {
  return (
    <div className="min-w-0 flex-1 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Eyebrow>Objectives in view</Eyebrow>
        <p className="text-xs font-medium text-primary">
          {objectiveCount(objectives.length)}
        </p>
      </div>
      <ol className="flex flex-col gap-2 text-sm text-muted-foreground">
        {objectives.map((objective, index) => (
          <li
            key={objective.lesson_objective_id}
            className="border-l-2 border-primary/55 pl-3 leading-6"
          >
            <span className="mr-2 font-semibold text-foreground">{objectiveNumber(index)}.</span>
            {objectiveLine(objective)}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function SummaryActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 min-[1200px]:ml-auto min-[1200px]:mt-1">
      {children}
    </div>
  );
}

export function ReviewArea({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-none border border-border bg-white p-3 min-[1200px]:flex-1 min-[1200px]:min-h-0 min-[1200px]:overflow-hidden">
      <div className="flex flex-col gap-3 min-[1200px]:h-full min-[1200px]:min-h-0 min-[1200px]:flex-row">
        {children}
      </div>
    </section>
  );
}

const PANE_TEXT = { compact: "text-xs leading-5", regular: "text-sm" } as const;

function PaneHeader({
  title,
  size = "regular",
  children,
}: {
  title: string;
  size?: keyof typeof PANE_TEXT;
  children: ReactNode;
}) {
  return (
    <div className="border-b border-border px-4 py-3">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className={`mt-1 text-muted-foreground ${PANE_TEXT[size]}`}>{children}</p>
    </div>
  );
}

export function NotePane({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-none border border-border bg-muted">
      <PaneHeader title={title}>{description}</PaneHeader>
      <div className="min-h-0 p-4 min-[1200px]:overflow-y-auto">{children}</div>
    </div>
  );
}

export function RatingPane({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-0 shrink-0 flex-col overflow-hidden rounded-none border border-border bg-muted min-[1200px]:w-[18rem]">
      <PaneHeader title={title} size="compact">
        {description}
      </PaneHeader>
      {children}
    </div>
  );
}
