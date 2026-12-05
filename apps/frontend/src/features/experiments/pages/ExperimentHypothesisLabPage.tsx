import { assertNever } from "@/shared/lib/assertNever";

import type { Hypothesis } from "../lib/experiments";

import { HypothesisLab } from "../components/lab/HypothesisLab";
import { LabLoading, LabMissing } from "../components/lab/LabStates";
import { useHypothesisLab } from "../hooks/useHypothesisLab";

type ExperimentHypothesisLabPageProps = {
  experimentId: string;
  hypothesis: Hypothesis;
};

/**
 * One researcher lab lane (H1 or H2), built around the generation flow: one canonical
 * generation (the latest attempt), its teacher gate, and the condition packs it produced.
 * Prior attempts are collapsed into a history.
 */
export function ExperimentHypothesisLabPage({
  experimentId,
  hypothesis,
}: ExperimentHypothesisLabPageProps) {
  const lab = useHypothesisLab(experimentId, hypothesis);
  switch (lab.kind) {
    case "loading":
      return <LabLoading hypothesis={hypothesis} />;
    case "missing":
      return <LabMissing hypothesis={hypothesis} />;
    case "ready":
      return <HypothesisLab hypothesis={hypothesis} lab={lab} />;
    default:
      return assertNever(lab);
  }
}
