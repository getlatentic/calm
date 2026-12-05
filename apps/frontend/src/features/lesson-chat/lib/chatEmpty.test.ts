import { describe, expect, it } from "vitest";

import { isEmptyChat } from "./chatEmpty";

type Chat = Parameters<typeof isEmptyChat>[0];
const chat = (lines: unknown[], queued: unknown[], working: boolean) =>
  ({ transcript: { lines, working }, queued }) as unknown as Chat;

describe("isEmptyChat", () => {
  it("is empty when nothing is said, queued or being written", () => {
    expect(isEmptyChat(chat([], [], false))).toBe(true);
  });

  it("is not empty with a line, a queued message or the agent at work", () => {
    expect(isEmptyChat(chat([{}], [], false))).toBe(false);
    expect(isEmptyChat(chat([], ["hi"], false))).toBe(false);
    expect(isEmptyChat(chat([], [], true))).toBe(false);
  });
});
