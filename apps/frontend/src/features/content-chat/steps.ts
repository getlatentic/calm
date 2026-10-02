import type { Line } from "./transcript";

export type Step = Extract<Line, { from: "tool" | "thinking" }>;
export type Block =
  | { kind: "steps"; id: string; steps: Step[] }
  | { kind: "line"; line: Exclude<Line, Step> };

const isStep = (line: Line): line is Step =>
  line.from === "tool" || line.from === "thinking";

/** The lines with each run of the agent's tool calls and thoughts gathered into one block. */
export function blocksOf(lines: readonly Line[]): Block[] {
  const blocks: Block[] = [];
  for (const line of lines) {
    const last = blocks.at(-1);
    if (!isStep(line)) blocks.push({ kind: "line", line });
    else if (last?.kind === "steps") last.steps.push(line);
    else blocks.push({ kind: "steps", id: line.id, steps: [line] });
  }
  return blocks;
}

/** How many of the steps are tool calls: a thought is not a step the agent took. */
export const toolCount = (steps: readonly Step[]): number =>
  steps.filter((step) => step.from === "tool").length;
