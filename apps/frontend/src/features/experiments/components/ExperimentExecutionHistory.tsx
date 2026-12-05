import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Link } from "@/shared/router";

import { executionStatusTone, ExperimentExecution } from "../lib/experiments";
import {
  executionErrorMessage,
  shortExecutionId,
} from "../services/executionError";
import { StatusPill, type StatusTone } from "./Chip";
import { Stack } from "./ExperimentLayout";
import { CardHeading, Eyebrow, Note } from "./ExperimentText";

const STATUS_TONE: Record<string, StatusTone> = {
  danger: "danger",
  warning: "warning",
  success: "success",
};

type ExperimentExecutionHistoryProps = {
  backHref?: string;
  executions: ExperimentExecution[];
  onSelect: (executionId: string) => void;
  selectedExecutionId: null | string;
  title?: string;
};

function HistoryHeader({ title, count }: { count: number; title: string; }) {
  return (
    <header className="mb-4 flex items-center justify-between gap-3">
      <div>
        <Eyebrow>Execution history</Eyebrow>
        <CardHeading>{title}</CardHeading>
      </div>
      <span className="text-sm text-muted-foreground">{count} executions</span>
    </header>
  );
}

function ExecutionCard({ active, children }: { active: boolean; children: ReactNode }) {
  const surface = active ? "border-primary bg-accent" : "border-border bg-card";
  return <li className={`w-full rounded-2xl border transition ${surface}`}>{children}</li>;
}

function SelectExecution({
  execution,
  onSelect,
}: {
  execution: ExperimentExecution;
  onSelect: (executionId: string) => void;
}) {
  const tone = STATUS_TONE[executionStatusTone(execution.status)] ?? "muted";
  return (
    <Button
      className="h-auto w-full flex-wrap justify-between gap-3 whitespace-normal rounded-2xl px-4 py-3 text-left font-normal"
      variant="ghost"
      onClick={() => onSelect(execution.execution_id)}
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">
          {execution.hypothesis} · Attempt {execution.attempt_number}
        </p>
        <p className="font-mono text-xs text-muted-foreground" title={execution.execution_id}>
          {shortExecutionId(execution.execution_id)}
        </p>
      </div>
      <StatusPill capitalize tone={tone}>
        {execution.status}
      </StatusPill>
    </Button>
  );
}

function TechnicalDetails({ message }: { message: string }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground">
        Technical details
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-none border border-border bg-muted p-2 font-mono text-[11px] text-muted-foreground">
          {message}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}

function ExecutionSummary({ execution }: { execution: ExperimentExecution }) {
  // Whether to show an error block is driven by status, not by the
  // presence/content of the raw message.
  const errorMessage = executionErrorMessage(execution);
  const focalCases = execution.focal_cases?.length ?? 0;
  return (
    <div className="px-4 pb-3 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-3">
        <span>Focal cases: {focalCases}</span>
      </div>
      {errorMessage && (
        <div className="mt-2 space-y-1">
          <p className="text-destructive">{errorMessage}</p>
          {execution.error_message && <TechnicalDetails message={execution.error_message} />}
        </div>
      )}
    </div>
  );
}

function BackLink({ href }: { href: string }) {
  return (
    <div className="pt-2">
      <Link className="text-sm font-semibold text-primary hover:underline" href={href}>
        Back to list
      </Link>
    </div>
  );
}

type ExecutionItemProps = {
  execution: ExperimentExecution;
  onSelect: (executionId: string) => void;
  selectedExecutionId: null | string;
};

function ExecutionItem({ execution, selectedExecutionId, onSelect }: ExecutionItemProps) {
  const active = execution.execution_id === selectedExecutionId;
  return (
    <ExecutionCard active={active}>
      <SelectExecution execution={execution} onSelect={onSelect} />
      <ExecutionSummary execution={execution} />
    </ExecutionCard>
  );
}

export function ExperimentExecutionHistory({
  executions,
  selectedExecutionId,
  onSelect,
  title = "Attempts by hypothesis",
  backHref,
}: ExperimentExecutionHistoryProps) {
  const isEmpty = executions.length === 0;
  const hasExecutions = !isEmpty;
  return (
    <Card>
      <CardContent>
        <HistoryHeader count={executions.length} title={title} />
        {isEmpty && <Note>No executions have been launched yet.</Note>}
        {hasExecutions && (
          <Stack gap={3}>
            <ul className="space-y-3">
              {executions.map((execution) => (
                <ExecutionItem
                  key={execution.execution_id}
                  execution={execution}
                  selectedExecutionId={selectedExecutionId}
                  onSelect={onSelect}
                />
              ))}
            </ul>
            {backHref && <BackLink href={backHref} />}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
