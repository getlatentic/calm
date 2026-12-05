import { describe, expect, it } from "vitest";

import type { ContentItem } from "./types";

import {
  agentNoteView,
  planBesideView,
  provenanceLine,
  reviewFlags,
  reviewPageView,
  reviewTitle,
} from "./reviewPageView";

const item = (extra: Record<string, unknown> = {}) =>
  ({
    type: "lesson-note",
    level: "class",
    version: 2,
    read_only: false,
    review_status: "pending",
    provenance: {},
    ...extra,
  }) as unknown as ContentItem;

describe("reviewPageView", () => {
  it("is loading, not found, or ready", () => {
    expect(reviewPageView({ isLoading: true, isError: false, data: undefined })).toEqual({ kind: "loading" });
    expect(reviewPageView({ isLoading: false, isError: true, data: item() })).toEqual({ kind: "notFound" });
    expect(reviewPageView({ isLoading: false, isError: false, data: undefined })).toEqual({ kind: "notFound" });
    const data = item();
    expect(reviewPageView({ isLoading: false, isError: false, data })).toEqual({ kind: "ready", item: data });
  });
});

describe("planBesideView", () => {
  it("is loading, the plan, or a failure", () => {
    expect(planBesideView({ isLoading: true, data: undefined })).toEqual({ kind: "loading" });
    expect(planBesideView({ isLoading: false, data: { id: 1 } })).toEqual({ kind: "plan", plan: { id: 1 } });
    expect(planBesideView({ isLoading: false, data: undefined })).toEqual({ kind: "failed" });
  });
});

describe("agentNoteView", () => {
  it("says a concluded study's material will not change", () => {
    expect(agentNoteView(item({ read_only: true }))).toEqual({ kind: "concluded" });
  });
  it("says an approved class test was sent", () => {
    expect(agentNoteView(item({ type: "class-test", review_status: "approved" }))).toEqual({ kind: "sent" });
    expect(agentNoteView(item({ type: "class-test" }))).toEqual({ kind: "chat" });
  });
  it("is the chat otherwise", () => {
    expect(agentNoteView(item())).toEqual({ kind: "chat" });
  });
});

describe("provenanceLine", () => {
  it("lists what is known, in order", () => {
    const full = item({
      provenance: {
        origin: "teacher",
        specification: { kind: "k", revision: 7 },
        pipeline: "p1",
        generator: { ref: "g1" },
      },
    });
    expect(provenanceLine(full, "Grounded in the textbook")).toBe(
      "Written by the teacher · Version 2 · spec revision 7 · pipeline p1 · generator g1 · Grounded in the textbook",
    );
  });
  it("leaves out what is not there, and the built-in generator", () => {
    expect(provenanceLine(item({ provenance: { generator: { ref: "builtin" } } }), null)).toBe("Version 2");
  });
});

describe("reviewTitle", () => {
  it("names the learner for a learner's note", () => {
    expect(reviewTitle(item({ level: "learner" }), "Revision note", "Ada")).toBe("Revision note · for Ada");
    expect(reviewTitle(item({ level: "learner" }), "Revision note", null)).toBe("Revision note · for one learner");
    expect(reviewTitle(item(), "Lesson note", "Ada")).toBe("Lesson note");
  });
});

describe("reviewFlags", () => {
  it("lets an approved, editable material be withdrawn", () => {
    expect(reviewFlags(item({ review_status: "approved" }))).toMatchObject({ approved: true, canWithdraw: true });
    expect(reviewFlags(item({ review_status: "approved", read_only: true })).canWithdraw).toBe(false);
    expect(reviewFlags(item({ review_status: "approved", type: "class-test" })).canWithdraw).toBe(false);
  });

  it("offers the plan comparison and the missing-pack panel only to an approved class revision note", () => {
    const note = reviewFlags(item({ type: "revision-note", review_status: "approved" }));
    expect(note).toMatchObject({ canCompare: true, showMissingPack: true });
    expect(reviewFlags(item({ type: "revision-note" })).showMissingPack).toBe(false);
    expect(reviewFlags(item()).canCompare).toBe(false);
  });

  it("shows the version once there is more than one", () => {
    expect(reviewFlags(item({ version: 1 })).showVersion).toBe(false);
    expect(reviewFlags(item({ version: 2 })).showVersion).toBe(true);
  });
});
