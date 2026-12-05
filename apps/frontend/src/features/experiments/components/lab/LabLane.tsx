import type { Hypothesis } from "../../lib/experiments";
import type { Lane } from "../../lib/hypothesisLab";
import type { GenerationPanelProps } from "../generation/types";

import { assertNever } from "../../lib/assertNever";
import { ExperimentGenerationPanel } from "../ExperimentGenerationPanel";
import { ExperimentPlanGate } from "../ExperimentPlanGate";

const LANE_INTRO: Record<Hypothesis, string> = {
  H1: "Curriculum alignment: C0–C3 against the approved baseline; C4 is the teacher-reviewed class note.",
  H2: "Personalisation: each focal learner's P0 base against their P1.",
};

type LabLaneProps = {
  baselineApprovedBy: null | string | undefined;
  experimentId: string;
  generation: GenerationPanelProps;
  lane: Lane;
  planVersionId: null | string;
};

/** The lab's main slot: a concluded note, the plan the teacher must freeze first, or generation. */
export function LabLane({
  lane,
  experimentId,
  planVersionId,
  baselineApprovedBy,
  generation,
}: LabLaneProps) {
  switch (lane.kind) {
    case "concluded":
      return lane.note ? <p className="text-sm text-muted-foreground">{lane.note}</p> : null;
    case "panel":
      return <ExperimentGenerationPanel {...generation} />;
    case "planGate":
      return (
        <ExperimentPlanGate
          baselineApprovedBy={baselineApprovedBy}
          experimentId={experimentId}
          planVersionId={planVersionId}
        />
      );
    default:
      return assertNever(lane);
  }
}

/** One line on what the lane measures; an ended experiment has no use for it. */
export function LaneIntro({ hypothesis }: { hypothesis: Hypothesis }) {
  return <p className="text-sm text-muted-foreground">{LANE_INTRO[hypothesis]}</p>;
}
