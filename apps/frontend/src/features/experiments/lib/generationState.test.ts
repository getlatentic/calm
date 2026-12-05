import { describe, expect, it } from "vitest";

import type { ExperimentExecution, ExperimentReadiness } from "./experiments";

import {
  blockedReason,
  conditionLabelOf,
  describeGeneration,
  readExecution,
  teacherOwns,
} from "./generationState";

const READY: ExperimentReadiness = {
  lesson_approved: true,
  baseline_selected: true,
  h1_ready: true,
  base_pack_ready: false,
  learner_evidence_ready: true,
  h2_ready: true,
  h2_base_approved: true,
};
const execution = (status: string, runStatuses: string[] = []): ExperimentExecution => ({
  execution_id: "EX",
  experiment_id: "EXP",
  hypothesis: "H1",
  attempt_number: 1,
  status,
  condition_runs: runStatuses.map((runStatus, index) => ({
    condition_run_id: `CR-${index}`,
    execution_id: "EX",
    condition_code: "C0",
    hypothesis: "H1",
    status: runStatus,
  })),
});

describe("blockedReason", () => {
  it("holds H1 until the baseline is approved", () => {
    expect(blockedReason("H1", { ...READY, h1_ready: false })).toBe("Approve the lesson baseline first.");
    expect(blockedReason("H1", READY)).toBeNull();
  });

  it("holds H2 until H1 supplied its base, then until learner evidence exists", () => {
    expect(blockedReason("H2", { ...READY, h2_base_approved: false })).toContain("Run H1 first");
    expect(blockedReason("H2", { ...READY, learner_evidence_ready: false })).toBe(
      "Collect learner evidence first.",
    );
    expect(blockedReason("H2", READY)).toBeNull();
  });

  it("does not hold H2 for H1's baseline flag", () => {
    expect(blockedReason("H2", { ...READY, h1_ready: false })).toBeNull();
  });
});

describe("readExecution", () => {
  it.each(["queued", "running", "pending", "created"])("reads %s as running", (status) => {
    expect(readExecution(execution(status), []).kind).toBe("running");
  });

  it("reads a succeeded status as succeeded", () => {
    expect(readExecution(execution("succeeded"), []).kind).toBe("succeeded");
  });

  it("trusts succeeded conditions over a stale failed status when none failed", () => {
    expect(readExecution(execution("failed", ["succeeded", "completed"]), []).kind).toBe("succeeded");
  });

  it("does not trust succeeded conditions while another condition has failed", () => {
    const view = readExecution(execution("failed", ["succeeded", "failed"]), ["C1"]);
    expect(view).toEqual({ kind: "partial", failedConditions: ["C1"] });
  });

  it("does not call an in-flight execution succeeded because one condition finished", () => {
    expect(readExecution(execution("running", ["succeeded"]), []).kind).toBe("running");
  });

  it("reads a failed run with no failed condition as failed", () => {
    expect(readExecution(execution("failed"), []).kind).toBe("failed");
  });

  it("keeps any other status as it is", () => {
    expect(readExecution(execution("cancelled"), [])).toEqual({ kind: "other", status: "cancelled" });
  });
});

describe("describeGeneration", () => {
  it("says what each state is, with its tone", () => {
    expect(describeGeneration({ kind: "succeeded" }, "H1")).toEqual({ label: "C0–C3 generated", tone: "ok" });
    expect(describeGeneration({ kind: "running" }, "H2")).toEqual({ label: "Generating P0 / P1…", tone: "neutral" });
    expect(describeGeneration({ kind: "partial", failedConditions: ["C1", "C2"] }, "H1")).toEqual({
      label: "C1, C2 failed",
      tone: "bad",
    });
    expect(describeGeneration({ kind: "failed" }, "H2")).toEqual({ label: "Generation failed", tone: "bad" });
    expect(describeGeneration({ kind: "other", status: "draft" }, "H1")).toEqual({ label: "draft", tone: "neutral" });
  });

  it("says who is awaited before anything is generated", () => {
    expect(describeGeneration({ kind: "none" }, "H1").label).toBe("Awaiting the teacher");
    expect(describeGeneration({ kind: "none" }, "H2").label).toBe("Not generated yet");
  });
});

describe("hypothesis ownership", () => {
  it("leaves H1 to the teacher and names each hypothesis's conditions", () => {
    expect(teacherOwns("H1")).toBe(true);
    expect(teacherOwns("H2")).toBe(false);
    expect(conditionLabelOf("H1")).toBe("C0–C3");
    expect(conditionLabelOf("H2")).toBe("P0 / P1");
  });
});
