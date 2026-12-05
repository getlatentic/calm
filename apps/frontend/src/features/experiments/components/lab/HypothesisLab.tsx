import { Section } from "@/shared/components/ui/Section";

import type { HypothesisLab as ReadyLab } from "../../hooks/useHypothesisLab";
import type { Hypothesis } from "../../lib/experiments";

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
        baselineApprovedBy={experiment.baseline_approved_by}
        experimentId={experiment.experiment_id}
        generation={lab.generation}
        lane={lane}
        planVersionId={experiment.plan_version_id}
      />

      {layout.showFocalPicker && (
        <ExperimentFocalLearnerPicker
          candidates={layout.candidates}
          isSaving={lab.focal.isSaving}
          selectedLearnerIds={lab.focal.selectedLearnerIds}
          onSave={lab.focal.save}
        />
      )}

      {layout.showLearnerTable && (
        <H2LearnerTable
          experimentBaseHref={baseHref}
          focalCases={layout.focalCases}
          runs={layout.runs}
        />
      )}

      <LabConditions
        context={{ experimentBaseHref: baseHref, c4Approved: experiment.readiness.base_pack_approved }}
        packs={lab.packs}
        retry={lab.retry}
        runs={layout.runs}
        view={conditions}
      />

      {layout.showPackets && (
        <Section aside={layout.packetsAside} title={layout.packetsTitle}>
          <ExperimentPacketTable experimentBaseHref={baseHref} packets={layout.packets} />
        </Section>
      )}

      {layout.showPreviousAttempts && <PreviousAttempts older={layout.olderAttempts} />}
    </div>
  );
}
