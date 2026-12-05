import type { ReactNode } from "react";

import { ClassTestText } from "@calm/react";

import { numbered } from "@/shared/lib/numbered";

import type {
  DiagnosticObjectiveQuestions,
  DiagnosticQuestions,
} from "../../lib/experiments";

import { Panel } from "./Panel";
import { Eyebrow, MutedText } from "./Text";

/** The page around a read-only exit assessment. */
export function AssessmentLayout({ children }: { children: ReactNode }) {
  return <main className="flex w-full flex-col gap-3 py-2">{children}</main>;
}

/** The subject, topic and subtopic the assessment is for, or null when none is known. */
export function assessmentPlace(diagnostic: DiagnosticQuestions): null | string {
  if (!diagnostic.subject && !diagnostic.topic) return null;
  return [diagnostic.subject, diagnostic.topic, diagnostic.subtopic].filter(Boolean).join(" · ");
}

/** What the page is, why it has no answers, and where in the curriculum it sits. */
export function AssessmentHeader({ place }: { place: null | string }) {
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-2">
      <div>
        <Eyebrow size="normal" tone="muted">
          Exit assessment · read only
        </Eyebrow>
        <MutedText>
          The MCQ items students take after the lesson. View only — answers are intentionally
          not shown (no answer key in this payload); the per-student responses live in the
          workflow row above.
        </MutedText>
      </div>
      {place && <p className="text-xs text-muted-foreground">{place}</p>}
    </header>
  );
}

function QuestionRow({
  item,
  number,
}: {
  item: DiagnosticObjectiveQuestions["items"][number];
  number: number;
}) {
  return (
    <li className="border-l-2 border-border pl-3">
      <div className="flex items-baseline gap-2 text-sm text-foreground">
        <span className="font-mono text-xs text-muted-foreground">Q{number}</span>
        <ClassTestText text={item.stem} />
      </div>
      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
        {Object.entries(item.options).map(([key, value]) => (
          <li key={key} className="flex gap-2">
            <span className="font-semibold text-foreground">{key}.</span>
            <ClassTestText text={value} />
          </li>
        ))}
      </ul>
      {item.difficulty && <MutedText className="mt-1 text-xs">Difficulty: {item.difficulty}</MutedText>}
    </li>
  );
}

/** One lesson objective and the questions that test it. */
function ObjectiveCard({
  objective,
  number,
}: {
  number: number;
  objective: DiagnosticObjectiveQuestions;
}) {
  const objectiveText = objective.objective_text ?? objective.lesson_objective_id;
  return (
    <Panel className="space-y-3">
      <header className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Objective {number}
        </p>
        <p className="text-sm font-semibold text-foreground">
          {objectiveText}
        </p>
      </header>
      <ol className="space-y-3">
        {numbered(objective.items).map(({ item, number: questionNumber }) => (
          <QuestionRow key={item.item_id} item={item} number={questionNumber} />
        ))}
      </ol>
    </Panel>
  );
}

/** The objectives of the assessment, numbered from one. */
export function ObjectiveList({ objectives }: { objectives: DiagnosticObjectiveQuestions[] }) {
  return (
    <div className="space-y-3">
      {numbered(objectives).map(({ item, number }) => (
        <ObjectiveCard key={item.lesson_objective_id} number={number} objective={item} />
      ))}
    </div>
  );
}
