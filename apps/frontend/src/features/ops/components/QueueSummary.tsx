import { Card } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import type { JobState, OpsHealth } from "../api";
import { readQueueHealth } from "../services/queueHealth";

const DOT = { ok: "bg-(--success-ink)", warn: "bg-(--accent)", danger: "bg-(--danger-ink)" } as const;
const STATES: JobState[] = ["queued", "running", "failed", "succeeded", "cancelled"];

const since = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "—");

/** Whether jobs are being run: the verdict, the jobs in each state, and the runners online. */
export function QueueSummary({ health }: { health: OpsHealth }) {
  const verdict = readQueueHealth(health);
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-2 font-semibold text-(--ink)">
          <span aria-hidden="true" className={`size-2 rounded-full ${DOT[verdict.tone]}`} />
          {verdict.headline}
        </p>
        <p className="text-sm text-(--ink-2)">{verdict.detail}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {STATES.map((state) => (
          <div key={state} className="flex flex-col-reverse rounded-control bg-(--bg) px-3 py-2">
            <dt className="text-xs capitalize text-(--ink-2)">{state}</dt>
            <dd className="font-serif text-2xl font-semibold text-(--ink)">{health.counts[state]}</dd>
          </div>
        ))}
      </dl>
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
    </Card>
  );
}
