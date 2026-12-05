/** Which states a job or an experiment run may be acted on in. */

const UNFINISHED_JOBS = new Set(["queued", "running"]);
const RECOVERABLE_RUNS = new Set(["queued", "failed", "created"]);
const STOPPABLE_RUNS = new Set(["queued", "running", "created"]);

export const JOB_STATES = ["all", "queued", "running", "failed", "succeeded", "cancelled"] as const;
export const RUN_STATES = ["all", "queued", "running", "succeeded", "failed", "created"] as const;

export const isUnfinished = (state: string) => UNFINISHED_JOBS.has(state);
export const canRedispatchRun = (status: string) => RECOVERABLE_RUNS.has(status);
export const canCancelRun = (status: string) => STOPPABLE_RUNS.has(status);

/** "all" narrows nothing. */
export const stateFilter = (state: string) => (state === "all" ? null : state);
