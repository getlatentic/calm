import { Button } from "@/shared/components/ui/button";

import type { ExperimentReadiness, Hypothesis } from "../../lib/experiments";

import {
  blockedReason,
  conditionLabelOf,
  describeGeneration,
  teacherOwns,
} from "../../lib/generationState";
import { GenerationCard } from "./GenerationCard";

const TEACHER_OWNED_INTRO =
  "C0–C3 generate together with the class revision note when the teacher runs “Create the class revision note.” C3’s pack then goes to the teacher to review/approve — that approval is the C4 gate.";

type NotGeneratedPanelProps = {
  hypothesis: Hypothesis;
  isGenerating: boolean;
  onGenerate: () => void;
  readiness: ExperimentReadiness;
};

/** Before any execution: H1 waits on the teacher, H2 offers the launch once it is unblocked. */
export function NotGeneratedPanel({
  hypothesis,
  readiness,
  isGenerating,
  onGenerate,
}: NotGeneratedPanelProps) {
  const { label, tone } = describeGeneration({ kind: "none" }, hypothesis);
  const blocked = blockedReason(hypothesis, readiness);
  const conditions = conditionLabelOf(hypothesis);
  const teacherOwned = teacherOwns(hypothesis);
  const intro = teacherOwned ? TEACHER_OWNED_INTRO : `Generate ${conditions} for each focal learner.`;
  const canGenerate = !blocked && !teacherOwned;
  return (
    <GenerationCard hypothesis={hypothesis} state={label} tone={tone}>
      <p className="text-sm text-muted-foreground">
        {intro}
      </p>
      {blocked && <p className="text-sm text-destructive">{blocked}</p>}
      {canGenerate && (
        <Button isLoading={isGenerating} onClick={onGenerate}>
          Generate {conditions}
        </Button>
      )}
    </GenerationCard>
  );
}
