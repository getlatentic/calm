import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Section } from "@/shared/components/ui/Section";

import type { ExperimentExecution, ExperimentConditionRun } from "../../lib/experiments";
import type { ConditionsView } from "../../lib/hypothesisLab";
import { assertNever } from "../../lib/assertNever";
import {
  ExperimentConditionGrid,
  type ConditionGridContext,
  type ConditionPacks,
  type ConditionRetry,
} from "../ExperimentConditionGrid";
import { ExperimentExecutionHistory } from "../ExperimentExecutionHistory";
import { StudyDraws } from "../StudyDraws";

type LabConditionsProps = {
  view: ConditionsView;
  runs: ExperimentConditionRun[];
  context: ConditionGridContext;
  retry: ConditionRetry;
  packs: ConditionPacks;
};

/** H1's condition packs: a study's draws, or the conditions of the latest generation. */
export function LabConditions({ view, runs, context, retry, packs }: LabConditionsProps) {
  switch (view.kind) {
    case "study":
      return (
        <StudyDraws
          draws={view.draws}
          experimentBaseHref={context.experimentBaseHref}
          onExportPack={packs.exportPack}
          exportingArtefactId={packs.exportingArtefactId}
        />
      );
    case "grid":
      return (
        <Section title="Conditions" aside="C0–C3, and C4 once the teacher has reviewed it">
          <ExperimentConditionGrid runs={runs} context={context} retry={retry} packs={packs} />
        </Section>
      );
    case "none":
      return null;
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
          onSelect={() => undefined}
          selectedExecutionId={null}
          title="Older attempts"
        />
      </CollapsibleContent>
    </Collapsible>
  );
}
