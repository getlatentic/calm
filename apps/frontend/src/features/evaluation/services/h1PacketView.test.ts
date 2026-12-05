import { describe, expect, it } from "vitest";

import type { H1PacketDetail } from "../types";

import { h1IntroView, h1WorkspaceHeading } from "./h1PacketView";

const detail = (patch: Partial<H1PacketDetail>, sheet: Partial<H1PacketDetail["reference_sheet"]> = {}) =>
  ({ reference_sheet: sheet, ...patch }) as H1PacketDetail;

describe("h1IntroView", () => {
  it("joins term, week and theme and skips the missing ones", () => {
    const view = h1IntroView(detail({}, { term: "T1", week: 3, theme: null }));
    expect(view.lessonMeta).toBe("T1 · Week 3");
  });

  it("falls back for the lane and the lesson title", () => {
    const view = h1IntroView(detail({ candidate_label: null, lesson_title: null }));
    expect(view.laneLabel).toBe("Student revision note");
    expect(view.lessonTitle).toBe("Lesson focus unavailable");
  });
});

describe("h1WorkspaceHeading", () => {
  it("counts candidates beside the candidate label", () => {
    const heading = h1WorkspaceHeading(detail({ candidate_label: "Candidate B", candidate_count: 3 }));
    expect(heading.label).toBe("Candidate B · 3 candidates in this lesson");
  });

  it("names a review without a candidate label", () => {
    expect(h1WorkspaceHeading(detail({ candidate_label: null })).label).toBe("Revision-note review");
  });

  it("titles by grade, subject and subtopic, then lesson title, then a default", () => {
    expect(h1WorkspaceHeading(detail({}, { grade: "P4", subject: "Maths", subtopic: "Fractions" })).title).toBe(
      "P4 · Maths · Fractions",
    );
    expect(h1WorkspaceHeading(detail({ lesson_title: "Lesson" })).title).toBe("Lesson");
    expect(h1WorkspaceHeading(detail({})).title).toBe("Lesson reference");
  });
});
