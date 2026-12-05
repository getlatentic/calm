import type { ReviewNoteSection } from "@calm/react";

import { expect, it } from "vitest";

import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";

import type { LessonSlide } from "./lessonSlides";

import { nextLabel, slideView } from "./slideView";

const section = (id: string) => ({ step_id: id, title: id, blocks: [] }) as unknown as ReviewNoteSection;
const learn: LessonSlide = { key: "a:learn", sectionIndex: 0, part: "learn", section: section("a") };
const practice: LessonSlide = {
  key: "a:p",
  sectionIndex: 0,
  part: "practice",
  section: section("a"),
  question: { number: 1, total: 2 },
};
const strategy = { support: "x", sectionId: "a", label: "l", finished: false } as unknown as StrategyInNote;

it("names the next step by what follows", () => {
  expect(nextLabel(learn, practice)).toBe("Next: your turn");
  expect(nextLabel(practice, practice)).toBe("Next question");
  expect(nextLabel(learn, undefined)).toBe("Next");
});

it("describes the open slide and the moves open to the learner", () => {
  const view = slideView([learn, practice], 1, 3, { lastRead: "a", strategy });
  expect(view?.progress).toBe("Section 1 of 3 · Your turn, question 1 of 2");
  expect(view).toMatchObject({
    isLastRead: true,
    previousIndex: 0,
    nextIndex: 2,
    backDisabled: false,
    forwardDisabled: true,
    strategy,
  });
  expect(slideView([learn, practice], 0, 3, { lastRead: "b", strategy })?.isLastRead).toBe(false);
  expect(slideView([learn], 5, 3, { lastRead: null, strategy: null })).toBeNull();
});

it("keeps a strategy only on its own section", () => {
  expect(slideView([learn], 0, 1, { lastRead: null, strategy: { ...strategy, sectionId: "z" } })?.strategy).toBeNull();
});
