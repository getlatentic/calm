import { useRef, useState } from "react";

import { SourceReferences } from "@/shared/components/references/SourceReferences";

import { useTypesetMath } from "../hooks/useTypesetMath";
import { PlanStepRow } from "./PlanStepRow";
import { PlanTimeline } from "./PlanTimeline";
import type { SessionPlanData } from "./SessionPlanView";

const OVERLINE =
  "text-[11px] font-semibold uppercase tracking-[0.12em] text-(--faint)";

function BasisRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1 sm:grid-cols-[180px_1fr] sm:gap-4">
      <dt className="text-xs text-(--ink-2)">{label}</dt>
      <dd className="text-sm text-(--ink)">{children}</dd>
    </div>
  );
}

/** What the lesson sets out to do, what it draws on, and its steps. */
export function PlanDocument({
  sessionPlan,
}: {
  sessionPlan: SessionPlanData;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState<string | null>(
    sessionPlan.steps[0]?.step_id ?? null,
  );
  useTypesetMath(containerRef, sessionPlan);

  const objectives = (
    sessionPlan.lesson_plan_objectives?.length
      ? sessionPlan.lesson_plan_objectives
      : (sessionPlan.curriculum_objectives ?? [])
  ).map((objective) => objective.objective_text);
  const entry = sessionPlan.entry_behaviour ?? [];
  const materials = sessionPlan.instructional_materials ?? [];
  const references = sessionPlan.references ?? [];
  const goTo = (stepId: string) => {
    setSelected(stepId);
    document
      .getElementById(`step-${stepId}`)
      ?.scrollIntoView({ block: "start" });
  };

  return (
    <div
      ref={containerRef}
      id="lesson-plan-content"
      className="flex flex-col gap-6"
    >
      {objectives.length > 0 ? (
        <section aria-label="Objectives" className="flex flex-col gap-2">
          <h2 className={OVERLINE}>Objectives</h2>
          <ul className="flex flex-col gap-1">
            {objectives.map((text, at) => (
              <li key={at} className="flex gap-2 text-sm text-(--ink)">
                <span aria-hidden="true" className="text-(--ink-2)">
                  ▪
                </span>
                {text}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {entry.length || materials.length || references.length ? (
        <section
          aria-label="Basis for the plan"
          className="flex flex-col gap-2"
        >
          <h2 className={OVERLINE}>Basis for the plan</h2>
          <dl className="flex flex-col gap-2">
            {entry.length ? (
              <BasisRow label="Students already know">
                {entry.join(", ")}
              </BasisRow>
            ) : null}
            {materials.length ? (
              <BasisRow label="Materials">{materials.join(", ")}</BasisRow>
            ) : null}
            {references.length ? (
              <BasisRow label="Sources">
                <SourceReferences references={references} />
              </BasisRow>
            ) : null}
          </dl>
        </section>
      ) : null}

      <PlanTimeline
        steps={sessionPlan.steps}
        selected={selected}
        onSelect={goTo}
      />

      <section
        aria-label="Steps"
        className="flex flex-col divide-y divide-(--line)"
      >
        {sessionPlan.steps.map((step) => (
          <PlanStepRow key={step.step_id} step={step} />
        ))}
      </section>
    </div>
  );
}
