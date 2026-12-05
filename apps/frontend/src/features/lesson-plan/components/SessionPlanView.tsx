import { LessonStepStructured } from "@calm/react";
import { useRef } from "react";

import { Stack } from "@/shared/components/ui/Layout";

import { useTypesetMath } from "../hooks/useTypesetMath";
import { PlanFacts } from "./PlanFacts";
import { PlanContext, PlanObjectives } from "./PlanOverview";
import { PlanContent } from "./PlanParts";
import { PlanStepCard } from "./PlanStepCard";

/** Metadata fields displayed in the session plan header. */
type SessionPlanMetadata = {
  grade?: string;
  subject?: string;
  subtopic?: string;
  term?: string;
  topic?: string;
  track?: string;
  week?: number;
}

/** The structured session plan content from the API. */
export type SessionPlanData = {
  curriculum_objectives?:
    | null
    | {
        curriculum_objective_id: string;
        objective_order: number;
        objective_text: string;
      }[];
  entry_behaviour?: null | string[];
  instructional_materials?: null | string[];
  lesson_plan_objectives?:
    | null
    | {
        curriculum_objective_id: string;
        curriculum_objective_text: string;
        kc_focus: string;
        kc_type: "concept" | "procedure" | "representation";
        lesson_objective_id: string;
        objective_order: number;
        objective_text: string;
        source_form?: null | string;
        target_form?: null | string;
      }[];
  references?: null | string[];
  steps: LessonStepStructured[];
  theme?: null | string;
}

/**
 * Renders a session plan as a document in NERDC format: its objectives, the rest of the plan's
 * context on one line that opens, then every step, open.
 */
export function SessionPlanView({
  sessionPlan,
  metadata,
}: {
  metadata?: SessionPlanMetadata;
  sessionPlan: SessionPlanData;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const {steps} = sessionPlan;

  useTypesetMath(containerRef, sessionPlan);

  return (
    <PlanContent scrolls contentRef={containerRef}>
      {metadata && <PlanFacts metadata={metadata} />}

      <PlanObjectives sessionPlan={sessionPlan} />
      <PlanContext sessionPlan={sessionPlan} />

      <Stack as="section" gap={3} label="Steps">
        <h3 className="text-base font-semibold text-foreground">
          Steps{" "}
          <span className="font-normal text-muted-foreground/70">· {steps.length}</span>
        </h3>
        {steps.map((step, index) => (
          <PlanStepCard key={step.step_id} index={index} step={step} />
        ))}
      </Stack>
    </PlanContent>
  );
}
