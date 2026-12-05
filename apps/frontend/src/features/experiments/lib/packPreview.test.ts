import { describe, expect, it } from "vitest";

import { isH1Condition, previewStage, type PreviewFacts } from "./packPreview";

const FACTS: PreviewFacts<string, string, string> = {
  validCode: true,
  experimentLoading: false,
  experiment: "experiment",
  draw: "draw",
  manifestLoading: false,
  manifest: "manifest",
};
const stageOf = (over: Partial<PreviewFacts<string, string, string>>) =>
  previewStage({ ...FACTS, ...over }).stage;

describe("isH1Condition", () => {
  it("accepts C0 to C3 in any case and nothing else", () => {
    expect(["c0", "C1", "c2", "C3"].every(isH1Condition)).toBe(true);
    expect(["c4", "p0", ""].some(isH1Condition)).toBe(false);
  });
});

describe("previewStage", () => {
  it("is ready with everything loaded, carrying the loaded data", () => {
    expect(previewStage(FACTS)).toEqual({
      stage: "ready",
      experiment: "experiment",
      draw: "draw",
      manifest: "manifest",
    });
  });

  it("rejects an unknown code before anything else", () => {
    expect(stageOf({ validCode: false, experimentLoading: true, experiment: undefined })).toBe("unknownCode");
  });

  it("waits for the experiment, then reports it missing", () => {
    expect(stageOf({ experimentLoading: true, experiment: undefined })).toBe("loadingExperiment");
    expect(stageOf({ experiment: undefined })).toBe("experimentMissing");
    expect(stageOf({ experiment: null })).toBe("experimentMissing");
  });

  it("reports a condition with no succeeded run as not generated, even while a manifest loads", () => {
    expect(stageOf({ draw: undefined, manifestLoading: true })).toBe("notGenerated");
  });

  it("waits for the manifest, then reports a failure to load it", () => {
    expect(stageOf({ manifestLoading: true, manifest: undefined })).toBe("loadingPack");
    expect(stageOf({ manifest: undefined })).toBe("packFailed");
  });
});
