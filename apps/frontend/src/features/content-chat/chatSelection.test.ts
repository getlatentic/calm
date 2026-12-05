import { describe, expect, it } from "vitest";

import { chosenChatId } from "./chatSelection";

const chats = [{ chat_id: "a" }, { chat_id: "b" }];

describe("chosenChatId", () => {
  it("keeps the chosen chat while it exists", () => {
    expect(chosenChatId("b", chats)).toBe("b");
  });
  it("falls back to the first when nothing, or a chat that is gone, is chosen", () => {
    expect(chosenChatId(null, chats)).toBe("a");
    expect(chosenChatId("gone", chats)).toBe("a");
  });
  it("is null when there are no chats", () => {
    expect(chosenChatId("a", [])).toBeNull();
  });
});
