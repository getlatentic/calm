import { describe, expect, it } from "vitest";

import type { GenerationRecord } from "./provenance";

import { promptVersions, resolveProvenance } from "./provenanceView";

const record = (over: Partial<GenerationRecord>) => ({
  hypothesis: "H1",
  prompt_version: "v1",
  notes: 3,
  model_name: "m",
  ...over,
});
const source = { datasets: [], importer_sha256: "x", imported_at: "2026-01-01" };

describe("resolveProvenance", () => {
  it("is empty with no source and no generation", () => {
    expect(resolveProvenance({ source: null, generation: [] })).toEqual({ kind: "empty" });
  });

  it("shows only the source when nothing was generated", () => {
    expect(resolveProvenance({ source, generation: [] })).toEqual({ kind: "facts", source, generation: null });
  });

  it("lists distinct models and prompt versions when notes were generated", () => {
    const view = resolveProvenance({
      source: null,
      generation: [
        record({}),
        record({ prompt_version: "v2", notes: 1 }),
        record({ hypothesis: "H2", model_name: null }),
      ],
    });
    expect(view).toMatchObject({
      kind: "facts",
      source: null,
      generation: { models: "m, unrecorded", promptVersions: ["H1 v1 (3), v2 (1)", "H2 v1 (3)"] },
    });
  });
});

describe("promptVersions", () => {
  it("says unrecorded for a missing prompt version", () => {
    expect(promptVersions([record({ prompt_version: null })])).toEqual(["H1 unrecorded (3)"]);
  });
});
