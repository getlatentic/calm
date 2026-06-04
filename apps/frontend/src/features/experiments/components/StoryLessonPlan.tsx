"use client";

import { ContentBlockRenderer } from "@/shared/components/renderer/ContentBlockRenderer";
import { SourceReferences } from "@/shared/components/references/SourceReferences";
import { Badge } from "@/shared/components/ui/Badge";

import { ExperimentStoryLessonPlan } from "../lib/experiments";

/** A labelled list of plain-string plan fields (materials, references, …). */
function FieldList({ label, items }: { label: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">{label}</p>
      <ul className="mt-1 space-y-1 text-sm text-(--ink)">
        {items.map((item, index) => (
          <li key={index}>• {item}</li>
        ))}
      </ul>
    </div>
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
    return <p className="text-sm italic text-(--muted)">Lesson plan not available.</p>;
  }
  const objectives = plan.lesson_plan_objectives ?? [];
  const steps = plan.steps ?? [];

  return (
    <div className="space-y-5">
      {objectives.length > 0 ? (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
            Lesson objectives
          </p>
          <ul className="mt-1 space-y-1 text-sm text-(--ink)">
            {objectives.map((objective) => (
              <li key={objective.lesson_objective_id ?? objective.objective_text}>
                • {objective.objective_text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <FieldList label="Entry behaviour" items={plan.entry_behaviour} />
        <FieldList label="Instructional materials" items={plan.instructional_materials} />
      </div>

      {plan.references?.length ? (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
            References
          </p>
          <div className="mt-1">
            <SourceReferences references={plan.references} />
          </div>
        </div>
      ) : null}

      {steps.length > 0 ? (
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
            Teaching steps
          </p>
          {steps.map((step) => (
            <div key={step.step_id} className="rounded-xl border border-(--line) bg-(--surface) p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-(--ink)">{step.title}</span>
                {step.step_kind ? <Badge variant="outline">{step.step_kind}</Badge> : null}
              </div>
              {(step.blocks ?? []).length > 0 ? (
                <div className="space-y-2">
                  {(step.blocks ?? []).map((block, index) => (
                    <ContentBlockRenderer key={block.id ?? `${step.step_id}-${index}`} block={block} />
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
