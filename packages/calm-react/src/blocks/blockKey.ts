import type { ContentBlock } from "./lesson-schema";

/** A block's React key: its id, or its owner's id and place where it was saved without one. */
export function blockKey(block: ContentBlock, ownerId: string, index: number): string {
  return block.id ?? `${ownerId}-${index}`;
}
