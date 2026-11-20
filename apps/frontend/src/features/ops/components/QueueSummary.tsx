import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import type { JobState, OpsHealth } from "../api";
import { readQueueHealth } from "../services/queueHealth";

const DOT = { ok: "bg-(--success-ink)", warn: "bg-(--accent)", danger: "bg-(--danger-ink)" } as const;
const STATES: JobState[] = ["queued", "running", "failed", "succeeded", "cancelled"];

const since = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "—");

/** Whether jobs are being run: the jobs in each state, then the verdict and the runners online. */
export function QueueSummary({ health }: { health: OpsHealth }) {
  const verdict = readQueueHealth(health);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {STATES.map((state) => (
          <Card key={state} size="sm">
            <CardHeader className="gap-1 p-0">
              <CardDescription className="capitalize">{state}</CardDescription>
              <CardTitle className="font-serif text-3xl">{health.counts[state]}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader className="p-0">
          <CardTitle className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-2 rounded-full ${DOT[verdict.tone]}`} />
            {verdict.headline}
          </CardTitle>
          <CardDescription>{verdict.detail}</CardDescription>
        </CardHeader>
        <CardContent className="mt-4 flex flex-col gap-3 p-0">
          {health.runners.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Runner</TableHead>
                  <TableHead>Running</TableHead>
                  <TableHead>Started</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {health.runners.map((runner) => (
                  <TableRow key={runner.runner}>
                    <TableCell className="font-mono text-xs">{runner.runner}</TableCell>
                    <TableCell>
                      {runner.running} of {runner.slots}
                    </TableCell>
                    <TableCell className="text-(--ink-2)">{since(runner.started_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
          {health.stopped_runners > 0 ? (
            <p className="text-xs text-(--ink-2)">
              {health.stopped_runners} {health.stopped_runners === 1 ? "runner" : "runners"} stopped in the
              last day, each left by a restart of the API.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
