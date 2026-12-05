import type { ContentTypeInfo } from "@/features/content/types";

import { materialsToMake } from "@/features/lesson-home/lib/lessonHome";

import type { Material } from "./attachments";

/** A material the lesson can have and has not: what the pane offers to make. */
export type ToMake = {
  label: string;
  type: string;
  /** Other ways to make it than asking the agent, as a page: the plan can be imported or written. */
  ways?: string;
};

/** Where a lesson's plan stands: not made, waiting for review, or approved. */
export type PlanState = "approved" | "draft" | "none";

const PLAN = "lesson-plan";

/** The materials a lesson can have that none of its materials is, in the order they are met. */
export function notMade(types: readonly ContentTypeInfo[], made: readonly Material[]): ToMake[] {
  const have = new Set(made.map((material) => material.type));
  return materialsToMake([...types])
    .filter((info) => !have.has(info.type))
    .map((info) => ({ type: info.type, label: info.label }));
}

/**
 * What the lesson can have and has not. With no plan, the plan; while it waits for review, nothing,
 * since materials are made from the approved plan; once approved, the materials not yet made.
 */
export function toMake(
  state: PlanState,
  types: readonly ContentTypeInfo[],
  made: readonly Material[],
  plansPage: string,
): ToMake[] {
  if (state === "none") {
    return [{ type: PLAN, label: "Lesson plan", ways: plansPage }];
  }
  return state === "draft" ? [] : notMade(types, made);
}

/** A button's words for making it: `Make slides`. */
export const makeLabel = (label: string): string => `Make ${label.toLowerCase()}`;

/** What the teacher says to have the agent make it. */
export const makeRequest = (label: string): string => `Make the ${label.toLowerCase()}.`;
