import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Section } from "@/shared/components/ui/Section";

import type { ExperimentConditionRun, ExperimentExecution } from "../../lib/experiments";
import type { ConditionsView } from "../../lib/hypothesisLab";

import { assertNever } from "../../lib/assertNever";
import {
  type ConditionGridContext,
  type ConditionPacks,
  type ConditionRetry,
  ExperimentConditionGrid,
} from "../ExperimentConditionGrid";
import { ExperimentExecutionHistory } from "../ExperimentExecutionHistory";
import { StudyDraws } from "../StudyDraws";

type LabConditionsProps = {
  context: ConditionGridContext;
  packs: ConditionPacks;
  retry: ConditionRetry;
  runs: ExperimentConditionRun[];
  view: ConditionsView;
};

/** H1's condition packs: a study's draws, or the conditions of the latest generation. */
export function LabConditions({ view, runs, context, retry, packs }: LabConditionsProps) {
  switch (view.kind) {
    case "grid":
      return (
        <Section aside="C0–C3, and C4 once the teacher has reviewed it" title="Conditions">
          <ExperimentConditionGrid context={context} packs={packs} retry={retry} runs={runs} />
        </Section>
      );
    case "none":
      return null;
    case "study":
      return (
        <StudyDraws
          draws={view.draws}
          experimentBaseHref={context.experimentBaseHref}
          exportingArtefactId={packs.exportingArtefactId}
          onExportPack={packs.exportPack}
        />
      );
    default:
      return assertNever(view);
  }
}

/** Earlier attempts, collapsed: only the latest attempt is used for results. */
export function PreviousAttempts({ older }: { older: ExperimentExecution[] }) {
  return (
    <Collapsible className="rounded-none border border-dashed border-border px-4 py-2 text-sm">
      <CollapsibleTrigger className="cursor-pointer text-left font-semibold text-foreground">
        Previous attempts ({older.length})
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="mt-1 mb-2 text-xs text-muted-foreground">
          Only the latest attempt is used for results. Older attempts are kept for provenance.
        </p>
        <ExperimentExecutionHistory
          executions={older}
          selectedExecutionId={null}
          title="Older attempts"
          onSelect={() => undefined}
        />
      </CollapsibleContent>
    </Collapsible>
  );
}
