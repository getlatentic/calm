import {
  empty,
  reduce,
  type Transcript,
} from "@/features/content-chat/transcript";

import { ReplayEvent } from "./types";

/** How long an event stays on screen before the next, at normal speed, in milliseconds. */
const PAUSE: Record<string, number> = {
  user_message: 1200,
  working_on: 700,
  agent_text: 900,
  thinking: 600,
  turn_done: 900,
};
const DEFAULT_PAUSE = 450;

export const pauseAfter = (event: ReplayEvent, speed: number): number =>
  (PAUSE[event.kind] ?? DEFAULT_PAUSE) / speed;

/** The chat as it stood once the first `count` events had been shown. */
export function transcriptAt(
  events: readonly ReplayEvent[],
  count: number,
): Transcript {
  return events
    .slice(0, count)
    .reduce(
      (state, event, index) => reduce(state, { seq: index + 1, ...event }),
      empty,
    );
}
