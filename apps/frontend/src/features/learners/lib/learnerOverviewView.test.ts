import { describe, expect, it } from "vitest";

import type { LearnerLesson, LearnerObjectiveResult, LearnerTest } from "../types";
import type { LearnerOverview } from "./learnerOverview";

import { GAPS_SHOWN, needsHelpView, overviewStats } from "./learnerOverviewView";

const test = (correct: number): LearnerTest => ({
  lesson_period_id: "l",
  lesson_title: "JSS1 Mathematics Week 1 Session 1: Fractions",
  band: "reinforce",
  correct,
  out_of: 10,
  taken_at: "2026-11-01T00:00:00Z",
});
const gap = (n: number) =>
  ({ lesson_period_id: `l${n}`, objective_text: `o${n}` }) as unknown as LearnerObjectiveResult;
const note = (revision_note: string) =>
  ({ revision_note, revision_note_id: "N-1", lesson_title: "Lesson l" }) as unknown as LearnerLesson;

const overview = (extra: Partial<LearnerOverview>): LearnerOverview => ({
  latest: null,
  recent: [],
  trend: null,
  history: [],
  counts: { gaps: 1, onTrack: 2, strengths: 3 },
  gaps: [],
  note: null,
  ...extra,
});

describe("overviewStats", () => {
  it("has a dash and no lesson before any test", () => {
    const [latest] = overviewStats(overview({}));
    expect(latest).toEqual({ label: "Latest test", value: "—", detail: undefined });
  });

  it("counts in the singular and the plural", () => {
    const [, , objectives] = overviewStats(overview({}));
    expect(objectives.value).toBe("1 gap");
    expect(objectives.detail).toBe("2 on track · 3 strengths");
  });

  it("says there is too little to compare with fewer than two tests", () => {
    const [, recent] = overviewStats(overview({ recent: [test(5)] }));
    expect(recent.label).toBe("Last 1 tests");
    expect(recent.detail).toBe("Fewer than two tests to compare");
  });

  it("names the note's state, and None yet without one", () => {
    expect(overviewStats(overview({}))[3].value).toBe("None yet");
    expect(overviewStats(overview({ note: note("to_review") }))[3].value).toBe("Waiting for you");
    expect(overviewStats(overview({ note: note("approved") }))[3].value).toBe("Approved");
    expect(overviewStats(overview({ note: note("not_made") }))[3].value).toBe("None yet");
  });
});

describe("needsHelpView", () => {
  const many = Array.from({ length: GAPS_SHOWN + 2 }, (_, n) => gap(n));

  it("shows the first gaps until asked for all", () => {
    expect(needsHelpView(overview({ gaps: many }), false).shown).toHaveLength(GAPS_SHOWN);
    expect(needsHelpView(overview({ gaps: many }), true).shown).toHaveLength(many.length);
  });

  it("labels the toggle and offers it only past the limit", () => {
    expect(needsHelpView(overview({ gaps: many }), false)).toMatchObject({
      canToggle: true,
      toggleLabel: `Show all ${many.length}`,
    });
    expect(needsHelpView(overview({ gaps: many }), true).toggleLabel).toBe("Show fewer");
    expect(needsHelpView(overview({ gaps: [gap(1)] }), false).canToggle).toBe(false);
  });

  it("links the revision note only while it waits for review", () => {
    expect(needsHelpView(overview({ note: note("to_review") }), false).reviewNote?.lessonTitle).toEqual(
      expect.any(String),
    );
    expect(needsHelpView(overview({ note: note("approved") }), false).reviewNote).toBeNull();
    expect(needsHelpView(overview({}), false).hasGaps).toBe(false);
  });
});
