import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";

import type { ServerEvent } from "./sse";

import { reactToEvent } from "./chatEvents";

const WORK = ["lessonBoard", "L-1"] as const;

const after = (ms: number) =>
  new Promise((done) => {
    setTimeout(done, ms);
  });

const event = (kind: string): ServerEvent => ({ kind, seq: 1, data: {} });

/** A board on screen, read once. */
function reading() {
  const queryClient = new QueryClient();
  const queryFn = vi.fn(() => after(20).then(() => "board"));
  new QueryObserver(queryClient, { queryKey: WORK, queryFn }).subscribe(() => undefined);
  const reaction = { queryClient, chatsKey: ["chats"], setQueued: vi.fn(), workKey: WORK };
  return { queryFn, reaction };
}

it("reads the board once for a burst of tool events, as when a chat's history replays", async () => {
  const { queryFn, reaction } = reading();
  await after(40);

  for (let i = 0; i < 50; i += 1) {
    reactToEvent(event("tool"), reaction);
  }
  await after(80);

  expect(queryFn).toHaveBeenCalledTimes(2);
});

it("reads the work again when a turn ends, so its last change is never missed", async () => {
  const { queryFn, reaction } = reading();
  await after(40);

  reactToEvent(event("turn_done"), reaction);
  await after(80);

  expect(queryFn).toHaveBeenCalledTimes(2);
});
