import type { ReactNode } from "react";

import { SourceReferences } from "@/shared/components/references/SourceReferences";

import type { SessionPlanData } from "./SessionPlanView";

import { planBasisOf } from "../lib/planBasis";

function ListHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-xs font-semibold text-muted-foreground/70 uppercase tracking-wider mb-2">
      {children}
    </h3>
  );
}

/** The curriculum's objectives and the plan's own, in a box with room for two columns. */
function ObjectivesBox({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-4 rounded-xl border border-border bg-white p-4 sm:grid-cols-2">
      {children}
    </div>
  );
}

function BasisBox({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Basis for the plan"
      className="rounded-xl border border-border bg-white p-4"
    >
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function TwoColumns({ children }: { children: ReactNode }) {
  return <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{children}</div>;
}

function ListSection({
  label,
  items,
  ids,
}: {
  ids?: (string | undefined)[];
  items: string[];
  label: string;
}) {
  return (
    <div>
      <ListHeading>{label}</ListHeading>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li
            key={i}
            className="text-sm text-muted-foreground flex gap-2"
            data-objective-id={ids?.[i]}
          >
            <span className="text-muted-foreground/70 shrink-0">&#8226;</span>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the lesson sets out to do: the curriculum's objectives and the plan's own. */
export function PlanObjectives({ sessionPlan }: { sessionPlan: SessionPlanData }) {
  const curriculum = sessionPlan.curriculum_objectives ?? [];
  const lesson = sessionPlan.lesson_plan_objectives ?? [];
  const hasCurriculum = curriculum.length > 0;
  const hasLesson = lesson.length > 0;
  if (!hasCurriculum && !hasLesson) return null;
  return (
    <ObjectivesBox>
      {hasCurriculum && (
        <ListSection
          items={curriculum.map((o) => o.objective_text)}
          label="Curriculum Objectives"
        />
      )}
      {hasLesson && (
        <ListSection
          ids={lesson.map((o) => o.lesson_objective_id)}
          items={lesson.map((o) => o.objective_text)}
          label="Lesson Plan Objectives"
        />
      )}
    </ObjectivesBox>
  );
}

/** What the lesson draws on: what students already know, the materials and the sources. */
export function PlanContext({ sessionPlan }: { sessionPlan: SessionPlanData }) {
  const basis = planBasisOf(sessionPlan);
  if (basis.isEmpty) return null;
  return (
    <BasisBox>
      <TwoColumns>
        {basis.hasEntry && (
          <ListSection items={basis.entry} label="Students already know" />
        )}
        {basis.hasMaterials && (
          <ListSection items={basis.materials} label="Materials" />
        )}
      </TwoColumns>
      {basis.hasReferences && (
        <div>
          <ListHeading>Sources</ListHeading>
          <SourceReferences references={basis.references} />
        </div>
      )}
    </BasisBox>
  );
}
