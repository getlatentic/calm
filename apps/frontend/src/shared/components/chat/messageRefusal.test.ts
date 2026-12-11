import { expect, it } from "vitest";

import { messageRefusal } from "./messageRefusal";

it("says why the API refused the message, in its words", () => {
  const refused = new Error(JSON.stringify({ detail: "You have used today's 20 asks." }));

  expect(messageRefusal(refused)).toBe("You have used today's 20 asks.");
});

it("falls back to a plain refusal, and says nothing when the message was taken", () => {
  expect(messageRefusal(new Error("Request failed: 502"))).toBe("The message was refused. Try again.");
  expect(messageRefusal(null)).toBeNull();
});
