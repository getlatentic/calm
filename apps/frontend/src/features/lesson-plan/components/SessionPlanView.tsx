import { useRef } from "react";
import { LessonStepStructured } from "@calm/react";
import { Stack } from "@/shared/components/ui/Layout";

import { useTypesetMath } from "../hooks/useTypesetMath";

import { PlanContent } from "./PlanParts";
import { PlanContext, PlanObjectives } from "./PlanOverview";
import { PlanFacts } from "./PlanFacts";
import { PlanStepCard } from "./PlanStepCard";

/** Metadata fields displayed in the session plan header. */
type SessionPlanMetadata = {
  subject?: string;
  grade?: string;
  term?: string;
  week?: number;
  topic?: string;
  subtopic?: string;
  track?: string;
}

/** The structured session plan content from the API. */
export type SessionPlanData = {
  steps: LessonStepStructured[];
  curriculum_objectives?:
    | {
        curriculum_objective_id: string;
        objective_text: string;
        objective_order: number;
      }[]
    | null;
  lesson_plan_objectives?:
    | {
        lesson_objective_id: string;
        objective_text: string;
        objective_order: number;
        curriculum_objective_id: string;
        curriculum_objective_text: string;
        kc_type: "concept" | "procedure" | "representation";
        kc_focus: string;
        source_form?: string | null;
        target_form?: string | null;
      }[]
    | null;
  theme?: string | null;
  entry_behaviour?: string[] | null;
  instructional_materials?: string[] | null;
  references?: string[] | null;
}

/**
 * Renders a session plan as a document in NERDC format: its objectives, the rest of the plan's
 * context on one line that opens, then every step, open.
 */
export function SessionPlanView({
  sessionPlan,
  metadata,
}: {
  sessionPlan: SessionPlanData;
  metadata?: SessionPlanMetadata;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const {steps} = sessionPlan;

  useTypesetMath(containerRef, sessionPlan);

  return (
    <PlanContent contentRef={containerRef} scrolls>
      {metadata && <PlanFacts metadata={metadata} />}

      <PlanObjectives sessionPlan={sessionPlan} />
      <PlanContext sessionPlan={sessionPlan} />

      <Stack gap={3} as="section" label="Steps">
        <h3 className="text-base font-semibold text-foreground">
          Steps{" "}
          <span className="font-normal text-muted-foreground/70">· {steps.length}</span>
        </h3>
        {steps.map((step, index) => (
          <PlanStepCard key={step.step_id} step={step} index={index} />
        ))}
      </Stack>
    </PlanContent>
  );
}
