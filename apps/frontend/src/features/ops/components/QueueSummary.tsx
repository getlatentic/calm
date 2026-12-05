import { Card, CardContent, CardDescription, CardHeader } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import type { JobState, OpsHealth } from "../api";

import { readQueueHealth, stoppedRunnersNote } from "../services/queueHealth";
import { StateCard, StateCards, StoppedNote, SummaryLayout, VerdictTitle } from "./QueueParts";

const STATES: JobState[] = ["queued", "running", "failed", "succeeded", "cancelled"];

const since = (iso: null | string) => (iso ? new Date(iso).toLocaleString() : "—");

function RunnersTable({ runners }: { runners: OpsHealth["runners"] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Runner</TableHead>
          <TableHead>Running</TableHead>
          <TableHead>Started</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {runners.map((runner) => (
          <TableRow key={runner.runner}>
            <TableCell className="font-mono text-xs">{runner.runner}</TableCell>
            <TableCell>
              {runner.running} of {runner.slots}
            </TableCell>
            <TableCell className="text-muted-foreground">{since(runner.started_at)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Whether jobs are being run: the jobs in each state, then the verdict and the runners online. */
export function QueueSummary({ health }: { health: OpsHealth }) {
  const verdict = readQueueHealth(health);
  const hasRunners = health.runners.length > 0;
  const hasStopped = health.stopped_runners > 0;
  const stoppedNote = stoppedRunnersNote(health.stopped_runners);
  return (
    <SummaryLayout>
      <StateCards>
        {STATES.map((state) => (
          <StateCard key={state} count={health.counts[state]} state={state} />
        ))}
      </StateCards>
      <Card>
        <CardHeader>
          <VerdictTitle tone={verdict.tone}>{verdict.headline}</VerdictTitle>
          <CardDescription>{verdict.detail}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {hasRunners && <RunnersTable runners={health.runners} />}
          {hasStopped && <StoppedNote>{stoppedNote}</StoppedNote>}
        </CardContent>
      </Card>
    </SummaryLayout>
  );
}
