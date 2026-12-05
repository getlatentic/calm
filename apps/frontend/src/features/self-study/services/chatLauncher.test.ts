import { describe, expect, it } from "vitest";

import { launcherLabel, showsWaiting } from "./chatLauncher";

describe("launcherLabel", () => {
  it("offers to close an open chat whether or not a check-in waits", () => {
    expect(launcherLabel(true, false)).toBe("Close chat");
    expect(launcherLabel(true, true)).toBe("Close chat");
  });
  it("notes a waiting check-in on a closed chat", () => {
    expect(launcherLabel(false, true)).toBe("Open chat: a check-in is waiting");
    expect(launcherLabel(false, false)).toBe("Open chat");
  });
});

describe("showsWaiting", () => {
  it("shows only while closed", () => {
    expect(showsWaiting(false, true)).toBe(true);
    expect(showsWaiting(true, true)).toBe(false);
    expect(showsWaiting(false, false)).toBe(false);
  });
});
