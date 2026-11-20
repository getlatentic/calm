import { Link } from "@/shared/router";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { ExperimentExecution, executionStatusTone } from "../lib/experiments";
import {
  executionErrorMessage,
  shortExecutionId,
} from "../services/executionError";

const STATUS_BADGE_CLASS: Record<string, string> = {
  danger: "bg-destructive/10 text-destructive",
  warning: "bg-warning/10 text-warning",
  success: "bg-success/10 text-success",
};

type ExperimentExecutionHistoryProps = {
  executions: ExperimentExecution[];
  selectedExecutionId: string | null;
  onSelect: (executionId: string) => void;
  title?: string;
  backHref?: string;
};

export function ExperimentExecutionHistory({
  executions,
  selectedExecutionId,
  onSelect,
  title = "Attempts by hypothesis",
  backHref,
}: ExperimentExecutionHistoryProps) {
  return (
    <Card><CardContent>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Execution history
          </p>
          <h3 className="text-lg font-semibold text-foreground">
            {title}
          </h3>
        </div>
        <span className="text-sm text-muted-foreground">{executions.length} executions</span>
      </div>

      {executions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No executions have been launched yet.
        </p>
      ) : (
        <div className="space-y-3">
          {executions.map((execution) => {
            const active = execution.execution_id === selectedExecutionId;
            const tone = executionStatusTone(execution.status);
            const badgeClass = STATUS_BADGE_CLASS[tone] ?? "bg-muted text-muted-foreground";
            // Whether to show an error block is driven by status, not by the
            // presence/content of the raw message.
            const errorMessage = executionErrorMessage(execution);
            return (
              <div
                key={execution.execution_id}
                className={`w-full rounded-2xl border transition ${
                  active
                    ? "border-primary bg-accent"
                    : "border-border bg-card"
                }`}
              >
                {/* Clickable header selects this execution. Kept as its own
                    button so the error disclosure below (interactive) isn't
                    nested inside another interactive element. */}
                <Button
                  variant="ghost"
                  onClick={() => onSelect(execution.execution_id)}
                  className="h-auto w-full flex-wrap justify-between gap-3 whitespace-normal rounded-2xl px-4 py-3 text-left font-normal"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {execution.hypothesis} · Attempt {execution.attempt_number}
                    </p>
                    <p
                      className="font-mono text-xs text-muted-foreground"
                      title={execution.execution_id}
                    >
                      {shortExecutionId(execution.execution_id)}
                    </p>
                  </div>
                  <span
                    className={`rounded-none px-3 py-1 text-xs font-semibold capitalize ${badgeClass}`}
                  >
                    {execution.status}
                  </span>
                </Button>
                <div className="px-4 pb-3 text-xs text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-3">
                    <span>Focal cases: {execution.focal_cases?.length ?? 0}</span>
                  </div>
                  {errorMessage ? (
                    <div className="mt-2 space-y-1">
                      <p className="text-destructive">{errorMessage}</p>
                      {execution.error_message ? (
                        <Collapsible>
                          <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground">
                            Technical details
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-none border border-border bg-muted p-2 font-mono text-[11px] text-muted-foreground">
                              {execution.error_message}
                            </pre>
                          </CollapsibleContent>
                        </Collapsible>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
          {backHref && (
            <div className="pt-2">
              <Link
                className="text-sm font-semibold text-primary hover:underline"
                href={backHref}
              >
                Back to list
              </Link>
            </div>
          )}
        </div>
      )}
    </CardContent></Card>
  );
}
