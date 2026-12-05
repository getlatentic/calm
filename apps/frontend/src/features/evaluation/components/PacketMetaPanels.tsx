import { ReactNode } from "react";

import { objectiveLine, objectiveNumber } from "../services/wording";
import { EvaluationObjective, EvaluationReferenceSheet } from "../types";

const BOX = "rounded-none border border-border bg-white px-4 py-3";

/**
 * Renders a compact label/value row for lesson or learner reference details.
 */
export function ContextRow({ label, value }: { label: string; value?: null | string }) {
  const shown = value ?? "Not provided";
  return (
    <div className={BOX}>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-foreground">{shown}</dd>
    </div>
  );
}

/** A stack of context rows for the side of an orientation screen. */
export function ContextList({ children }: { children: ReactNode }) {
  return <dl className="space-y-4">{children}</dl>;
}

function ReferenceItem({ children }: { children: ReactNode }) {
  return <li className={`${BOX} text-sm text-muted-foreground`}>{children}</li>;
}

/** Renders ordered lesson objectives in a compact stacked list. */
export function ObjectivesPanel({ objectives }: { objectives: EvaluationObjective[] }) {
  return (
    <ol className="space-y-2">
      {objectives.map((objective, index) => (
        <ReferenceItem key={objective.lesson_objective_id}>
          <span className="mr-2 font-semibold text-foreground">{objectiveNumber(index)}.</span>
          {objectiveLine(objective)}
        </ReferenceItem>
      ))}
    </ol>
  );
}

/** Wraps drawer sections in a shared visual treatment. */
export function DrawerSection({
  title,
  children,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="space-y-3 rounded-none border border-border bg-muted px-4 py-4">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function ReferenceLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-4 text-sm text-muted-foreground">{children}</div>;
}

function ContextPairs({ children }: { children: ReactNode }) {
  return <dl className="grid gap-3 sm:grid-cols-2">{children}</dl>;
}

function ListBlock({ label, items }: { items: string[]; label: string; }) {
  const hasItems = items.length > 0;
  const isEmpty = !hasItems;
  const emptyNote = `No ${label.toLowerCase()} recorded.`;
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-foreground">{label}</p>
      {hasItems && (
        <ul className="space-y-2">
          {items.map((item) => (
            <ReferenceItem key={item}>{item}</ReferenceItem>
          ))}
        </ul>
      )}
      {isEmpty && <p className="text-sm text-muted-foreground">{emptyNote}</p>}
    </div>
  );
}

/** Renders the full lesson reference sheet inside the packet drawer. */
export function ReferenceSheetContent({
  referenceSheet,
}: {
  referenceSheet: EvaluationReferenceSheet;
}) {
  const previousKnowledge = referenceSheet.entry_behaviour ?? [];
  const evaluation = referenceSheet.evaluation ?? [];
  return (
    <ReferenceLayout>
      <ContextPairs>
        <ContextRow label="Subject" value={referenceSheet.subject} />
        <ContextRow label="Class" value={referenceSheet.grade} />
        <ContextRow label="Term" value={referenceSheet.term} />
        <ContextRow label="Topic" value={referenceSheet.topic} />
        <ContextRow label="Subtopic" value={referenceSheet.subtopic} />
        <ContextRow label="Theme" value={referenceSheet.theme} />
      </ContextPairs>

      <ListBlock items={referenceSheet.curriculum_objectives} label="Curriculum objectives" />
      <ListBlock items={previousKnowledge} label="Previous knowledge" />
      <ListBlock items={referenceSheet.lesson_sequence} label="Lesson sequence" />
      <ListBlock items={referenceSheet.instructional_materials} label="Instructional materials" />
      <ListBlock items={evaluation} label="Evaluation" />
    </ReferenceLayout>
  );
}
