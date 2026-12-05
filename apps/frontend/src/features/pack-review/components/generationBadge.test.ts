import { describe, expect, it } from "vitest";

import type { StudentPackGenerationStatusRow } from "../types";

import { resolveGenerationBadge } from "./generationBadge";

const row = (status: string, error_category?: null | string) =>
  ({ student_id: "s", full_name: "S", status, attempt_number: 1, error_category }) as StudentPackGenerationStatusRow;

describe("resolveGenerationBadge", () => {
  it("shows nothing without a status or once it succeeded", () => {
    expect(resolveGenerationBadge(undefined)).toEqual({ kind: "none" });
    expect(resolveGenerationBadge(row("succeeded"))).toEqual({ kind: "none" });
  });

  it("shows generating while queued or running", () => {
    expect(resolveGenerationBadge(row("queued"))).toEqual({ kind: "generating" });
    expect(resolveGenerationBadge(row("running"))).toEqual({ kind: "generating" });
  });

  it("carries the failure category, empty meaning none", () => {
    expect(resolveGenerationBadge(row("failed", "timeout"))).toEqual({ kind: "failed", category: "timeout" });
    expect(resolveGenerationBadge(row("failed", ""))).toEqual({ kind: "failed", category: null });
  });
});
