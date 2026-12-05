import { describe, expect, it } from "vitest";

import {
  createButtonLabel,
  failureOf,
  isStopped,
  materialWork,
  optionsToggleLabel,
  REFUSED,
  sourcesHint,
} from "./createMaterialView";

describe("failureOf and isStopped", () => {
  it("uses the server's reason, else the refusal, else nothing", () => {
    expect(failureOf("bad", true)).toBe("bad");
    expect(failureOf(null, true)).toBe(REFUSED);
    expect(failureOf(null, false)).toBeNull();
  });
  it("is stopped only when not running and there is a reason", () => {
    expect(isStopped(false, "bad")).toBe(true);
    expect(isStopped(true, "bad")).toBe(false);
    expect(isStopped(false, null)).toBe(false);
  });
});

describe("labels", () => {
  it("names the main button for what it does now", () => {
    expect(createButtonLabel(true, false)).toBe("Creating…");
    expect(createButtonLabel(false, true)).toBe("Try again");
    expect(createButtonLabel(false, false)).toBe("Create it");
  });
  it("names the options link", () => {
    expect(optionsToggleLabel(true, true)).toBe("Hide options");
    expect(optionsToggleLabel(false, true)).toBe("Add instructions");
    expect(optionsToggleLabel(false, false)).toBe("Options");
  });
  it("says what the chosen source reads", () => {
    expect(sourcesHint("textbook", true)).toBe("The lesson note is not read.");
    expect(sourcesHint("both", true)).toContain("approved lesson note is read");
    expect(sourcesHint("lesson-note", false)).toContain("not approved yet");
  });
});

describe("materialWork", () => {
  const base = { takesInstructions: true, pending: false, failure: null, progressCount: 0, label: "slides" };
  it("shows the agent writing while it runs", () => {
    expect(materialWork({ ...base, pending: true })).toMatchObject({
      kind: "live",
      stopped: false,
      title: "The agent is writing the slides",
    });
  });
  it("keeps the agent's work with the reason after it stopped, when there is work to show", () => {
    expect(materialWork({ ...base, failure: "bad", progressCount: 2 })).toEqual({
      kind: "live",
      stopped: true,
      title: "The agent could not finish the slides",
      footer: "bad",
    });
  });
  it("shows only the reason when there is no work to keep, or the type takes no instructions", () => {
    expect(materialWork({ ...base, failure: "bad" })).toEqual({ kind: "failure", line: "bad" });
    expect(materialWork({ ...base, takesInstructions: false, pending: true })).toEqual({ kind: "none" });
    expect(materialWork({ ...base, takesInstructions: false, failure: "bad", progressCount: 3 })).toEqual({
      kind: "failure",
      line: "bad",
    });
  });
  it("shows nothing when idle", () => {
    expect(materialWork(base)).toEqual({ kind: "none" });
  });
});
