import type { ReactNode } from "react";

import { ClassTestText } from "@calm/react";

import { Badge } from "@/shared/components/ui/badge";

import { DiagnosticObjectiveQuestions } from "../lib/experiments";
import { numbered } from "../lib/journeyDeck";
import { Stack } from "./ExperimentLayout";
import { Note } from "./ExperimentText";

type Item = DiagnosticObjectiveQuestions["items"][number];

function Option({ letter, text }: { letter: string; text: string }) {
  return (
    <li className="flex gap-1">
      <span className="font-semibold">{letter}.</span>
      <ClassTestText text={text} />
    </li>
  );
}

function Question({ item, number }: { item: Item; number: number }) {
  return (
    <div className="rounded-xl border border-border bg-stone-50/50 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex gap-1 text-sm font-medium text-foreground">
          <span>Q{number}.</span>
          <ClassTestText text={item.stem} />
        </div>
        {item.difficulty && <Badge variant="outline">{item.difficulty}</Badge>}
      </div>
      <ul className="mt-2 space-y-1 text-sm text-foreground">
        {Object.entries(item.options).map(([key, text]) => (
          <Option key={key} letter={key} text={text} />
        ))}
      </ul>
    </div>
  );
}

function ObjectiveQuestions({
  objective,
  children,
}: {
  children: ReactNode;
  objective: DiagnosticObjectiveQuestions;
}) {
  const heading = objective.objective_text ?? objective.lesson_objective_id;
  return (
    <section className="space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {heading}
      </h4>
      {children}
    </section>
  );
}

/** Renders the lesson's MCQ diagnostic (the questions the student answered). */
export function JourneyDiagnostic({
  objectives,
}: {
  objectives: DiagnosticObjectiveQuestions[];
}) {
  if (objectives.length === 0) {
    return <Note italic>No diagnostic generated for this lesson.</Note>;
  }
  return (
    <Stack gap={4}>
      {objectives.map((objective) => (
        <ObjectiveQuestions key={objective.lesson_objective_id} objective={objective}>
          {numbered(objective.items).map(({ item, number }) => (
            <Question key={item.item_id} item={item} number={number} />
          ))}
        </ObjectiveQuestions>
      ))}
    </Stack>
  );
}
