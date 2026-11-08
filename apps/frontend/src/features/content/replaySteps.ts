import { ReplayStep } from "./types";

export type StepLine = {
  actor: "engine" | "teacher";
  title: string;
  /** What the teacher asked, what changed, or which version was approved. */
  note: string;
  /** The line under the title for a run: its model calls and how long they took. */
  runLine: string | null;
};

const TITLES: Record<ReplayStep["kind"], { actor: StepLine["actor"]; title: string }> = {
  written: { actor: "engine", title: "The engine wrote it" },
  feedback: { actor: "teacher", title: "The teacher asked for a change" },
  revised: { actor: "engine", title: "The engine revised it" },
  approved: { actor: "teacher", title: "The teacher approved it" },
};

/** How long a run took, in the unit a person reads: seconds under a minute, else minutes. */
export function duration(seconds: number): string {
  return seconds < 60 ? `${Math.round(seconds)} s` : `${Math.round(seconds / 60)} min`;
}

export function describeStep(step: ReplayStep): StepLine {
  const { actor, title } = TITLES[step.kind];
  const run = step.run;
  const runLine = run
    ? run.calls > 0
      ? `${run.calls} model calls · ${duration(run.seconds)}`
      : "Made before model calls were logged"
    : null;
  return { actor, title, note: step.detail, runLine };
}

/** A run can be played back only when its model calls were logged. */
export const canPlay = (step: ReplayStep): boolean => (step.run?.calls ?? 0) > 0;
