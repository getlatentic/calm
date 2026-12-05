import { expect, it } from "vitest";

import type { ContentSummary } from "@/features/content/types";
import type { PlanVersionSummary } from "@/features/lesson-plan/hooks/useSessionPlans";

import { approvedVersionOf, madeOfType } from "./materialSource";

const version = (id: string, status: string, at: string) =>
  ({
    version_id: id,
    status,
    approved_at: status === "approved" ? at : undefined,
    created_at: at,
  }) as PlanVersionSummary;

it("materials are made from the latest approved plan version, and none without one", () => {
  expect(
    approvedVersionOf([
      version("V1", "approved", "2026-11-01"),
      version("V3", "draft", "2026-11-09"),
      version("V2", "approved", "2026-11-05"),
    ]),
  ).toBe("V2");
  expect(approvedVersionOf([version("V1", "draft", "2026-11-01")])).toBeNull();
});

const content = (id: string, type: string, at: string, student: null | string = null) =>
  ({ id, type, created_at: at, student_id: student }) as ContentSummary;

it("the class's latest copy of the type, never a learner's", () => {
  const made = [
    content("C1", "slide-deck", "2026-11-01"),
    content("C2", "slide-deck", "2026-11-03"),
    content("C3", "class-test", "2026-11-04"),
    content("C4", "slide-deck", "2026-11-05", "S-1"),
  ];
  expect(madeOfType(made, "slide-deck")?.id).toBe("C2");
  expect(madeOfType(made, "lesson-note")).toBeNull();
});
