import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { FollowRefused, isRefusal } from "./chatApi";
import { followWithReconnect } from "./reconnect";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const following = (follow: () => Promise<void>) => {
  const controller = new AbortController();
  const calls = vi.fn(follow);
  followWithReconnect({ follow: calls, signal: controller.signal, onEvent: vi.fn() });
  return { calls, controller };
};

it("follows a dropped connection again", async () => {
  const { calls, controller } = following(() => Promise.reject(new Error("dropped")));
  await vi.advanceTimersByTimeAsync(4100);
  expect(calls.mock.calls.length).toBeGreaterThanOrEqual(3);
  controller.abort();
});

it("stops when the server refuses the chat", async () => {
  const { calls } = following(() => Promise.reject(new FollowRefused(403)));
  await vi.advanceTimersByTimeAsync(10_000);
  expect(calls).toHaveBeenCalledOnce();
});

it("counts not allowed, not found and gone as refusals, and a timeout or a busy server as not", () => {
  expect([401, 403, 404, 410].every(isRefusal)).toBe(true);
  expect([408, 429, 500, 503].some(isRefusal)).toBe(false);
});
