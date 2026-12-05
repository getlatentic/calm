import { Section } from "@/shared/components/ui/Section";

import type { Hypothesis } from "../../lib/experiments";
import type { HypothesisLab as ReadyLab } from "../../hooks/useHypothesisLab";
import { labLayout } from "../../lib/labLayout";
import { ExperimentFocalLearnerPicker } from "../ExperimentFocalLearnerPicker";
import { ExperimentPacketTable } from "../ExperimentPacketTable";
import { H2LearnerTable } from "../H2LearnerTable";
import { LabConditions, PreviousAttempts } from "./LabConditions";
import { LabLane, LaneIntro } from "./LabLane";

type HypothesisLabProps = {
  hypothesis: Hypothesis;
  lab: Extract<ReadyLab, { kind: "ready" }>;
};

/** One lab lane once its experiment has loaded. */
export function HypothesisLab({ hypothesis, lab }: HypothesisLabProps) {
  const { experiment, lane, conditions, executions, latest, baseHref } = lab;
  const layout = labLayout({ hypothesis, lane, conditions, executions, latest, experiment });
  return (
    <div className="flex w-full flex-col gap-6 py-4">
      {layout.showIntro && <LaneIntro hypothesis={hypothesis} />}

      <LabLane
        lane={lane}
        experimentId={experiment.experiment_id}
        planVersionId={experiment.plan_version_id}
        baselineApprovedBy={experiment.baseline_approved_by}
        generation={lab.generation}
      />

      {layout.showFocalPicker && (
        <ExperimentFocalLearnerPicker
          candidates={layout.candidates}
          isSaving={lab.focal.isSaving}
          onSave={lab.focal.save}
          selectedLearnerIds={lab.focal.selectedLearnerIds}
        />
      )}

      {layout.showLearnerTable && (
        <H2LearnerTable
          focalCases={layout.focalCases}
          runs={layout.runs}
          experimentBaseHref={baseHref}
        />
      )}

      <LabConditions
        view={conditions}
        runs={layout.runs}
        context={{ experimentBaseHref: baseHref, c4Approved: experiment.readiness.base_pack_approved }}
        retry={lab.retry}
        packs={lab.packs}
      />

      {layout.showPackets && (
        <Section title={layout.packetsTitle} aside={layout.packetsAside}>
          <ExperimentPacketTable packets={layout.packets} experimentBaseHref={baseHref} />
        </Section>
      )}

      {layout.showPreviousAttempts && <PreviousAttempts older={layout.olderAttempts} />}
    </div>
  );
}
