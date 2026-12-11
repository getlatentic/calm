import { expect, it } from "vitest";

import { accessLeftText } from "./guestAccess";

const NOW = Date.parse("2026-12-10T10:00:00Z");

it("says the whole hours a guest has left, then the minutes in the last hour", () => {
  expect(accessLeftText("2026-12-11T09:30:00Z", NOW)).toBe("Access ends in 23 h");
  expect(accessLeftText("2026-12-10T11:00:00Z", NOW)).toBe("Access ends in 1 h");
  expect(accessLeftText("2026-12-10T10:40:00Z", NOW)).toBe("Access ends in 40 min");
  expect(accessLeftText("2026-12-10T10:00:20Z", NOW)).toBe("Access ends in 1 min");
});

it("says access has ended once the time is past, and the day when the end is not known", () => {
  expect(accessLeftText("2026-12-10T09:59:00Z", NOW)).toBe("Access has ended");
  expect(accessLeftText(null, NOW)).toBe("Access ends within a day");
});
