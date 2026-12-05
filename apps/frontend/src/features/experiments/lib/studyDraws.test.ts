import { describe, expect, it } from "vitest";

import type { ExperimentExecution } from "./experiments";

import { conditionCodes, drawReadHref, runOfCondition } from "./studyDraws";

const draw = (attempt: number, codes: string[]) =>
  ({
    attempt_number: attempt,
    condition_runs: codes.map((condition_code) => ({ condition_code })),
  }) as unknown as ExperimentExecution;

describe("conditionCodes", () => {
  it("lists each condition once, in code order, across draws", () => {
    expect(conditionCodes([draw(1, ["C2", "C0"]), draw(2, ["C1", "C0"])])).toEqual(["C0", "C1", "C2"]);
  });

  it("is empty when no draw has runs", () => {
    expect(conditionCodes([{ attempt_number: 1 } as unknown as ExperimentExecution])).toEqual([]);
  });
});

describe("runOfCondition", () => {
  it("finds the draw's run of that condition", () => {
    expect(runOfCondition(draw(1, ["C0", "C1"]), "C1")?.condition_code).toBe("C1");
    expect(runOfCondition(draw(1, ["C0"]), "C3")).toBeUndefined();
  });
});

describe("drawReadHref", () => {
  it("opens the condition's pack for that draw", () => {
    expect(drawReadHref("/research/experiments/e1", "C2", draw(3, []))).toBe("/research/experiments/e1/c2?draw=3");
  });
});
