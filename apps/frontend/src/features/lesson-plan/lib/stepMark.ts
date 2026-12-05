export type StepMark = "changed" | "revising";

/** How a step is flagged: the one the agent is changing now, or one it changed in the latest version. */
export function stepMarkOf(
  stepId: string,
  revisingStepId: null | string | undefined,
  changedStepIds: ReadonlySet<string> | undefined,
): StepMark | undefined {
  if (stepId === revisingStepId) {
    return "revising";
  }
  if (changedStepIds?.has(stepId)) {
    return "changed";
  }
  return undefined;
}
