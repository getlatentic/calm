import { describe, expect, it } from "vitest";

import { composerView, madeCardStatus, madeHeaderFacts, materialPaneView, paneStatus, planPaneView } from "./chatViews";

describe("materialPaneView", () => {
  const made = { item: { a: 1 }, made: { id: "C" } };
  it("shows the material once it is made", () => {
    expect(materialPaneView({ phase: "done", label: "Slides", ...made })).toEqual({ kind: "made", ...made });
  });
  it("says nothing was saved after a draft that ended", () => {
    (["stopped", "failed"] as const).forEach((phase) => {
      expect(materialPaneView({ phase, label: "Slides", item: null, made: null })).toMatchObject({
        title: "Nothing saved",
      });
    });
  });
  it("says what is happening or will happen otherwise", () => {
    expect(materialPaneView({ phase: "writing", label: "Slides", item: null, made: null })).toEqual({
      kind: "empty",
      title: "No slides yet",
      description: "The agent is at work.",
    });
    expect(materialPaneView({ phase: "idle", label: "Slides", item: null, made: null })).toMatchObject({
      description: "Slides will appear here once made.",
    });
    expect(materialPaneView({ phase: "done", label: "Slides", item: null, made: null })).toMatchObject({
      title: "No slides yet",
    });
  });
});

describe("planPaneView", () => {
  it("is writing while it is written, even when an older plan is there", () => {
    expect(planPaneView("writing", { id: 1 })).toEqual({ kind: "writing" });
  });
  it("shows the plan once written", () => {
    expect(planPaneView("done", { id: 1 })).toEqual({ kind: "made", plan: { id: 1 } });
  });
  it("is empty otherwise, with a word for how it ended", () => {
    expect(planPaneView("failed", null)).toMatchObject({
      title: "No plan saved",
      description: "Try again from the chat.",
    });
    expect(planPaneView("idle", null)).toMatchObject({ title: "The plan will show here" });
    expect(planPaneView("done", null)).toMatchObject({ title: "The plan will show here" });
  });
});

describe("paneStatus", () => {
  it("names the work while it is written and the state once it is made", () => {
    expect(paneStatus("writing", false, "Making")).toBe("Making");
    expect(paneStatus("done", false, "Making")).toBe("Draft");
    expect(paneStatus("done", true, "Making")).toBe("Approved");
    expect(paneStatus("idle", false, "Making")).toBeNull();
    expect(paneStatus("failed", true, "Making")).toBeNull();
  });
});

describe("madeCardStatus", () => {
  it("points to the right-hand pane only when there is one", () => {
    expect(madeCardStatus(true, false)).toBe("Approved");
    expect(madeCardStatus(false, true)).toBe("Draft");
    expect(madeCardStatus(false, false)).toBe("Draft · read it on the right, then approve");
  });
});

describe("composerView", () => {
  it("is the made content's chat, a holding box, or nothing", () => {
    expect(composerView("done", "C-1")).toEqual({ kind: "conversation", contentId: "C-1" });
    expect(composerView("done", null)).toEqual({ kind: "none" });
    expect(composerView("writing", "C-1")).toEqual({ kind: "holding" });
    expect(composerView("idle", null)).toEqual({ kind: "none" });
    expect(composerView("stopped", "C-1")).toEqual({ kind: "none" });
  });
});

describe("madeHeaderFacts", () => {
  it("names the approve button, lets a writable material be approved and links to it", () => {
    expect(madeHeaderFacts("Worksheet", { id: "a b", read_only: false })).toEqual({
      approveLabel: "Approve worksheet",
      canApprove: true,
      openHref: "/app/content/a%20b",
    });
  });

  it("does not let a read-only material be approved", () => {
    expect(madeHeaderFacts("Quiz", { id: "q", read_only: true }).canApprove).toBe(false);
  });
});
