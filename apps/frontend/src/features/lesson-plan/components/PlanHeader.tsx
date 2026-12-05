import { Button } from "@/shared/components/ui/button";
import { Row } from "@/shared/components/ui/Layout";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";

import { planSubtitle } from "../lib/planSummary";
import { PlanMenu, type PlanMenuItem } from "./PlanMenu";
import { TitleBar } from "./PlanParts";

/** The lesson's name and facts, with the ways to change the plan on the right. */
export function PlanHeader({
  sessionPlan,
  menu,
  onEdit,
}: {
  menu: PlanMenuItem[];
  /** Offered only while the plan can still be edited by hand. */
  onEdit?: () => void;
  sessionPlan: PlanGenerationResponse["session_plan"];
}) {
  const title = sessionPlan.subtopic ?? sessionPlan.topic ?? "Lesson plan";
  return (
    <TitleBar
      aside={
        <Row className="shrink-0" gap={2}>
          {onEdit && (
            <Button size="sm" variant="secondary" onClick={onEdit}>
              Edit
            </Button>
          )}
          <PlanMenu items={menu} />
        </Row>
      }
      subtitle={planSubtitle(sessionPlan)}
      title={title}
    />
  );
}
