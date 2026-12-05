import type { Transcript } from "./transcript";

import { type Block, blocksOf } from "./steps";

/** The teacher wrote after the card, so the agent has not begun its work on it. */
function lastTeacherAfter(blocks: readonly Block[], index: number): boolean {
  return blocks.slice(index + 1).some((block) => block.kind === "line" && block.line.from === "teacher");
}

/** What a transcript draws: its blocks, which view is the latest, and whether the agent's work is on the last steps card. */
export function transcriptLayout(transcript: Transcript) {
  const latestView = [...transcript.lines].reverse().find((line) => line.from === "view")?.id ?? null;
  const blocks = blocksOf(transcript.lines);
  const lastCard = blocks.findLastIndex((block) => block.kind === "steps");
  const inSteps = transcript.working && lastCard >= 0 && !lastTeacherAfter(blocks, lastCard);
  return { blocks, latestView, lastCard, inSteps };
}
