import type { ContentTypeInfo } from "@/features/content/types";
import { materialsToMake } from "@/features/lesson-home/lib/lessonHome";

import type { Material } from "./attachments";

/** A material the lesson can have and has not: what the pane offers to make. */
export type ToMake = { type: string; label: string };

/** The materials a lesson can have that none of its materials is, in the order they are met. */
export function notMade(types: readonly ContentTypeInfo[], made: readonly Material[]): ToMake[] {
  const have = new Set(made.map((material) => material.type));
  return materialsToMake([...types])
    .filter((info) => !have.has(info.type))
    .map((info) => ({ type: info.type, label: info.label }));
}

/** A button's words for making it: `Make slides`. */
export const makeLabel = (label: string): string => `Make ${label.toLowerCase()}`;

/** What the teacher says to have the agent make it. */
export const makeRequest = (label: string): string => `Make the ${label.toLowerCase()}.`;
