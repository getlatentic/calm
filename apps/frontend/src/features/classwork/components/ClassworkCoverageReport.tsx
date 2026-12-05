import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

import type { ClassworkCoverage, ClassworkObjectiveCoverage } from "../api/manualClasswork";

import { coverageHeading, gapsText, itemCountText, objectiveLabel } from "../classworkText";
import { BackToLessonPreparation } from "./BackToLessonPreparation";
import { SectionLabel } from "./SectionLabel";

function ObjectiveList({ children }: { children: ReactNode }) {
  return <ul className="space-y-1 text-sm">{children}</ul>;
}

function ObjectiveLine({ children }: { children: ReactNode }) {
  return <li className="flex items-center justify-between gap-3">{children}</li>;
}

function ObjectiveStatus({ objective }: { objective: ClassworkObjectiveCoverage }) {
  if (objective.has_items) {
    return <span className="text-muted-foreground">{itemCountText(objective.item_count)}</span>;
  }
  return <span className="font-semibold text-warning">no items — no diagnostic signal</span>;
}

export function ClassworkCoverageReport({
  coverage,
  objectiveText,
  experimentId,
}: {
  coverage: ClassworkCoverage;
  experimentId: string;
  objectiveText: Map<string, null | string | undefined>;
}) {
  const gaps = coverage.objectives_without_items.length;
  const hasGaps = gaps > 0;
  return (
    <Card as="section">
      <CardContent className="space-y-3">
        <SectionLabel>{coverageHeading(coverage)}</SectionLabel>
        <ObjectiveList>
          {coverage.objectives.map((objective) => (
            <ObjectiveLine key={objective.lesson_objective_id}>
              <span className="text-muted-foreground">{objectiveLabel(objectiveText, objective)}</span>
              <ObjectiveStatus objective={objective} />
            </ObjectiveLine>
          ))}
        </ObjectiveList>
        {hasGaps && <p className="text-xs text-warning">{gapsText(gaps)}</p>}
        <BackToLessonPreparation experimentId={experimentId} />
      </CardContent>
    </Card>
  );
}
