import type { SupportOption } from "@calm/attention";

import { describe, expect, it } from "vitest";

import { actionsLine, breakDescription, probeDescription, supportOptionKey } from "./attentionCopy";

describe("breakDescription", () => {
  it("says one minute in the singular, and never less than one", () => {
    expect(breakDescription(0)).toContain("about 1 minute into");
    expect(breakDescription(60_000)).toContain("about 1 minute into");
  });

  it("rounds to whole minutes", () => {
    expect(breakDescription(5 * 60_000 + 20_000)).toContain("about 5 minutes into");
  });
});

describe("actionsLine", () => {
  it("says the learner carried on when nothing was chosen", () => {
    expect(actionsLine([])).toBe("You carried on with the note.");
  });

  it("lists what was chosen", () => {
    expect(actionsLine(["noticing", "break"])).toBe("Actions you chose: noticing, break.");
  });
});

describe("probeDescription", () => {
  it("names the moment only for a detector-triggered check", () => {
    expect(probeDescription("detector_triggered")).toMatch(/^Just before this prompt/);
    expect(probeDescription("random")).toMatch(/^This is a quick, neutral check/);
  });
});

describe("supportOptionKey", () => {
  it("uses none when an option has no action", () => {
    const base = { support: "noticing" } as unknown as SupportOption;
    expect(supportOptionKey(base)).toBe("noticing-none");
    expect(supportOptionKey({ ...base, actionId: "a1" })).toBe("noticing-a1");
  });
});
