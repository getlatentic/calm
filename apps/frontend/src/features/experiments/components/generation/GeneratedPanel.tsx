import type { GeneratedPanelProps } from "./types";

import { assertNever } from "../../lib/assertNever";
import { describeGeneration, type ExecutionView, readExecution } from "../../lib/generationState";
import { executionErrorMessage, shortExecutionId } from "../../services/executionError";
import { FailedNotice, PartialFailureNotice } from "./FailureNotices";
import { GenerationCard } from "./GenerationCard";
import { GenerationProgress } from "./GenerationProgress";
import { SucceededActions } from "./SucceededActions";
import { TeacherGate } from "./TeacherGate";

type ExecutionDetailsProps = GeneratedPanelProps & { view: ExecutionView };

/** What an execution's state calls for: progress, a failure notice, or the next actions. */
function ExecutionDetails({ view, ...props }: ExecutionDetailsProps) {
  const { hypothesis, latest, exportedPackets = null, exportFailed = false } = props;
  const showTeacherGate = hypothesis === "H1";

  switch (view.kind) {
    case "failed":
      return (
        <FailedNotice
          hypothesis={hypothesis}
          isGenerating={props.isGenerating}
          message={executionErrorMessage(latest)}
          onGenerate={props.onGenerate}
        />
      );
    case "other":
      return null;
    case "partial":
      return <PartialFailureNotice failedConditions={view.failedConditions} />;
    case "running":
      return <GenerationProgress progress={props.liveProgress} />;
    case "succeeded":
      return (
        <>
          {showTeacherGate && (
            <TeacherGate accepted={Boolean(props.readiness.base_pack_approved)} baseHref={props.baseHref} />
          )}
          <SucceededActions
            hypothesis={hypothesis}
            packets={{ isExporting: props.isExporting, exportedPackets, exportFailed, onExport: props.onExport }}
            onGenerate={props.onGenerate}
          />
        </>
      );
    default:
      return assertNever(view);
  }
}

/** An execution exists: its state, then what that state calls for. */
export function GeneratedPanel(props: GeneratedPanelProps) {
  const { hypothesis, latest, failedConditions = [] } = props;
  const view = readExecution(latest, failedConditions);
  const { label, tone } = describeGeneration(view, hypothesis);
  return (
    <GenerationCard hypothesis={hypothesis} state={label} tone={tone}>
      <p className="font-mono text-xs text-muted-foreground" title={latest.execution_id}>
        Attempt {latest.attempt_number} · {shortExecutionId(latest.execution_id)}
      </p>
      <ExecutionDetails {...props} view={view} />
    </GenerationCard>
  );
}
