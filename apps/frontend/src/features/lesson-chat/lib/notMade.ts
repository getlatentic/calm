import type { ContentTypeInfo } from "@/features/content/types";

import { materialsToMake } from "@/features/lesson-home/lib/lessonHome";

import type { Material } from "./attachments";

/** A material the lesson can have and has not: what the pane offers to make. */
export type ToMake = { label: string; type: string };

/** Where a lesson's plan stands: not made, waiting for review, or approved. */
export type PlanState = "approved" | "draft" | "none";

export const PLAN_TYPE = "lesson-plan";

/** The materials a lesson can have that none of its materials is, in the order they are met. */
export function notMade(types: readonly ContentTypeInfo[], made: readonly Material[]): ToMake[] {
  const have = new Set(made.map((material) => material.type));
  return materialsToMake([...types])
    .filter((info) => !have.has(info.type))
    .map((info) => ({ type: info.type, label: info.label }));
}

/** What the lesson can have and has not: with no plan, the plan; with one, draft or approved, the materials not yet made. */
export function toMake(state: PlanState, types: readonly ContentTypeInfo[], made: readonly Material[]): ToMake[] {
  if (state === "none") {
    return [{ type: PLAN_TYPE, label: "Lesson plan" }];
  }
  return notMade(types, made);
}

/** A button's words for making it: `Make slides`. */
export const makeLabel = (label: string): string => `Make ${label.toLowerCase()}`;

/** What the teacher says to have the agent make it. */
export const makeRequest = (label: string): string => `Make the ${label.toLowerCase()}.`;
