import type { ComparePackManifest } from "@calm/react";

import { describe, expect, it } from "vitest";

import type { ExperimentConditionRun, ExperimentFocalCase } from "./experiments";

import { artefactIdsOf, h1Packs, h2Bands } from "./comparisonPacks";

const run = (condition_code: string, artefact_id: null | string, learner_id?: string) =>
  ({ condition_code, artefact_id, learner_id }) as unknown as ExperimentConditionRun;

const manifestOf = (id: null | string | undefined) => (id ? ({ id }) as unknown as ComparePackManifest : null);

describe("artefactIdsOf", () => {
  it("lists each pack once and skips runs without one", () => {
    expect(artefactIdsOf([run("C0", "a"), run("C1", null), run("C2", "a"), run("C3", "b")])).toEqual(["a", "b"]);
  });
});

describe("h1Packs", () => {
  it("keeps C0 to C3 in order with their packs", () => {
    const packs = h1Packs([run("C3", "d"), run("C4", "e"), run("C0", "a")], manifestOf);
    expect(packs.map((pack) => pack.condition_code)).toEqual(["C0", "C3"]);
    expect(packs[1]).toMatchObject({ artefact_id: "d", manifest: { id: "d" } });
  });
});

describe("h2Bands", () => {
  const cases = [
    { learner_id: "l1", focal_type: "extend" },
    { learner_id: "l2", focal_type: "remediate" },
  ] as unknown as ExperimentFocalCase[];

  it("pairs each learner's P0 and P1 and orders by band", () => {
    const runs = [run("P1", "p1a", "l1"), run("P0", "p0a", "l1"), run("P0", "p0b", "l2"), run("C0", "x")];
    const bands = h2Bands(runs, cases, manifestOf);
    expect(bands.map((band) => band.band)).toEqual(["remediate", "extend"]);
    expect(bands[1]).toMatchObject({ learner_id: "l1", base: { id: "p0a" }, personalised: { id: "p1a" } });
    expect(bands[0].personalised).toBeNull();
  });

  it("calls a learner without a focal case unknown", () => {
    expect(h2Bands([run("P0", "a", "l9")], [], manifestOf)[0].band).toBe("unknown");
  });
});
