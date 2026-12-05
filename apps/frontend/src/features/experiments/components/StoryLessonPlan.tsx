import type { ReactNode } from "react";

import { ContentBlockRenderer } from "@calm/react";

import { SourceReferences } from "@/shared/components/references/SourceReferences";

import { ExperimentStoryLessonPlan } from "../lib/experiments";
import { lessonPlanView, type PlanStep, stepBlocks } from "../lib/storyLessonPlan";
import { Stack } from "./ExperimentLayout";
import { Note } from "./ExperimentText";

type Plan = ExperimentStoryLessonPlan;
type Step = PlanStep;

function PlanField({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <div>
      <Note>{label}</Note>
      {children}
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-foreground">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

/** A labelled list of plain-string plan fields (materials, references, …). */
function FieldList({ label, items }: { items?: string[]; label: string; }) {
  if (!items || items.length === 0) return null;
  return (
    <PlanField label={label}>
      <BulletList items={items} />
    </PlanField>
  );
}

const objectiveKey = (objective: { lesson_objective_id?: null | string; objective_text?: string }) =>
  objective.lesson_objective_id ?? objective.objective_text;

function Objectives({ objectives }: { objectives: NonNullable<Plan["lesson_plan_objectives"]> }) {
  return (
    <PlanField label="Lesson objectives">
      <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm text-foreground">
        {objectives.map((objective) => (
          <li key={objectiveKey(objective)}>
            {objective.objective_text}
          </li>
        ))}
      </ol>
    </PlanField>
  );
}

function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

function References({ references }: { references: string[] }) {
  return (
    <PlanField label="References">
      <div className="mt-1">
        <SourceReferences references={references} />
      </div>
    </PlanField>
  );
}

function TeachingStep({ step }: { step: Step }) {
  const blocks = stepBlocks(step);
  const hasBlocks = blocks.length > 0;
  return (
    <section className="border-t border-border pt-3">
      <h4 className="mb-2 font-medium text-foreground">
        {step.title}
        {step.step_kind && (
          <span className="ml-2 text-sm font-normal text-muted-foreground">{step.step_kind}</span>
        )}
      </h4>
      {hasBlocks && (
        <Stack gap={2}>
          {blocks.map(({ key, block }) => (
            <ContentBlockRenderer key={key} block={block} />
          ))}
        </Stack>
      )}
    </section>
  );
}

function TeachingSteps({ steps }: { steps: Step[] }) {
  return (
    <Stack gap={4}>
      <Note>Teaching steps</Note>
      {steps.map((step) => (
        <TeachingStep key={step.step_id} step={step} />
      ))}
    </Stack>
  );
}

/**
 * Renders the teacher's authored lesson plan as the origin of the Experiment Story:
 * the lesson objectives, entry behaviour, materials and references, then the teaching
 * steps (each step's blocks via the shared ContentBlockRenderer). This is what the
 * teacher wrote, before any student artefact exists.
 */
export function StoryLessonPlan({ plan }: { plan: ExperimentStoryLessonPlan | null | undefined }) {
  if (!plan) {
    return <Note italic>Lesson plan not available.</Note>;
  }
  const view = lessonPlanView(plan);

  return (
    <div className="space-y-5">
      {view.showObjectives && <Objectives objectives={view.objectives} />}
      <FieldGrid>
        <FieldList items={plan.entry_behaviour} label="Entry behaviour" />
        <FieldList items={plan.instructional_materials} label="Instructional materials" />
      </FieldGrid>
      {view.showReferences && <References references={view.references} />}
      {view.showSteps && <TeachingSteps steps={view.steps} />}
    </div>
  );
}
