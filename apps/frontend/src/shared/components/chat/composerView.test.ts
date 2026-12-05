import { describe, expect, it } from "vitest";

import { composerView, stopLook } from "./composerView";

describe("composerView", () => {
  it("offers a quiet Send and no hint when nothing is typed and the agent is idle", () => {
    expect(composerView({ value: "  ", hint: "Sends to the plan", working: false })).toEqual({
      typed: false,
      showHint: false,
      showStop: false,
      showSend: true,
      sendVariant: "secondary",
      sendDisabled: true,
    });
  });

  it("gives the round button to Stop while the agent works and nothing is typed", () => {
    expect(composerView({ value: "", hint: null, working: true })).toMatchObject({ showStop: true, showSend: false });
  });

  it("brings Send back, with the hint, once words are typed", () => {
    expect(composerView({ value: "hi", hint: "Sends to the plan", working: true })).toMatchObject({
      typed: true,
      showHint: true,
      showStop: true,
      showSend: true,
      sendVariant: "default",
      sendDisabled: false,
    });
  });

  it("shows no hint when there is none", () => {
    expect(composerView({ value: "hi", hint: null, working: false }).showHint).toBe(false);
    expect(composerView({ value: "hi", hint: "", working: false }).showHint).toBe(false);
  });
});

describe("stopLook", () => {
  it("shrinks the stop button once words are typed", () => {
    expect(stopLook(true).size).toBe("icon-xs");
    expect(stopLook(false).size).toBe("icon-sm");
  });
});
