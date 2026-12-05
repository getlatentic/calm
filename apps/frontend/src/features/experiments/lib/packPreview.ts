const H1_CONDITIONS = new Set(["c0", "c1", "c2", "c3"]);

/** Whether the code (any case) is one of the H1 conditions a pack preview can show. */
export function isH1Condition(conditionCode: string): boolean {
  return H1_CONDITIONS.has(conditionCode.toLowerCase());
}

export type PreviewFacts<Experiment, Draw, Manifest> = {
  validCode: boolean;
  experimentLoading: boolean;
  experiment: Experiment | null | undefined;
  /** The chosen draw's pack, or undefined when the condition has no succeeded run. */
  draw: Draw | undefined;
  manifestLoading: boolean;
  /** Undefined when the manifest failed to load or has not arrived. */
  manifest: Manifest | null | undefined;
};

export type PreviewStage<Experiment, Draw, Manifest> =
  | { stage: "unknownCode" }
  | { stage: "loadingExperiment" }
  | { stage: "experimentMissing" }
  | { stage: "notGenerated"; experiment: Experiment }
  | { stage: "loadingPack" }
  | { stage: "packFailed"; draw: Draw }
  | { stage: "ready"; experiment: Experiment; draw: Draw; manifest: Manifest };

/** The first stage whose condition holds; each stage is only reachable once the earlier ones pass. */
export function previewStage<Experiment, Draw, Manifest>(
  facts: PreviewFacts<Experiment, Draw, Manifest>,
): PreviewStage<Experiment, Draw, Manifest> {
  const { experiment, draw, manifest } = facts;
  if (!facts.validCode) return { stage: "unknownCode" };
  if (facts.experimentLoading) return { stage: "loadingExperiment" };
  if (!experiment) return { stage: "experimentMissing" };
  if (!draw) return { stage: "notGenerated", experiment };
  if (facts.manifestLoading) return { stage: "loadingPack" };
  if (!manifest) return { stage: "packFailed", draw };
  return { stage: "ready", experiment, draw, manifest };
}
