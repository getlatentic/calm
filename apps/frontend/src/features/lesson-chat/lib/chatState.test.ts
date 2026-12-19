import { describe, expect, it } from "vitest";

import { chatState } from "./chatState";

type Chat = Parameters<typeof chatState>[0];
const chat = (lines: unknown[], queued: unknown[], working: boolean, pastLines: null | number = 0, drafting = false) =>
  ({ transcript: { lines, working, pastLines }, queued, drafting }) as unknown as Chat;

describe("chatState", () => {
  it("is reading until the chat's past has all arrived", () => {
    expect(chatState(chat([], [], false, null))).toBe("reading");
  });

  it("is empty once caught up with nothing said, queued or being written", () => {
    expect(chatState(chat([], [], false))).toBe("empty");
  });

  it("is started with a line, a queued message or the agent at work, caught up or not", () => {
    expect(chatState(chat([{}], [], false, null))).toBe("started");
    expect(chatState(chat([], ["hi"], false))).toBe("started");
    expect(chatState(chat([], [], true))).toBe("started");
  });

  it("is empty for a chat not yet stored, which has no past to wait for", () => {
    expect(chatState(chat([], [], false, null, true))).toBe("empty");
  });

  it("is started once the first message of a chat not yet stored is waiting", () => {
    expect(chatState(chat([], ["hi"], false, null, true))).toBe("started");
  });
});
